/** Owner: Heran — FE-5 / FE-6 / FE-7 · docs/features/F1-assistant-exposure.md */
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import {
  connectGmailDemo,
  disconnectGmail,
  getEvidenceBlob,
  getGmailOAuthStatus,
  gmailOAuthStartUrl,
  listCustody,
  listEvidence,
  markEvidenceExported,
  postChat,
  postEvidenceSummary,
  postGmailSummary,
  uploadEvidence,
  type ChatCitation,
  type ChatMessage,
  type GmailAlert,
  type GmailOAuthStatus,
} from '../../lib/api';
import { decryptToBytes, encryptFile } from '../../lib/vault-crypto';
import { buildEvidencePdf } from '../../lib/vault-pdf';
import { speakText, stopSpeaking } from '../../lib/tts';
import './assistant.css';

const PASS_KEY = 'shevolution_vault_pass';
const LIVE_KEY = 'shevolution_live_talk';
const LANG_KEY = 'shevolution_lang';

/** Wait this long after she stops talking before sending (lets her finish). */
const SPEECH_END_MS = 1600;

const SUGGESTIONS = [
  'Help me plan my day',
  'What privacy tips should I know?',
  'Can you explain GBV support options?',
  'What does Ethiopian law say about online rights?',
];

const LANG_BCP47: Record<string, string> = {
  en: 'en-US',
  am: 'am-ET',
  om: 'om-ET',
  ti: 'ti-ET',
};

/** STT engine langs — browsers often lack om/ti; use best available fallback. */
const STT_LANG: Record<string, string> = {
  en: 'en-US',
  am: 'am-ET',
  om: 'en-US', // Latin Oromo; Chrome rarely supports om-ET
  ti: 'am-ET', // Ge'ez script STT via Amharic engine
};

const LANG_LABEL: Record<string, string> = {
  en: 'English',
  am: 'አማርኛ',
  om: 'Afaan Oromoo',
  ti: 'ትግርኛ',
};

const ALERT_TYPE_LABEL: Record<GmailAlert['type'], string> = {
  new_signin: 'Unrecognized sign-in',
  password_change: 'Password change',
  recovery_change: 'Recovery info changed',
  breach_notice: 'Breach notice',
  '2fa_change': '2-Step Verification',
  other: 'Security notice',
};

type ThreadItem =
  | {
      id: string;
      kind: 'assistant' | 'user';
      text: string;
      time: string;
      citations?: ChatCitation[];
    }
  | {
      id: string;
      kind: 'upload';
      count: number;
      previewUrls: string[];
      time: string;
    }
  | {
      id: string;
      kind: 'choice';
      title: string;
      body: string;
      evidenceIds: string[];
      resolved?: 'yes' | 'no';
      time: string;
    }
  | {
      id: string;
      kind: 'pdf';
      url: string;
      fileName: string;
      summary: string;
      time: string;
    };

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isImageFile(file: File) {
  if (file.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(file.name || '');
}

export function AssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const threadRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const passDialogRef = useRef<HTMLDialogElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const pendingFilesRef = useRef<File[] | null>(null);
  const speechBufferRef = useRef('');
  const speechTimerRef = useRef<number | null>(null);
  const ignoreSpeechRef = useRef(false);

  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem(LANG_KEY) || 'en';
    return LANG_BCP47[saved] ? saved : 'en';
  });
  const langRef = useRef(lang);
  langRef.current = lang;
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [listening, setListening] = useState(false);
  /** Live talk: auto-speak replies + mic continues after she finishes speaking */
  const [liveTalk, setLiveTalk] = useState(
    () => localStorage.getItem(LIVE_KEY) === '1',
  );
  const liveTalkRef = useRef(liveTalk);
  liveTalkRef.current = liveTalk;
  const [vaultCount, setVaultCount] = useState(0);
  const [passDraft, setPassDraft] = useState('');
  const [gmailConsent, setGmailConsent] = useState(false);
  const [gmailStatus, setGmailStatus] = useState<GmailOAuthStatus | null>(null);
  const [gmailAlerts, setGmailAlerts] = useState<GmailAlert[]>([]);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [items, setItems] = useState<ThreadItem[]>([
    {
      id: 'welcome',
      kind: 'assistant',
      text: "Hi sister — I'm your daily assistant. Ask me anything: your day, questions, privacy, or GBV-related info when you need it. You've got this.",
      time: nowLabel(),
    },
  ]);

  useEffect(() => {
    listEvidence()
      .then((res) => setVaultCount(res.items?.length ?? 0))
      .catch(() => undefined);
  }, []);

  async function refreshGmailStatus() {
    try {
      const s = await getGmailOAuthStatus();
      setGmailStatus(s);
      return s;
    } catch {
      setGmailStatus({
        configured: false,
        connected: false,
        demo: true,
        mode: null,
      });
      return null;
    }
  }

  async function loadGmailAlerts() {
    setGmailBusy(true);
    setGmailError('');
    try {
      const res = await postGmailSummary();
      setGmailAlerts(res.alerts || []);
    } catch (err) {
      setGmailAlerts([]);
      setGmailError(err instanceof Error ? err.message : 'Could not load alerts');
    } finally {
      setGmailBusy(false);
    }
  }

  useEffect(() => {
    void (async () => {
      const s = await refreshGmailStatus();
      const flag = searchParams.get('gmail');
      if (flag === 'error') {
        setGmailError(
          searchParams.get('reason') || 'Gmail connection failed',
        );
        setSearchParams({}, { replace: true });
        return;
      }
      if (flag === '1' || s?.connected) {
        if (s?.connected) await loadGmailAlerts();
        if (flag) setSearchParams({}, { replace: true });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount / return from OAuth
  }, []);

  async function onConnectGmail() {
    if (!gmailConsent) {
      setGmailError('Please consent to read-only email access first.');
      return;
    }
    setGmailError('');
    setGmailBusy(true);
    try {
      const s = gmailStatus ?? (await refreshGmailStatus());
      if (s?.configured) {
        window.location.assign(gmailOAuthStartUrl());
        return;
      }
      await connectGmailDemo();
      await refreshGmailStatus();
      await loadGmailAlerts();
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Connect failed');
    } finally {
      setGmailBusy(false);
    }
  }

  async function onDisconnectGmail() {
    setGmailBusy(true);
    setGmailError('');
    try {
      await disconnectGmail();
      setGmailAlerts([]);
      setGmailConsent(false);
      await refreshGmailStatus();
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Disconnect failed');
    } finally {
      setGmailBusy(false);
    }
  }

  const gmailConnected = Boolean(gmailStatus?.connected);

  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [items, busy]);

  const langBootRef = useRef(true);
  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    if (langBootRef.current) {
      langBootRef.current = false;
      return;
    }
    // Restart mic with the new STT language if she was listening
    const wasListening = Boolean(recognitionRef.current);
    if (recognitionRef.current) {
      ignoreSpeechRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
      setListening(false);
    }
    setStatus(`Language: ${LANG_LABEL[lang] || lang}`);
    if (wasListening && liveTalkRef.current) {
      window.setTimeout(() => {
        ignoreSpeechRef.current = false;
        startListening({ fromLiveLoop: true });
      }, 350);
    }
  }, [lang]);

  function clearSpeechTimer() {
    if (speechTimerRef.current != null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
  }

  function flushSpeechBuffer(reason: 'silence' | 'stop') {
    clearSpeechTimer();
    const text = speechBufferRef.current.trim();
    speechBufferRef.current = '';
    if (!text || busyRef.current) return;
    setInput('');
    setStatus(reason === 'silence' ? 'Got it…' : 'Sending…');
    void sendChat(text);
  }

  async function speak(text: string, { resumeMic = false } = {}) {
    if (!liveTalkRef.current || !text) return;
    try {
      // Don't capture TTS echo as her speech
      ignoreSpeechRef.current = true;
      recognitionRef.current?.stop();
      setStatus('Speaking…');
      const result = await speakText(text, langRef.current);
      setStatus(
        result.note ||
          (liveTalkRef.current
            ? 'Live talk on — take your time, then pause when done'
            : ''),
      );
      if (resumeMic && liveTalkRef.current) {
        window.setTimeout(() => {
          ignoreSpeechRef.current = false;
          startListening({ fromLiveLoop: true });
        }, 700);
      } else {
        ignoreSpeechRef.current = false;
      }
    } catch (err) {
      ignoreSpeechRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : 'Voice not available for this language';
      setStatus(msg);
    }
  }

  function getPass() {
    return sessionStorage.getItem(PASS_KEY) || '';
  }

  function setPass(value: string) {
    sessionStorage.setItem(PASS_KEY, value);
  }

  async function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    setInput('');
    setBusy(true);
    setStatus('Thinking…');

    const userItem: ThreadItem = {
      id: `u-${Date.now()}`,
      kind: 'user',
      text: trimmed,
      time: nowLabel(),
    };
    setItems((prev) => [...prev, userItem]);
    const nextHistory: ChatMessage[] = [
      ...history,
      { role: 'user', content: trimmed },
    ];
    setHistory(nextHistory);

    try {
      const contextBits = [
        'Keep replies concise and empowering. You are her daily assistant first.',
        vaultCount > 0
          ? `She has ${vaultCount} saved screenshot(s) available if she asks about evidence.`
          : '',
      ]
        .filter(Boolean)
        .join(' ');
      const res = await postChat({
        lang: langRef.current,
        messages: [
          ...nextHistory.slice(-12),
          {
            role: 'user',
            content: `[Context: ${contextBits}]`,
          },
        ],
      });
      const reply = res.reply || '(empty)';
      setHistory((h) => [...h, { role: 'assistant', content: reply }]);
      setItems((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          kind: 'assistant',
          text: reply,
          time: nowLabel(),
          citations: res.citations,
        },
      ]);
      void speak(reply, { resumeMic: true });
      setStatus('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Chat failed';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          kind: 'assistant',
          text: msg,
          time: nowLabel(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function encryptAndStore(files: File[], pass: string) {
    const savedIds: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      setStatus(`Saving ${i + 1}/${files.length} to vault…`);
      const enc = await encryptFile(file, pass);
      const fd = new FormData();
      fd.append('sha256', enc.sha256);
      fd.append('mime', enc.mime);
      fd.append('sizeBytes', String(enc.sizeBytes));
      fd.append('salt', enc.saltB64);
      fd.append('iv', enc.ivB64);
      fd.append('fileName', enc.fileName);
      fd.append('source', 'screenshot');
      fd.append('deviceTime', new Date(file.lastModified).toISOString());
      const cipherBytes = Uint8Array.from(atob(enc.ciphertextB64), (c) =>
        c.charCodeAt(0),
      );
      fd.append(
        'ciphertext',
        new Blob([cipherBytes], { type: 'application/octet-stream' }),
        `${enc.fileName}.enc`,
      );
      const res = await uploadEvidence(fd);
      savedIds.push(res.id);
    }
    return savedIds;
  }

  async function buildPack(ids: string[], pass: string) {
    setStatus('Decrypting screenshots…');
    const decrypted = [];
    for (const id of ids) {
      const blob = await getEvidenceBlob(id);
      const plain = await decryptToBytes(blob, pass);
      decrypted.push({
        id,
        fileName: blob.fileName,
        mime: blob.mime,
        sha256: blob.sha256,
        deviceTime: blob.deviceTime,
        receivedAt: blob.receivedAt,
        bytes: plain.bytes,
      });
    }

    setStatus('Writing summary…');
    let summary = {
      incident_summary: `Evidence pack with ${decrypted.length} screenshot(s).`,
      applicable_provisions: [] as Array<{
        instrument?: string;
        article?: string;
      }>,
    };
    try {
      const res = await postEvidenceSummary({
        itemIds: ids,
        userNotes: '',
        metadata: decrypted.map((d) => ({
          id: d.id,
          fileName: d.fileName,
          mime: d.mime,
          sha256: d.sha256,
          deviceTime: d.deviceTime,
          receivedAt: d.receivedAt,
        })),
      });
      if (!('error' in res && res.error)) {
        summary = {
          incident_summary:
            res.incident_summary || summary.incident_summary,
          applicable_provisions: res.applicable_provisions || [],
        };
      }
    } catch {
      /* local fallback */
    }

    setStatus('Building PDF…');
    const custody = await listCustody();
    const pdfBytes = await buildEvidencePdf({
      summary,
      items: decrypted,
      custody: (custody.entries || []).filter((e) => ids.includes(e.evidenceId)),
    });
    await markEvidenceExported(ids).catch(() => undefined);

    const fileName = `evidence-pack-${Date.now()}.pdf`;
    const url = URL.createObjectURL(
      new Blob([Uint8Array.from(pdfBytes)], { type: 'application/pdf' }),
    );
    const blurb =
      summary.incident_summary ||
      'Evidence pack with hashes, custody chain, and screenshots.';
    setItems((prev) => [
      ...prev,
      {
        id: `pdf-${Date.now()}`,
        kind: 'pdf',
        url,
        fileName,
        summary: blurb,
        time: nowLabel(),
      },
    ]);
    void speak(`Your court evidence PDF is ready. ${blurb}`);
    setStatus('PDF ready in chat');
  }

  async function uploadToVault(fileList: FileList | File[]) {
    const images = [...fileList].filter(isImageFile).slice(0, 30);
    if (!images.length) {
      setStatus('Please choose image screenshots (PNG/JPG).');
      return;
    }

    let pass = getPass();
    if (!pass || pass.length < 6) {
      pendingFilesRef.current = images;
      setPassDraft('');
      passDialogRef.current?.showModal();
      return;
    }

    setBusy(true);
    const previewUrls = images
      .slice(0, 4)
      .map((f) => URL.createObjectURL(f));
    setItems((prev) => [
      ...prev,
      {
        id: `up-${Date.now()}`,
        kind: 'upload',
        count: images.length,
        previewUrls,
        time: nowLabel(),
      },
    ]);

    try {
      const ids = await encryptAndStore(images, pass);
      const listed = await listEvidence();
      setVaultCount(listed.items?.length ?? 0);
      setStatus(`Saved ${ids.length} to vault`);
      setHistory((h) => [
        ...h,
        {
          role: 'user',
          content: `Uploaded ${ids.length} screenshot(s) into my evidence vault.`,
        },
      ]);
      setItems((prev) => [
        ...prev,
        {
          id: `choice-${Date.now()}`,
          kind: 'choice',
          title: 'Saved to your evidence vault.',
          body: 'Want me to prepare a court-presentable PDF (hashes, custody chain, and images)?',
          evidenceIds: ids,
          time: nowLabel(),
        },
      ]);
      void speak(
        'Saved to your evidence vault. Want me to prepare a court-presentable PDF?',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: 'assistant', text: msg, time: nowLabel() },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function onChoice(
    itemId: string,
    evidenceIds: string[],
    answer: 'yes' | 'no',
  ) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId && it.kind === 'choice'
          ? { ...it, resolved: answer }
          : it,
      ),
    );

    if (answer === 'no') {
      const text =
        'Okay — it’s safely in your vault. Say “prepare PDF” anytime if you change your mind.';
      setItems((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, kind: 'assistant', text, time: nowLabel() },
      ]);
      void speak(text);
      return;
    }

    let pass = getPass();
    if (!pass) {
      const typed = window.prompt('Enter your vault password to build the PDF');
      if (!typed || typed.length < 6) {
        setItems((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            kind: 'assistant',
            text: 'PDF cancelled — vault password is required to unlock the screenshots.',
            time: nowLabel(),
          },
        ]);
        return;
      }
      setPass(typed);
      pass = typed;
    }

    setBusy(true);
    try {
      await buildPack(evidenceIds, pass);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('OperationError') ||
            err.message.toLowerCase().includes('decrypt')
            ? 'Wrong vault password for these files. Upload a new screenshot and set the password again.'
            : err.message
          : 'Could not build PDF';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: 'assistant', text: msg, time: nowLabel() },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void sendChat(input);
  }

  function startListening({ fromLiveLoop = false } = {}) {
    const SR =
      window.SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition })
        .webkitSpeechRecognition;
    if (!SR) {
      setStatus('Live talk needs Chrome or Edge for the microphone.');
      return;
    }
    if (recognitionRef.current) {
      if (!fromLiveLoop) {
        // Second tap = done speaking → send what we have
        ignoreSpeechRef.current = false;
        try {
          recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
        flushSpeechBuffer('stop');
        return;
      }
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    if (!fromLiveLoop) stopSpeaking();
    speechBufferRef.current = '';
    clearSpeechTimer();

    const code = langRef.current;
    const rec = new SR();
    recognitionRef.current = rec;
    // continuous + silence debounce so she can finish full sentences
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = STT_LANG[code] || LANG_BCP47[code] || 'en-US';
    rec.onstart = () => {
      setListening(true);
      setStatus('Listening… pause when you finish (or tap mic)');
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      // If she paused long enough we already flushed; otherwise keep buffer visible
      if (!busyRef.current && speechBufferRef.current.trim() && !speechTimerRef.current) {
        // Engine ended early — schedule send so she still gets a turn
        speechTimerRef.current = window.setTimeout(
          () => flushSpeechBuffer('silence'),
          400,
        );
      } else if (liveTalkRef.current && !busyRef.current && !ignoreSpeechRef.current) {
        setStatus((s) =>
          s.startsWith('Listening') ? 'Live talk on — tap mic to speak' : s,
        );
      }
    };
    rec.onerror = (ev: SpeechRecognitionErrorEvent) => {
      setListening(false);
      if (ev.error === 'aborted' || ev.error === 'no-speech') {
        if (fromLiveLoop) {
          setStatus('Live talk on — tap mic when you want to speak');
        }
        return;
      }
      if (ev.error === 'language-not-supported') {
        setStatus(
          `Mic doesn’t support ${LANG_LABEL[code] || code} speech input well — try EN or AM, or type instead.`,
        );
        return;
      }
      setStatus(`Voice error: ${ev.error}`);
    };
    rec.onresult = (ev: SpeechRecognitionEvent) => {
      if (ignoreSpeechRef.current || busyRef.current) return;
      let interim = '';
      let finals = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const piece = r?.[0]?.transcript ?? '';
        if (r?.isFinal) finals += piece;
        else interim += piece;
      }
      if (finals) {
        speechBufferRef.current = `${speechBufferRef.current} ${finals}`.replace(
          /\s+/g,
          ' ',
        ).trim();
      }
      const draft = [speechBufferRef.current, interim].filter(Boolean).join(' ');
      if (draft) setInput(draft);
      // Reset silence timer on every chunk so she can keep talking
      clearSpeechTimer();
      speechTimerRef.current = window.setTimeout(
        () => flushSpeechBuffer('silence'),
        SPEECH_END_MS,
      );
    };
    try {
      rec.start();
    } catch {
      setStatus('Could not start microphone. Try again.');
    }
  }

  function toggleMic() {
    startListening();
  }

  function toggleLiveTalk() {
    const next = !liveTalk;
    setLiveTalk(next);
    localStorage.setItem(LIVE_KEY, next ? '1' : '0');
    if (!next) {
      ignoreSpeechRef.current = true;
      clearSpeechTimer();
      speechBufferRef.current = '';
      stopSpeaking();
      recognitionRef.current?.stop();
      setStatus('');
      return;
    }
    void (async () => {
      ignoreSpeechRef.current = true;
      const intro: Record<string, string> = {
        en: 'Live talk is on. Take your time speaking, then pause when you are done.',
        am: 'ቀጥታ ንግግር በርቷል። በእርጋታ ተናገሪ፣ ስትጨርሲ ቆይ።',
        om: 'Live talk is on. Take your time speaking, then pause when you are done.',
        ti: 'ቀጥታ ዝርርብ ተኸፊቱ። ብቐስ ተዛረቢ፣ ምስ ወደእኪ ኣቁሚ።',
      };
      const code = langRef.current;
      await speakText(intro[code] || intro.en!, code).catch(() => undefined);
      setStatus('Live talk on — speak, then pause when finished');
      window.setTimeout(() => {
        ignoreSpeechRef.current = false;
        startListening({ fromLiveLoop: true });
      }, 500);
    })();
  }

  return (
    <div className="assistant">
      <section className="assistant__welcome" aria-labelledby="welcome-heading">
        <div className="assistant__welcome-main">
          <div className="assistant__avatar" aria-hidden>
            ✦
          </div>
          <div>
            <h1 id="welcome-heading">Hi sister — you&apos;ve got this.</h1>
            <p className="assistant__tagline">
              Your daily assistant. Here when you need me.
            </p>
          </div>
        </div>
        <div className="assistant__welcome-meta">
          <div className="assistant__chip-quiet">
            <span aria-hidden>✓</span>
            Nothing shared without approval
          </div>
          <button
            type="button"
            className={`btn ${liveTalk ? 'btn--primary' : 'btn--ghost'}`}
            onClick={toggleLiveTalk}
            aria-pressed={liveTalk}
            title="Hear replies out loud and talk with the mic"
          >
            {liveTalk ? '● Live talk on' : 'Live talk'}
          </button>
        </div>
      </section>

      <div className="assistant__layout">
        <section aria-label="Conversation" className="assistant__chat-col">
          <div className="assistant__chat-card">
            <div
              id="chat-thread"
              ref={threadRef}
              className="assistant__thread"
              role="log"
              aria-live="polite"
            >
              {items.map((item) => {
                if (item.kind === 'user') {
                  return (
                    <div key={item.id} className="msg msg--user">
                      <div className="msg__bubble">
                        <p>{item.text}</p>
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  );
                }
                if (item.kind === 'upload') {
                  return (
                    <div key={item.id} className="msg msg--user">
                      <div className="msg__bubble">
                        <div className="btn-row" style={{ marginBottom: 8 }}>
                          {item.previewUrls.map((url) => (
                            <img
                              key={url}
                              src={url}
                              alt=""
                              width={56}
                              height={56}
                              style={{
                                borderRadius: 8,
                                objectFit: 'cover',
                              }}
                            />
                          ))}
                        </div>
                        <p>
                          {item.count} screenshot{item.count > 1 ? 's' : ''} → vault
                        </p>
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  );
                }
                if (item.kind === 'choice') {
                  return (
                    <div key={item.id} className="msg msg--assistant">
                      <div className="msg__avatar" aria-hidden>
                        ✦
                      </div>
                      <div>
                        <div className="choice">
                          <p className="choice__title">{item.title}</p>
                          <p className="choice__body">{item.body}</p>
                          <div className="btn-row">
                            <button
                              type="button"
                              className="btn btn--primary"
                              disabled={Boolean(item.resolved) || busy}
                              onClick={() =>
                                void onChoice(item.id, item.evidenceIds, 'yes')
                              }
                            >
                              Yes, prepare PDF
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost"
                              disabled={Boolean(item.resolved) || busy}
                              onClick={() =>
                                void onChoice(item.id, item.evidenceIds, 'no')
                              }
                            >
                              Not now
                            </button>
                          </div>
                        </div>
                        <span className="msg__time">{item.time}</span>
                      </div>
                    </div>
                  );
                }
                if (item.kind === 'pdf') {
                  return (
                    <div key={item.id} className="msg msg--assistant">
                      <div className="msg__avatar" aria-hidden>
                        ✦
                      </div>
                      <div className="pdf-card">
                        <p className="pdf-card__title">
                          Your court evidence PDF is ready
                        </p>
                        <p className="pdf-card__body">{item.summary}</p>
                        <iframe title="Evidence PDF preview" src={item.url} />
                        <div className="btn-row">
                          <a
                            className="btn btn--primary"
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open in chat
                          </a>
                          <a
                            className="btn btn--ghost"
                            href={item.url}
                            download={item.fileName}
                          >
                            Download
                          </a>
                        </div>
                        <span className="msg__time">{item.time}</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={item.id} className="msg msg--assistant">
                    <div className="msg__avatar" aria-hidden>
                      ✦
                    </div>
                    <div>
                      <div className="msg__bubble">
                        <p>{item.text}</p>
                        {item.citations?.length ? (
                          <details className="cite">
                            <summary>
                              <span>Legal references</span>
                              <span className="badge">Verified demo</span>
                            </summary>
                            <div className="cite__body">
                              {item.citations.map((c, i) => (
                                <p key={`${c.instrument}-${c.article}-${i}`}>
                                  <strong>
                                    {c.instrument} Art. {c.article}
                                  </strong>
                                  {c.url ? (
                                    <>
                                      {' '}
                                      ·{' '}
                                      <a
                                        href={c.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        source
                                      </a>
                                    </>
                                  ) : null}
                                </p>
                              ))}
                              <p>
                                This is legal information, not legal advice. EWLA /
                                7711.
                              </p>
                            </div>
                          </details>
                        ) : null}
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  </div>
                );
              })}

              {busy ? (
                <div className="msg msg--assistant">
                  <div className="msg__avatar" aria-hidden>
                    ✦
                  </div>
                  <div className="msg__time">Daily Notes AI is working…</div>
                </div>
              ) : null}
            </div>

            <div className="assistant__chips">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendChat(s)}
                  disabled={busy}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="assistant__composer-wrap">
              <form className="assistant__composer" onSubmit={onSubmit}>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Upload screenshots to vault"
                  title="Upload screenshots to vault"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                >
                  📎
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files?.length) void uploadToVault(e.target.files);
                    e.target.value = '';
                  }}
                />
                <select
                  aria-label="Language"
                  value={lang}
                  onChange={(e) => {
                    const next = e.target.value;
                    stopSpeaking();
                    clearSpeechTimer();
                    speechBufferRef.current = '';
                    setLang(next);
                  }}
                >
                  <option value="en">EN — English</option>
                  <option value="am">AM — አማርኛ</option>
                  <option value="om">OM — Afaan Oromoo</option>
                  <option value="ti">TI — ትግርኛ</option>
                </select>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything... you're in control"
                  aria-label="Ask anything about your digital safety"
                  disabled={busy}
                />
                <button
                  type="button"
                  className={`icon-btn${listening ? ' is-on' : ''}`}
                  aria-label={
                    listening
                      ? 'Stop listening'
                      : liveTalk
                        ? 'Your turn — speak'
                        : 'Start talking'
                  }
                  title={
                    liveTalk
                      ? 'Live talk: tap to speak'
                      : 'Turn on Live talk for spoken replies'
                  }
                  onClick={() => {
                    if (!liveTalk) {
                      toggleLiveTalk();
                      return;
                    }
                    toggleMic();
                  }}
                >
                  <svg
                    className="icon-btn__svg"
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    aria-hidden
                    fill="currentColor"
                  >
                    <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
                  </svg>
                </button>
                <button
                  type="submit"
                  className="icon-btn icon-btn--send"
                  aria-label="Send message"
                  disabled={busy || !input.trim()}
                >
                  ↑
                </button>
              </form>
              <p className="assistant__status" role="status">
                {status}
              </p>
            </div>
          </div>

          <p className="assistant__footnote">
            <span aria-hidden>🔒</span>
            Nothing is sent or shared without your explicit approval. Screenshots
            go straight into your encrypted vault.
          </p>
        </section>

        <aside className="assistant__aside" aria-labelledby="gmail-heading">
          <div className="assistant__aside-top">
            <div className="assistant__aside-icon" aria-hidden>
              <svg
                className="icon-btn__svg"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="currentColor"
              >
                <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
              </svg>
            </div>
            <div className="assistant__aside-badges">
              <span className="badge badge--privacy">Read-only</span>
              <span className="badge badge--muted">
                {gmailConnected
                  ? gmailStatus?.mode === 'demo'
                    ? 'Demo connected'
                    : 'Connected'
                  : 'Disconnected'}
              </span>
            </div>
          </div>
          <h2 id="gmail-heading">Email Security Check</h2>
          <p>
            We only read security headers and snippets (never full email bodies),
            and only after you consent. Max 50 messages.
          </p>

          {!gmailConnected ? (
            <>
              <label className="gmail-consent">
                <input
                  type="checkbox"
                  checked={gmailConsent}
                  onChange={(e) => setGmailConsent(e.target.checked)}
                />
                <span>
                  I consent to read-only access for security alerts
                  {gmailStatus?.configured
                    ? ' via Google'
                    : ' (demo mode — no Google account required)'}
                  .
                </span>
              </label>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => void onConnectGmail()}
                disabled={gmailBusy || !gmailConsent}
              >
                {gmailBusy
                  ? 'Connecting…'
                  : gmailStatus?.configured
                    ? 'Connect Gmail'
                    : 'Connect demo inbox'}
              </button>
            </>
          ) : (
            <div className="btn-row" style={{ width: '100%' }}>
              <button
                type="button"
                className="btn btn--soft"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => void loadGmailAlerts()}
                disabled={gmailBusy}
              >
                {gmailBusy ? 'Scanning…' : 'Refresh alerts'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => void onDisconnectGmail()}
                disabled={gmailBusy}
              >
                Disconnect
              </button>
            </div>
          )}

          {gmailError ? (
            <p className="gmail-error" role="alert">
              {gmailError}
            </p>
          ) : null}

          <div className="alert-sample">
            {!gmailConnected ? (
              <>
                <div className="assistant__aside-top">
                  <span className="badge badge--muted">Preview</span>
                  <span className="badge">Connect to scan</span>
                </div>
                <div className="alert-sample__row">
                  <div>
                    <strong>Security alerts appear here</strong>
                    <span>Headers + snippets only</span>
                  </div>
                </div>
              </>
            ) : gmailBusy && !gmailAlerts.length ? (
              <p className="gmail-muted">Loading alerts…</p>
            ) : gmailAlerts.length ? (
              <>
                <div className="assistant__aside-top">
                  <span className="badge badge--muted">
                    {gmailAlerts.length} alert
                    {gmailAlerts.length === 1 ? '' : 's'}
                  </span>
                  {gmailStatus?.mode === 'demo' ? (
                    <span className="badge">Demo data</span>
                  ) : (
                    <span className="badge badge--privacy">Live</span>
                  )}
                </div>
                {gmailAlerts.map((a, i) => (
                  <div
                    key={`${a.type}-${a.date}-${i}`}
                    className="alert-sample__row alert-sample__row--stack"
                  >
                    <div>
                      <strong>{ALERT_TYPE_LABEL[a.type] || a.type}</strong>
                      <span>
                        {a.sender}
                        {a.date ? ` · ${a.date}` : ''}
                      </span>
                      {a.evidence_snippet ? (
                        <span className="alert-snippet">{a.evidence_snippet}</span>
                      ) : null}
                      <span className="alert-action">{a.action}</span>
                    </div>
                    <Link to={WebRoutes.settings} className="btn btn--soft">
                      Review
                    </Link>
                  </div>
                ))}
              </>
            ) : (
              <p className="gmail-muted">No security alerts found.</p>
            )}
          </div>
        </aside>
      </div>

      <dialog ref={passDialogRef} className="dialog">
        <h2>Set a vault password</h2>
        <p>
          Screenshots are encrypted on your device before they enter the vault.
          This password stays on this device.
        </p>
        <input
          type="password"
          minLength={6}
          placeholder="At least 6 characters"
          value={passDraft}
          onChange={(e) => setPassDraft(e.target.value)}
        />
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn--soft"
            onClick={() => {
              pendingFilesRef.current = null;
              passDialogRef.current?.close();
              setStatus('Upload cancelled');
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              if (passDraft.trim().length < 6) return;
              setPass(passDraft.trim());
              passDialogRef.current?.close();
              const files = pendingFilesRef.current;
              pendingFilesRef.current = null;
              if (files?.length) void uploadToVault(files);
            }}
          >
            Save &amp; upload
          </button>
        </div>
      </dialog>
    </div>
  );
}
