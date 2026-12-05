import * as fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';

export const LOCAL_ETHIOPIC_FONT_PATH = '/fonts/NotoSansEthiopic-Regular.ttf';

export class MissingLocalEthiopicFontError extends Error {
  constructor() {
    super(
      `A local Noto Sans Ethiopic font is required for PDF generation. Add ${LOCAL_ETHIOPIC_FONT_PATH} to the web assets.`,
    );
    this.name = 'MissingLocalEthiopicFontError';
  }
}

export async function loadLocalEthiopicFont(
  path = LOCAL_ETHIOPIC_FONT_PATH,
): Promise<Uint8Array> {
  const response = await fetch(path);
  if (!response.ok) throw new MissingLocalEthiopicFontError();

  const bytes = new Uint8Array(await response.arrayBuffer());
  const isTrueType =
    bytes.length >= 4 &&
    ((bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) ||
      String.fromCharCode(...bytes.slice(0, 4)) === 'OTTO');

  if (!isTrueType) throw new MissingLocalEthiopicFontError();
  return bytes;
}

function cleanText(input: unknown): string {
  return String(input ?? '').replace(/\s+/gu, ' ').trim();
}

function hasEthiopicText(input: string) {
  return [...input].some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      (codePoint >= 0x1200 && codePoint <= 0x137f) ||
      (codePoint >= 0x1380 && codePoint <= 0x139f) ||
      (codePoint >= 0x2d80 && codePoint <= 0x2ddf) ||
      (codePoint >= 0xab00 && codePoint <= 0xab2f)
    );
  });
}

function assertTextSupported(text: string, embeddedFont: boolean) {
  if (!embeddedFont && hasEthiopicText(text)) {
    throw new MissingLocalEthiopicFontError();
  }
}

function wrap(text: string, max = 88): string[] {
  const words = cleanText(text).split(/\s+/u).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max) {
      if (line) lines.push(line);
      line = word.length > max ? word.slice(0, max) : word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export type PdfItem = {
  id?: string;
  fileName: string;
  mime: string;
  sizeBytes?: number;
  sha256: string;
  chainHash?: string;
  deviceTime?: string;
  receivedAt?: string;
  bytes?: Uint8Array | null;
};

export type PdfCustody = {
  ts?: string;
  action?: string;
  actor?: string;
  evidenceId?: string;
  prevHash?: string;
  entryHash?: string;
};

export type PdfTimelineEntry = {
  timestamp: string;
  label: string;
  detail?: string;
  evidenceId?: string;
};

export type PdfSummary = {
  incident_summary?: string;
  applicable_provisions?: Array<{ instrument?: string; article?: string }>;
  approvedNotes?: string;
};

type PdfFonts = {
  regular: PDFFont;
  bold: PDFFont;
  embedded: boolean;
};

type PageState = {
  page: PDFPage;
  y: number;
  section: string;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const TEXT_COLOR = rgb(0.1, 0.14, 0.12);
const MUTED_COLOR = rgb(0.3, 0.35, 0.32);
const ACCENT_COLOR = rgb(0.43, 0.16, 0.85);

function newSectionPage(
  doc: PDFDocument,
  section: string,
  fonts: PdfFonts,
): PageState {
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  page.drawText(section, {
    x: 50,
    y: 800,
    size: 16,
    font: fonts.bold,
    color: ACCENT_COLOR,
  });
  return { page, y: 770, section };
}

function addWrappedLines(
  state: PageState,
  doc: PDFDocument,
  fonts: PdfFonts,
  text: string,
  options: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number } = {},
) {
  const size = options.size ?? 10;
  const indent = options.indent ?? 0;
  const lines = wrap(text, indent ? 78 : 88);
  let current = state;
  for (const line of lines) {
    assertTextSupported(line, fonts.embedded);
    if (current.y < 58) {
      current = newSectionPage(doc, `${current.section} (continued)`, fonts);
    }
    current.page.drawText(line, {
      x: 50 + indent,
      y: current.y,
      size,
      font: options.bold ? fonts.bold : fonts.regular,
      color: options.color ?? TEXT_COLOR,
    });
    current.y -= size + 5;
  }
  return current;
}

function addLabelValue(
  state: PageState,
  doc: PDFDocument,
  fonts: PdfFonts,
  label: string,
  value: unknown,
) {
  let current = addWrappedLines(state, doc, fonts, `${label}:`, {
    size: 8,
    bold: true,
    color: MUTED_COLOR,
  });
  current = addWrappedLines(current, doc, fonts, cleanText(value), {
    size: 9,
    indent: 12,
  });
  return current;
}

async function embedFonts(doc: PDFDocument, fontBytes?: Uint8Array): Promise<PdfFonts> {
  if (fontBytes) {
    doc.registerFontkit(fontkit);
    const embedded = await doc.embedFont(fontBytes, { subset: true });
    return { regular: embedded, bold: embedded, embedded: true };
  }

  return {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    embedded: false,
  };
}

export async function buildEvidencePdf(input: {
  summary: PdfSummary;
  items: PdfItem[];
  custody: PdfCustody[];
  timeline?: PdfTimelineEntry[];
  generatedAt?: string;
  /** Required by FE-12 when Ethiopic text is present; supplied by the local asset loader. */
  fontBytes?: Uint8Array;
}): Promise<Uint8Array> {
  const {
    summary,
    items,
    custody,
    timeline = [],
    generatedAt = new Date().toISOString(),
    fontBytes,
  } = input;

  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc, fontBytes);

  // Cover page: approved summary, legal information, and the court-admissibility caveat.
  {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = 770;
    const cover = (text: string, size = 10, bold = false) => {
      const normalized = cleanText(text);
      assertTextSupported(normalized, fonts.embedded);
      page.drawText(normalized, {
        x: 50,
        y,
        size,
        font: bold ? fonts.bold : fonts.regular,
        color: TEXT_COLOR,
      });
      y -= size + 8;
    };

    cover('Daily Notes — Evidence Pack', 20, true);
    cover('Court-oriented documentation (demo)', 11);
    cover(`Generated: ${generatedAt}`, 9);
    cover(`Selected items: ${items.length}`, 9);
    y -= 12;
    cover('Approved summary', 14, true);
    for (const line of wrap(summary?.incident_summary || '(no summary)')) cover(line, 10);

    if (summary?.approvedNotes) {
      y -= 5;
      cover('User-approved notes', 12, true);
      for (const line of wrap(summary.approvedNotes)) cover(line, 10);
    }

    if (summary?.applicable_provisions?.length) {
      y -= 5;
      cover('Legal references (information only)', 12, true);
      for (const provision of summary.applicable_provisions) {
        cover(
          `- ${cleanText(provision.instrument)} Art. ${cleanText(provision.article)}`,
          10,
        );
      }
    }

    y -= 10;
    cover('Privacy and integrity notes', 12, true);
    for (const line of wrap(
      'Each selected item was hashed and encrypted in the browser before upload. The server receives ciphertext and metadata only. This pack was assembled locally after user-approved decryption.',
    )) cover(line, 9);
    y -= 5;
    cover('Legal information and limitations', 12, true);
    for (const line of wrap(
      'This document provides legal information, not legal advice. Court admissibility is not guaranteed and depends on the relevant court, jurisdiction, authentication, integrity, and applicable procedure. Consider qualified local legal support.',
    )) cover(line, 9);
    cover('Daily Notes demo · synthetic metadata and user-approved content only', 8);
  }

  // Timeline page.
  {
    let state = newSectionPage(doc, 'Timeline', fonts);
    if (!timeline.length) {
      state = addWrappedLines(state, doc, fonts, '(no timeline entries)', { color: MUTED_COLOR });
    }
    for (const entry of timeline) {
      state = addWrappedLines(
        state,
        doc,
        fonts,
        `${entry.timestamp} · ${entry.label}`,
        { bold: true },
      );
      if (entry.detail) {
        state = addWrappedLines(state, doc, fonts, entry.detail, {
          size: 9,
          color: MUTED_COLOR,
          indent: 12,
        });
      }
    }
  }

  // Item index with all metadata required by FE-12.
  {
    let state = newSectionPage(doc, 'Evidence item index', fonts);
    if (!items.length) {
      state = addWrappedLines(state, doc, fonts, '(no items)', { color: MUTED_COLOR });
    }
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!;
      state = addWrappedLines(state, doc, fonts, `${index + 1}. ${item.fileName}`, {
        size: 11,
        bold: true,
      });
      state = addLabelValue(state, doc, fonts, 'ID', item.id || '(not returned)');
      state = addLabelValue(state, doc, fonts, 'MIME type', item.mime);
      state = addLabelValue(state, doc, fonts, 'Device time', item.deviceTime || '(not recorded)');
      state = addLabelValue(state, doc, fonts, 'Server time', item.receivedAt || '(not recorded)');
      state = addLabelValue(state, doc, fonts, 'SHA-256', item.sha256);
      state = addLabelValue(state, doc, fonts, 'Chain hash', item.chainHash || '(not recorded)');
      state.y -= 8;
    }
  }

  // Custody log.
  {
    let state = newSectionPage(doc, 'Chain of custody', fonts);
    if (!custody.length) {
      state = addWrappedLines(state, doc, fonts, '(no custody entries)', { color: MUTED_COLOR });
    }
    for (const entry of custody) {
      state = addWrappedLines(
        state,
        doc,
        fonts,
        `${entry.ts || '(no time)'} · ${entry.action || '(unknown action)'}`,
        { bold: true },
      );
      state = addLabelValue(state, doc, fonts, 'Evidence ID', entry.evidenceId || '(not recorded)');
      state = addLabelValue(state, doc, fonts, 'Actor', entry.actor || '(not recorded)');
      state = addLabelValue(state, doc, fonts, 'Previous hash', entry.prevHash || '(genesis)');
      state = addLabelValue(state, doc, fonts, 'Entry hash', entry.entryHash || '(not recorded)');
      state.y -= 8;
    }
  }

  // Add image pages only after metadata pages. Bytes never leave this function or the browser.
  for (const item of items) {
    if (!item.bytes) continue;
    try {
      const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      const mime = String(item.mime || '');
      const image = mime.includes('png')
        ? await doc.embedPng(item.bytes)
        : mime.includes('jpeg') || mime.includes('jpg')
          ? await doc.embedJpg(item.bytes)
          : null;

      page.drawText(cleanText(`${item.fileName} · ${item.mime}`), {
        x: 50,
        y: 800,
        size: 10,
        font: fonts.bold,
        color: TEXT_COLOR,
      });
      if (!image) {
        page.drawText('Binary content preview is not available for this MIME type.', {
          x: 50,
          y: 770,
          size: 10,
          font: fonts.regular,
          color: MUTED_COLOR,
        });
        continue;
      }

      const scale = Math.min(495 / image.width, 700 / image.height, 1);
      const width = image.width * scale;
      const height = image.height * scale;
      page.drawImage(image, {
        x: 50,
        y: 780 - height,
        width,
        height,
      });
    } catch {
      // Keep the metadata index even when a browser cannot render a particular image.
    }
  }

  return doc.save();
}
