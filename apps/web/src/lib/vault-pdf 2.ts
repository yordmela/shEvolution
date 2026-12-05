import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'pdf-lib';

function safeText(input: unknown): string {
  return String(input ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrap(text: string, max = 88): string[] {
  const words = safeText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > max) {
      if (line) lines.push(line);
      line = w.length > max ? w.slice(0, max) : w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export type PdfItem = {
  fileName: string;
  mime: string;
  sha256: string;
  deviceTime?: string;
  receivedAt?: string;
  bytes?: Uint8Array | null;
};

export type PdfCustody = {
  ts?: string;
  action?: string;
  evidenceId?: string;
  prevHash?: string;
  entryHash?: string;
};

export type PdfSummary = {
  incident_summary?: string;
  applicable_provisions?: Array<{ instrument?: string; article?: string }>;
};

export async function buildEvidencePdf(input: {
  summary: PdfSummary;
  items: PdfItem[];
  custody: PdfCustody[];
  generatedAt?: string;
}): Promise<Uint8Array> {
  const {
    summary,
    items,
    custody,
    generatedAt = new Date().toISOString(),
  } = input;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = rgb(0.1, 0.14, 0.12);
  const muted = rgb(0.3, 0.35, 0.32);

  const drawLines = (
    page: PDFPage,
    startY: number,
    lines: string[],
    opts: { size?: number; bold?: boolean; gap?: number } = {},
  ) => {
    const size = opts.size ?? 10;
    const gap = opts.gap ?? 4;
    const useFont: PDFFont = opts.bold ? fontBold : font;
    let y = startY;
    for (const raw of lines) {
      const t = safeText(raw).slice(0, 110);
      if (!t) continue;
      if (y < 50) break;
      page.drawText(t, { x: 50, y, size, font: useFont, color });
      y -= size + gap;
    }
    return y;
  };

  {
    const page = doc.addPage([595, 842]);
    let y = 780;
    y = drawLines(page, y, ['Daily Notes — Evidence Pack'], {
      size: 18,
      bold: true,
      gap: 10,
    });
    y = drawLines(
      page,
      y,
      ['Court-oriented documentation (demo)', `Generated: ${generatedAt}`],
      { size: 10, gap: 6 },
    );
    y -= 8;
    y = drawLines(page, y, ['Integrity notes'], { size: 13, bold: true });
    y = drawLines(
      page,
      y,
      wrap(
        'Each item was hashed (SHA-256) and encrypted on the device before upload. The server stores ciphertext only. This pack was assembled locally after decryption. Court admissibility is not guaranteed.',
      ),
      { size: 10 },
    );
    y -= 8;
    y = drawLines(page, y, ['AI summary'], { size: 13, bold: true });
    y = drawLines(page, y, wrap(summary?.incident_summary || '(no summary)'), {
      size: 10,
    });
    if (summary?.applicable_provisions?.length) {
      y -= 6;
      y = drawLines(page, y, ['Cited provisions (information only)'], {
        size: 12,
        bold: true,
      });
      for (const p of summary.applicable_provisions) {
        y = drawLines(
          page,
          y,
          [`- ${safeText(p.instrument)} Art. ${safeText(p.article)}`],
          { size: 10 },
        );
      }
    }
    drawLines(
      page,
      y - 8,
      ['This is legal information, not legal advice. Contact EWLA (ewla-et.org) or 7711.'],
      { size: 9 },
    );
  }

  {
    const page = doc.addPage([595, 842]);
    let y = 800;
    page.drawText('Evidence index', { x: 50, y, size: 16, font: fontBold, color });
    y -= 28;
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx]!;
      if (y < 70) break;
      page.drawText(`${idx + 1}. ${safeText(it.fileName).slice(0, 40)}`, {
        x: 50,
        y,
        size: 11,
        font: fontBold,
        color,
      });
      y -= 14;
      page.drawText(
        `${safeText(it.mime).slice(0, 20)}  |  ${safeText(it.deviceTime || it.receivedAt || '').slice(0, 25)}`,
        { x: 58, y, size: 9, font, color: muted },
      );
      y -= 12;
      page.drawText(`SHA-256: ${safeText(it.sha256)}`, {
        x: 58,
        y,
        size: 8,
        font,
        color: muted,
      });
      y -= 18;
    }
    if (!items.length) {
      page.drawText('(no items)', { x: 50, y, size: 10, font, color: muted });
    }
  }

  {
    const page = doc.addPage([595, 842]);
    let y = 800;
    page.drawText('Chain of custody', { x: 50, y, size: 16, font: fontBold, color });
    y -= 24;
    if (!custody.length) {
      page.drawText('(no custody entries)', { x: 50, y, size: 10, font, color: muted });
    }
    for (const c of custody) {
      if (y < 70) break;
      page.drawText(
        safeText(`${c.ts || ''}  ${c.action || ''}  evidence=${c.evidenceId || ''}`).slice(0, 95),
        { x: 40, y, size: 9, font, color },
      );
      y -= 12;
      const prev = c.prevHash ? String(c.prevHash).slice(0, 16) : '(genesis)';
      page.drawText(`prev=${prev}...`, { x: 48, y, size: 7, font, color: muted });
      y -= 10;
      page.drawText(`entry=${safeText(c.entryHash || '')}`, {
        x: 48,
        y,
        size: 7,
        font,
        color: muted,
      });
      y -= 16;
    }
  }

  for (const it of items.slice(0, 5)) {
    if (!it.bytes) continue;
    try {
      const page = doc.addPage([595, 842]);
      const mime = String(it.mime || '');
      let img;
      if (mime.includes('png')) img = await doc.embedPng(it.bytes);
      else if (mime.includes('jpeg') || mime.includes('jpg'))
        img = await doc.embedJpg(it.bytes);
      else {
        try {
          img = await doc.embedPng(it.bytes);
        } catch {
          img = await doc.embedJpg(it.bytes);
        }
      }
      const scale = Math.min(495 / img.width, 700 / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawText(
        safeText(`${it.fileName}  (${String(it.sha256 || '').slice(0, 16)}...)`).slice(0, 90),
        { x: 50, y: 800, size: 10, font: fontBold, color },
      );
      page.drawImage(img, { x: 50, y: 780 - h, width: w, height: h });
    } catch {
      /* skip */
    }
  }

  return doc.save();
}
