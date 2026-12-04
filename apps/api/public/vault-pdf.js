import { PDFDocument, StandardFonts, rgb } from "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm";

/** StandardFonts are WinAnsi-only — strip / replace unsupported glyphs. */
function safeText(input) {
  return String(input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function wrap(text, max = 88) {
  const words = safeText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > max) {
      if (line) lines.push(line);
      line = w.length > max ? w.slice(0, max) : w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

/**
 * Build court-oriented evidence pack PDF in the browser (SRS FE-12).
 */
export async function buildEvidencePdf({
  summary,
  items,
  custody,
  generatedAt = new Date().toISOString(),
}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = rgb(0.1, 0.14, 0.12);
  const muted = rgb(0.3, 0.35, 0.32);

  const drawLines = (page, startY, lines, { size = 10, bold = false, gap = 4 } = {}) => {
    let y = startY;
    for (const raw of lines) {
      const t = safeText(raw).slice(0, 110);
      if (!t) continue;
      if (y < 50) break;
      page.drawText(t, {
        x: 50,
        y,
        size,
        font: bold ? fontBold : font,
        color,
      });
      y -= size + gap;
    }
    return y;
  };

  // Cover
  {
    const page = doc.addPage([595, 842]);
    let y = 780;
    y = drawLines(page, y, ["Shevolution — Evidence Pack"], { size: 18, bold: true, gap: 10 });
    y = drawLines(page, y, ["Court-oriented documentation (demo)", `Generated: ${generatedAt}`], {
      size: 10,
      gap: 6,
    });
    y -= 8;
    y = drawLines(page, y, ["Integrity notes"], { size: 13, bold: true });
    y = drawLines(
      page,
      y,
      wrap(
        "Each item was hashed (SHA-256) and encrypted on the device before upload. The server stores ciphertext only. This pack was assembled locally after decryption. Court admissibility is not guaranteed.",
      ),
      { size: 10 },
    );
    y -= 8;
    y = drawLines(page, y, ["AI summary"], { size: 13, bold: true });
    y = drawLines(page, y, wrap(summary?.incident_summary || "(no summary)"), { size: 10 });
    if (summary?.applicable_provisions?.length) {
      y -= 6;
      y = drawLines(page, y, ["Cited provisions (information only)"], { size: 12, bold: true });
      for (const p of summary.applicable_provisions) {
        y = drawLines(page, y, [
          `- ${safeText(p.instrument)} Art. ${safeText(p.article)}`,
        ], { size: 10 });
      }
    }
    drawLines(
      page,
      y - 8,
      ["This is legal information, not legal advice. Contact EWLA (ewla-et.org) or 7711."],
      { size: 9 },
    );
  }

  // Index
  {
    const page = doc.addPage([595, 842]);
    let y = 800;
    page.drawText("Evidence index", { x: 50, y, size: 16, font: fontBold, color });
    y -= 28;
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      if (y < 70) break;
      const name = safeText(it.fileName).slice(0, 40);
      const mime = safeText(it.mime).slice(0, 20);
      const when = safeText(it.deviceTime || it.receivedAt || "").slice(0, 25);
      page.drawText(`${idx + 1}. ${name}`, { x: 50, y, size: 11, font: fontBold, color });
      y -= 14;
      page.drawText(`${mime}  |  ${when}`, { x: 58, y, size: 9, font, color: muted });
      y -= 12;
      page.drawText(`SHA-256: ${safeText(it.sha256)}`, { x: 58, y, size: 8, font, color: muted });
      y -= 18;
    }
    if (!items.length) {
      page.drawText("(no items)", { x: 50, y, size: 10, font, color: muted });
    }
  }

  // Custody
  {
    const page = doc.addPage([595, 842]);
    let y = 800;
    page.drawText("Chain of custody", { x: 50, y, size: 16, font: fontBold, color });
    y -= 24;
    const rows = Array.isArray(custody) ? custody : [];
    if (!rows.length) {
      page.drawText("(no custody entries)", { x: 50, y, size: 10, font, color: muted });
    }
    for (const c of rows) {
      if (y < 70) break;
      page.drawText(
        safeText(`${c.ts || ""}  ${c.action || ""}  evidence=${c.evidenceId || ""}`).slice(0, 95),
        { x: 40, y, size: 9, font, color },
      );
      y -= 12;
      const prev = c.prevHash ? String(c.prevHash).slice(0, 16) : "(genesis)";
      page.drawText(`prev=${prev}...`, { x: 48, y, size: 7, font, color: muted });
      y -= 10;
      page.drawText(`entry=${safeText(c.entryHash || "")}`, {
        x: 48,
        y,
        size: 7,
        font,
        color: muted,
      });
      y -= 16;
    }
  }

  // Images
  for (const it of items.slice(0, 5)) {
    if (!it.bytes) continue;
    try {
      const page = doc.addPage([595, 842]);
      const mime = String(it.mime || "");
      let img;
      if (mime.includes("png")) img = await doc.embedPng(it.bytes);
      else if (mime.includes("jpeg") || mime.includes("jpg")) img = await doc.embedJpg(it.bytes);
      else {
        try {
          img = await doc.embedPng(it.bytes);
        } catch {
          img = await doc.embedJpg(it.bytes);
        }
      }
      const maxW = 495;
      const maxH = 700;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawText(
        safeText(`${it.fileName}  (${String(it.sha256 || "").slice(0, 16)}...)`).slice(0, 90),
        { x: 50, y: 800, size: 10, font: fontBold, color },
      );
      page.drawImage(img, { x: 50, y: 780 - h, width: w, height: h });
    } catch {
      /* skip non-embeddable */
    }
  }

  return doc.save();
}
