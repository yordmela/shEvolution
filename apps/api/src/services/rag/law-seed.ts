/** SRS §3.4 — verified Ethiopian law articles for RAG (English demo corpus). */

export type LawChunk = {
  id: string;
  instrument: string;
  article: string;
  lang: string;
  text: string;
  url: string;
  embedding?: number[];
};

export const LAW_CHUNKS: LawChunk[] = [
  {
    id: "const-35",
    instrument: "Constitution (Proc. 1/1995)",
    article: "35",
    lang: "en",
    text: "Article 35 — Rights of Women. Women have equal rights with men; the State shall enforce rights and eliminate traditions that oppress women.",
    url: "https://www.constituteproject.org/constitution/Ethiopia_1994.pdf?lang=en",
  },
  {
    id: "cc-564",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "564",
    lang: "en",
    text: "Art. 564 — Violence against a marriage partner or a person cohabiting in an irregular union.",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "cc-580",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "580",
    lang: "en",
    text: "Art. 580 — Intimidation.",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "cc-581",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "581",
    lang: "en",
    text: "Art. 581 — Threat of accusation or disgrace (covers sextortion-type threats).",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "cc-582",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "582",
    lang: "en",
    text: "Art. 582 — Coercion.",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "cc-613",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "613",
    lang: "en",
    text: "Art. 613 — Defamation and calumny.",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "cc-640",
    instrument: "Criminal Code (Proc. 414/2004)",
    article: "640",
    lang: "en",
    text: "Art. 640 — Obscene or indecent publications.",
    url: "https://www.derechos.org/intlaw/doc/eth1.html",
  },
  {
    id: "comp-12",
    instrument: "Computer Crime (Proc. 958/2016)",
    article: "12",
    lang: "en",
    text: "Art. 12 — Obscene or indecent crimes against minors via computer systems.",
    url: "https://justice.gov.et/en/law/a-proclamation-to-provide-for-computer-crime/",
  },
  {
    id: "comp-13",
    instrument: "Computer Crime (Proc. 958/2016)",
    article: "13",
    lang: "en",
    text: "Art. 13 — Crimes against liberty and reputation: (1) intimidation via computer; (2) fear or psychological strain by repeated messages or surveillance; (3) defamation.",
    url: "https://justice.gov.et/en/law/a-proclamation-to-provide-for-computer-crime/",
  },
  {
    id: "comp-33",
    instrument: "Computer Crime (Proc. 958/2016)",
    article: "33",
    lang: "en",
    text: "Art. 33 — Admissibility of electronic evidence.",
    url: "https://justice.gov.et/en/law/a-proclamation-to-provide-for-computer-crime/",
  },
  {
    id: "comp-34",
    instrument: "Computer Crime (Proc. 958/2016)",
    article: "34",
    lang: "en",
    text: "Art. 34 — Authentication of electronic evidence; burden on the party producing it.",
    url: "https://justice.gov.et/en/law/a-proclamation-to-provide-for-computer-crime/",
  },
  {
    id: "hate-2",
    instrument: "Hate Speech & Disinformation (Proc. 1185/2020)",
    article: "2",
    lang: "en",
    text: "Art. 2 — Definitions including hate speech on the basis of gender among other grounds.",
    url: "https://justice.gov.et/en/law/hate-speech-and-disinformation-prevention-and-suppression-proclamation/",
  },
  {
    id: "hate-4",
    instrument: "Hate Speech & Disinformation (Proc. 1185/2020)",
    article: "4",
    lang: "en",
    text: "Art. 4 — Prohibition of hate speech.",
    url: "https://justice.gov.et/en/law/hate-speech-and-disinformation-prevention-and-suppression-proclamation/",
  },
  {
    id: "pdp-8",
    instrument: "Personal Data Protection (Proc. 1321/2024)",
    article: "8",
    lang: "en",
    text: "Art. 8 — Consent for processing personal data.",
    url: "https://justice.gov.et/en/law/personal-data-protection-proclamation/",
  },
  {
    id: "pdp-9",
    instrument: "Personal Data Protection (Proc. 1321/2024)",
    article: "9",
    lang: "en",
    text: "Art. 9 — Sensitive personal data protections.",
    url: "https://justice.gov.et/en/law/personal-data-protection-proclamation/",
  },
  {
    id: "pdp-28",
    instrument: "Personal Data Protection (Proc. 1321/2024)",
    article: "28",
    lang: "en",
    text: "Art. 28 — Right to erasure.",
    url: "https://justice.gov.et/en/law/personal-data-protection-proclamation/",
  },
];
