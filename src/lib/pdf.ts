/**
 * Minimal, zero-dependency PDF 1.4 generator for ElderCare PDF reports and exports.
 * Uses standard Type1 Helvetica / Helvetica-Bold fonts on A4 pages (595 x 842 pt).
 */

function sanitizePdfText(input: string): string {
  return String(input ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u2192/g, "->")
    .replace(/\u00B1/g, "+/-")
    .replace(/\u2212/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = String(text ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (!line) {
      line = w.length > maxChars ? w.slice(0, maxChars) : w;
    } else if (line.length + 1 + w.length <= maxChars) {
      line += " " + w;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export class SimplePdfBuilder {
  private pages: string[][] = [[]];
  private readonly pageWidth = 595;
  private readonly pageHeight = 842;
  private readonly margin = 48;
  private y = 786;

  private get current(): string[] {
    return this.pages[this.pages.length - 1];
  }

  private ensureSpace(neededPt: number) {
    if (this.y - neededPt < 66) {
      this.pages.push([]);
      this.y = 786;
    }
  }

  private drawText(
    x: number,
    y: number,
    text: string,
    size: number,
    bold = false,
    r = 0.23,
    g = 0.16,
    b = 0.12
  ) {
    const font = bold ? "/F2" : "/F1";
    const safe = sanitizePdfText(text);
    this.current.push(
      `q ${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg BT ${font} ${size} Tf 1 0 0 1 ${x.toFixed(
        1
      )} ${y.toFixed(1)} Tm (${safe}) Tj ET Q`
    );
  }

  private drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number
  ) {
    this.current.push(
      `q ${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg ${x.toFixed(
        1
      )} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f Q`
    );
  }

  private drawLine(x1: number, y1: number, x2: number, y2: number) {
    this.current.push(
      `q 0.85 0.76 0.63 RG 0.8 w ${x1.toFixed(1)} ${y1.toFixed(
        1
      )} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S Q`
    );
  }

  addBanner(title: string, subtitle: string) {
    this.drawRect(0, this.pageHeight - 92, this.pageWidth, 92, 0.97, 0.95, 0.90);
    this.drawLine(0, this.pageHeight - 92, this.pageWidth, this.pageHeight - 92);
    this.drawText(this.margin, this.pageHeight - 36, "ELDERCARE", 9, true, 0.47, 0.52, 0.41);
    this.drawText(this.margin, this.pageHeight - 58, title, 18, true, 0.40, 0.28, 0.21);
    this.drawText(this.margin, this.pageHeight - 76, subtitle, 10, false, 0.45, 0.35, 0.28);
    this.y = this.pageHeight - 118;
  }

  addSectionHeading(text: string) {
    this.ensureSpace(34);
    this.y -= 8;
    this.drawText(this.margin, this.y, text, 12, true, 0.40, 0.28, 0.21);
    this.y -= 6;
    this.drawLine(this.margin, this.y, this.pageWidth - this.margin, this.y);
    this.y -= 16;
  }

  addParagraph(text: string, size = 10, lineHeight = 14) {
    const maxChars = Math.floor((this.pageWidth - this.margin * 2) / (size * 0.52));
    for (const line of wrapText(text, maxChars)) {
      this.ensureSpace(lineHeight + 4);
      this.drawText(this.margin, this.y, line, size, false, 0.26, 0.20, 0.16);
      this.y -= lineHeight;
    }
    this.y -= 4;
  }

  addKeyValues(pairs: Array<[string, string]>) {
    for (const [k, v] of pairs) {
      this.ensureSpace(16);
      this.drawText(this.margin, this.y, `${k}:`, 9.5, true, 0.40, 0.28, 0.21);
      const valLines = wrapText(v, 68);
      this.drawText(this.margin + 145, this.y, valLines[0], 9.5, false, 0.26, 0.20, 0.16);
      this.y -= 14;
      for (let i = 1; i < valLines.length; i++) {
        this.ensureSpace(14);
        this.drawText(this.margin + 145, this.y, valLines[i], 9.5, false, 0.26, 0.20, 0.16);
        this.y -= 14;
      }
    }
    this.y -= 6;
  }

  addTable(headers: string[], rows: string[][], widths: number[]) {
    const tableWidth = widths.reduce((a, b) => a + b, 0);
    this.ensureSpace(36);
    this.drawRect(this.margin, this.y - 6, tableWidth, 20, 0.94, 0.90, 0.84);
    let cx = this.margin + 4;
    headers.forEach((h, i) => {
      this.drawText(cx, this.y, h, 8.5, true, 0.40, 0.28, 0.21);
      cx += widths[i];
    });
    this.y -= 20;

    rows.forEach((row, idx) => {
      this.ensureSpace(18);
      if (idx % 2 === 1) {
        this.drawRect(this.margin, this.y - 5, tableWidth, 16, 0.98, 0.97, 0.94);
      }
      let rx = this.margin + 4;
      row.forEach((cell, i) => {
        const maxLen = Math.max(6, Math.floor((widths[i] - 8) / 4.4));
        const clipped =
          cell.length > maxLen ? cell.slice(0, maxLen - 2) + ".." : cell;
        this.drawText(rx, this.y, clipped, 8, false, 0.26, 0.20, 0.16);
        rx += widths[i];
      });
      this.y -= 16;
    });
    this.y -= 8;
  }

  build(footerNote = "ElderCare - Warm everyday care summaries. Not a medical diagnosis."): Buffer {
    const pageCount = this.pages.length;
    this.pages.forEach((cmds, idx) => {
      cmds.push(
        `q 0.85 0.76 0.63 RG 0.6 w ${this.margin} 46 m ${
          this.pageWidth - this.margin
        } 46 l S Q`
      );
      const safeFooter = sanitizePdfText(footerNote);
      cmds.push(
        `q 0.47 0.38 0.31 rg BT /F1 8 Tf 1 0 0 1 ${this.margin} 34 Tm (${safeFooter}) Tj ET Q`
      );
      cmds.push(
        `q 0.47 0.38 0.31 rg BT /F1 8 Tf 1 0 0 1 ${
          this.pageWidth - this.margin - 56
        } 34 Tm (Page ${idx + 1} of ${pageCount}) Tj ET Q`
      );
    });

    // Build PDF objects:
    // 1: Catalog, 2: Pages, 3: Font F1, 4: Font F2, then pairs of (Page, Content)
    const objects: string[] = [];
    const pageIds: number[] = [];
    for (let i = 0; i < pageCount; i++) {
      pageIds.push(5 + i * 2);
    }

    objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageIds
        .map((id) => `${id} 0 R`)
        .join(" ")}] /Count ${pageCount} >>\nendobj\n`
    );
    objects.push(
      `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`
    );
    objects.push(
      `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`
    );

    this.pages.forEach((cmds, i) => {
      const pageId = 5 + i * 2;
      const contentId = pageId + 1;
      const stream = cmds.join("\n");
      const streamLen = Buffer.byteLength(stream, "utf8");
      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageWidth} ${this.pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
      );
      objects.push(
        `${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}\nendstream\nendobj\n`
      );
    });

    let body = "%PDF-1.4\n";
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(Buffer.byteLength(body, "utf8"));
      body += obj;
    }
    const xrefPos = Buffer.byteLength(body, "utf8");
    body += `xref\n0 ${objects.length + 1}\n`;
    body += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
      body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    return Buffer.from(body, "utf8");
  }
}
