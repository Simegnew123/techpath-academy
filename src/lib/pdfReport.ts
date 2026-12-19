// pdfReport.ts — Zero-dependency PDF report engine (pure TypeScript).
//
// Generates valid PDF 1.4 documents using the base-14 fonts
// (Helvetica family — no font embedding needed). Supports:
//   • multi-page flow with automatic pagination
//   • headings, body text, key-value pairs, tables with repeating headers
//   • colored status pills and horizontal rules
//   • page numbers and a running header
// Used by the compliance evidence pack PDF export.

// ---------- Unicode → WinAnsi-safe sanitization ----------

const CHAR_MAP: Record<string, string> = {
  "–": "-", "—": "-", "−": "-", "‐": "-",
  "‘": "'", "’": "'", "‛": "'", "“": '"', "”": '"', "„": '"',
  "…": "...", "•": "*", "·": "*", "×": "x", "÷": "/",
  "€": "EUR", "£": "GBP", "→": "->", "←": "<-", "✓": "OK",
};

function sanitize(input: string): string {
  let s = String(input ?? "");
  for (const [k, v] of Object.entries(CHAR_MAP)) s = s.split(k).join(v);
  // Strip combining marks (accents) after NFD decomposition
  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Drop anything outside WinAnsi-printable ASCII
  s = s.replace(/[^\x20-\x7E]/g, "");
  return s;
}

function pdfEscape(input: string): string {
  return sanitize(input).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

// ---------- Color ----------

export type RGB = [number, number, number];

export const COLORS = {
  text: [0.11, 0.13, 0.18] as RGB,
  muted: [0.42, 0.46, 0.54] as RGB,
  line: [0.85, 0.87, 0.91] as RGB,
  brand: [0.29, 0.27, 0.9] as RGB,
  white: [1, 1, 1] as RGB,
  green: [0.05, 0.55, 0.3] as RGB,
  amber: [0.8, 0.55, 0.05] as RGB,
  red: [0.78, 0.16, 0.16] as RGB,
  lightGreen: [0.88, 0.96, 0.91] as RGB,
  lightAmber: [0.99, 0.94, 0.84] as RGB,
  lightRed: [0.99, 0.9, 0.9] as RGB,
  lightGray: [0.95, 0.96, 0.98] as RGB,
};

// ---------- Text width estimation (Helvetica approximations) ----------

const NARROW = "iljtfIr.,:;'|!()[]{}/\\ ";
const WIDE = "MWmw@%&";

function textWidth(s: string, size: number, bold: boolean): number {
  let units = 0;
  for (const ch of sanitize(s)) {
    if (NARROW.includes(ch)) units += 0.32;
    else if (WIDE.includes(ch)) units += 0.92;
    else if (ch >= "A" && ch <= "Z") units += 0.68;
    else if (ch === " ") units += 0.3;
    else units += 0.55;
  }
  return units * size * (bold ? 1.06 : 1);
}

/** Word-wrap a string into lines that fit maxW at the given size. Caps at 3 lines. */
function wrapText(s: string, maxW: number, size: number): string[] {
  const words = sanitize(s).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (textWidth(test, size, false) > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  // Hard-break single words longer than the column
  const out: string[] = [];
  for (const l of lines) {
    if (textWidth(l, size, false) <= maxW) {
      out.push(l);
      continue;
    }
    let cur = "";
    for (const ch of l) {
      if (textWidth(cur + ch, size, false) > maxW && cur) {
        out.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) out.push(cur);
  }
  return out.slice(0, 3);
}

// ---------- Document model ----------

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

type FontKey = "F1" | "F2" | "F3"; // Helvetica / Bold / Oblique

export class PdfDoc {
  private pages: string[][] = [];
  private ops: string[] = [];
  private y = PAGE_H - MARGIN;
  private pageNumber = 0;
  private headerTitle = "";
  private footerNote = "";

  constructor(opts: { headerTitle?: string; footerNote?: string } = {}) {
    this.headerTitle = sanitize(opts.headerTitle || "");
    this.footerNote = sanitize(opts.footerNote || "");
    this.addPage();
  }

  addPage() {
    if (this.ops.length > 0) this.pages.push(this.ops);
    this.ops = [];
    this.pageNumber += 1;
    this.y = PAGE_H - MARGIN - (this.pageNumber > 1 ? 24 : 0);
    // Running header (all pages)
    if (this.headerTitle) {
      this.text(MARGIN, PAGE_H - 30, this.headerTitle, { size: 8, color: COLORS.muted });
    }
    // Footer: page number
    const label = `Page ${this.pageNumber}`;
    this.text(PAGE_W - MARGIN - textWidth(label, 8, false), 26, label, {
      size: 8,
      color: COLORS.muted,
    });
    if (this.footerNote) {
      this.text(MARGIN, 26, this.footerNote, { size: 8, color: COLORS.muted });
    }
    this.y = PAGE_H - MARGIN - 14;
  }

  private ensure(h: number) {
    if (this.y - h < 56) {
      this.addPage();
      return true;
    }
    return false;
  }

  text(
    x: number,
    y: number,
    s: string,
    opts: {
      size?: number;
      bold?: boolean;
      italic?: boolean;
      color?: RGB;
      align?: "left" | "right" | "center";
      width?: number;
    } = {}
  ) {
    const size = opts.size ?? 10;
    const font: FontKey = opts.bold ? "F2" : opts.italic ? "F3" : "F1";
    const color = opts.color ?? COLORS.text;
    let tx = x;
    const w = textWidth(s, size, !!opts.bold);
    if (opts.align === "right") tx = x - w;
    if (opts.align === "center" && opts.width) tx = x + (opts.width - w) / 2;
    const [r, g, b] = color;
    this.ops.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ` +
        `${tx.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(s)}) Tj ET`
    );
  }

  rect(x: number, y: number, w: number, h: number, fill: RGB, radius = 4) {
    const [r, g, b] = fill;
    // Rounded rect approximation with plain rect (PDF base ops)
    this.ops.push(
      `q ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ` +
        `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`
    );
  }

  hline(x1: number, x2: number, y: number, color: RGB = COLORS.line, width = 0.6) {
    const [r, g, b] = color;
    this.ops.push(
      `q ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${width} w ` +
        `${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S Q`
    );
  }

  // ---------- High-level layout helpers ----------

  title(s: string, opts: { size?: number } = {}) {
    const size = opts.size ?? 20;
    this.ensure(size + 12);
    this.text(MARGIN, this.y - size, s, { size, bold: true, color: COLORS.text });
    this.y -= size + 10;
  }

  heading(s: string) {
    this.ensure(48);
    this.y -= 10;
    this.text(MARGIN, this.y - 13, s, { size: 13, bold: true, color: COLORS.brand });
    this.y -= 19; // move below the text baseline with a gap
    this.hline(MARGIN, PAGE_W - MARGIN, this.y, COLORS.line);
    this.y -= 10;
  }

  paragraph(s: string, opts: { size?: number; color?: RGB } = {}) {
    const size = opts.size ?? 9.5;
    const color = opts.color ?? COLORS.text;
    const maxW = CONTENT_W;
    const words = sanitize(s).split(/\s+/);
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (textWidth(test, size, false) > maxW) {
        this.ensure(size + 4);
        this.text(MARGIN, this.y - size, line, { size, color });
        this.y -= size + 3;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      this.ensure(size + 4);
      this.text(MARGIN, this.y - size, line, { size, color });
      this.y -= size + 3;
    }
    this.y -= 4;
  }

  kv(label: string, value: string) {
    this.ensure(14);
    this.text(MARGIN, this.y - 10, label, { size: 9, color: COLORS.muted });
    this.text(MARGIN + 150, this.y - 10, value, { size: 10, bold: true });
    this.y -= 15;
  }

  gap(h: number) {
    this.y -= h;
  }

  /** Colored status pill, e.g. COMPLIANT / ATTENTION */
  pill(x: number, y: number, label: string, kind: "green" | "amber" | "red" | "gray") {
    const map = {
      green: [COLORS.lightGreen, COLORS.green],
      amber: [COLORS.lightAmber, COLORS.amber],
      red: [COLORS.lightRed, COLORS.red],
      gray: [COLORS.lightGray, COLORS.muted],
    } as const;
    const [bg, fg] = map[kind];
    const size = 7.5;
    const w = textWidth(label, size, true) + 14;
    this.rect(x, y - 3, w, 14, bg);
    this.text(x + 7, y + 1, label, { size, bold: true, color: fg });
    return w;
  }

  /** Table with repeating header across page breaks. Supports cell wrapping. */
  table(opts: {
    columns: {
      header: string;
      width: number;
      align?: "left" | "right" | "center";
      pillKey?: (row: Record<string, string>) => "green" | "amber" | "red" | "gray" | null;
      wrap?: boolean;
    }[];
    rows: Record<string, string>[];
    rowHeight?: number;
    zebra?: boolean;
  }) {
    const rowH = opts.rowHeight ?? 16;
    const totalW = opts.columns.reduce((s, c) => s + c.width, 0);
    if (totalW > CONTENT_W + 1) {
      const scale = CONTENT_W / totalW;
      opts.columns.forEach((c) => (c.width *= scale));
    }

    const drawHeader = () => {
      this.ensure(rowH * 2 + 10);
      this.rect(MARGIN, this.y - 2, CONTENT_W, rowH, COLORS.lightGray);
      let x = MARGIN;
      for (const col of opts.columns) {
        if (col.align === "right") {
          this.text(x + col.width - 6, this.y + rowH - 11, col.header, { size: 7.5, bold: true, align: "right", color: COLORS.muted });
        } else {
          this.text(x + 6, this.y + rowH - 11, col.header, { size: 7.5, bold: true, color: COLORS.muted });
        }
        x += col.width;
      }
      this.y -= rowH + 2;
    };

    drawHeader();

    opts.rows.forEach((row, i) => {
      // Pre-wrap cell content (wrap columns) or truncate to fit (plain columns)
      const cellLines = opts.columns.map((col) => {
        const value = row[col.header] ?? "";
        if (col.wrap) return wrapText(value, col.width - 12, 8);
        let v = sanitize(value);
        while (textWidth(v, 8, false) > col.width - 12 && v.length > 1) v = v.slice(0, -1);
        return [v];
      });
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const thisRowH = Math.max(rowH, maxLines * 10 + 8);

      if (this.y - thisRowH < 56) {
        this.addPage();
        drawHeader();
      }
      if (opts.zebra && i % 2 === 0) {
        this.rect(MARGIN, this.y - thisRowH, CONTENT_W, thisRowH, COLORS.lightGray);
      }
      let x = MARGIN;
      cellLines.forEach((lines, ci) => {
        const col = opts.columns[ci];
        const pillKind = col.pillKey ? col.pillKey(row) : null;
        const firstBaseline = this.y - thisRowH + 12;
        if (pillKind) {
          this.pill(x + 4, firstBaseline, lines[0], pillKind);
        } else if (col.align === "right") {
          let v = lines[0];
          while (textWidth(v, 8, false) > col.width - 10 && v.length > 1) v = v.slice(0, -1);
          this.text(x + col.width - 6, firstBaseline, v, { size: 8, align: "right" });
        } else if (col.align === "center") {
          this.text(x + col.width / 2, firstBaseline, lines[0], { size: 8, align: "center", width: col.width });
        } else {
          let ty = firstBaseline;
          for (const line of lines) {
            this.text(x + 6, ty, line, { size: 8 });
            ty -= 10;
          }
        }
        x += col.width;
      });
      this.y -= thisRowH;
    });
    this.y -= 8;
  }

  /** Big KPI stat card row */
  stats(items: { label: string; value: string; tone?: "green" | "amber" | "red" | "plain" }[]) {
    const cols = 4;
    const cardW = (CONTENT_W - 12 * (cols - 1)) / cols;
    const cardH = 46;
    let col = 0;
    for (const item of items) {
      if (col >= cols) {
        this.y -= cardH + 10;
        col = 0;
      }
      this.ensure(cardH + 10);
      const x = MARGIN + col * (cardW + 12);
      this.rect(x, this.y - cardH, cardW, cardH, COLORS.lightGray);
      const toneColor =
        item.tone === "green" ? COLORS.green : item.tone === "amber" ? COLORS.amber : item.tone === "red" ? COLORS.red : COLORS.text;
      this.text(x + 10, this.y - 22, item.value, { size: 16, bold: true, color: toneColor });
      this.text(x + 10, this.y - 38, item.label, { size: 7.5, color: COLORS.muted });
      col += 1;
    }
    this.y -= cardH + 14;
  }

  /** Signature / sign-off block */
  signoff(preparedBy: string) {
    this.ensure(110);
    this.y -= 16;
    this.heading("Sign-off");
    this.paragraph(
      "This evidence pack was generated automatically from live platform data. " +
        "Review and countersign to accept the compliance position as of the date shown on the cover."
    );
    const lineW = (CONTENT_W - 24) / 2;
    const baseY = this.y - 34;
    this.hline(MARGIN, MARGIN + lineW, baseY, COLORS.text, 0.8);
    this.hline(MARGIN + lineW + 24, PAGE_W - MARGIN, baseY, COLORS.text, 0.8);
    this.text(MARGIN, baseY - 12, "Client sign-off (name / date)", { size: 8, color: COLORS.muted });
    this.text(MARGIN + lineW + 24, baseY - 12, `Issued by: ${preparedBy}`, { size: 8, color: COLORS.muted });
    this.y = baseY - 30;
  }

  // ---------- PDF assembly ----------

  build(): Uint8Array {
    if (this.ops.length > 0) this.pages.push(this.ops);
    const pageContents = this.pages.map((ops) => ops.join("\n"));

    // Object layout:
    // 1: Catalog, 2: Pages, 3: F1, 4: F2, 5: F3, then per page: content + page objects
    const objects: string[] = [];
    const pageCount = pageContents.length;
    const firstPageObj = 6;

    objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
    const kids = pageContents.map((_, i) => `${firstPageObj + i * 2 + 1} 0 R`).join(" ");
    objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`;
    objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
    objects[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;
    objects[5] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>`;

    pageContents.forEach((content, i) => {
      const contentObjNum = firstPageObj + i * 2;
      const pageObjNum = contentObjNum + 1;
      objects[contentObjNum] = `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`;
      objects[pageObjNum] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjNum} 0 R >>`;
    });

    const total = objects.length - 1;
    let out = "%PDF-1.4\n";
    const offsets: number[] = new Array(total + 1).fill(0);
    for (let num = 1; num <= total; num++) {
      offsets[num] = Buffer.byteLength(out, "latin1");
      out += `${num} 0 obj\n${objects[num]}\nendobj\n`;
    }
    const xrefPos = Buffer.byteLength(out, "latin1");
    out += `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
    for (let num = 1; num <= total; num++) {
      out += `${String(offsets[num]).padStart(10, "0")} 00000 n \n`;
    }
    out += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    return new Uint8Array(Buffer.from(out, "latin1"));
  }
}
