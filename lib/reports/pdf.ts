/**
 * Minimal, dependency-free PDF writer for NUVORA reports.
 * Uses standard Helvetica and Latin-1 text (Indonesian labels are ASCII-safe).
 * Returns a valid PDF with xref table; no external service or font file.
 */

const PAGE_HEIGHT = 842;
const TOP = 790;
const LINE_HEIGHT = 16;
const MAX_LINES_PER_PAGE = 46;

function escapeText(value: string): string {
  return value
    .replace(/[\\()]/g, "\\$&")
    .replace(/[^\x20-\x7E]/g, "?")
    .slice(0, 160);
}

export function buildSimplePdf(title: string, lines: string[]): Buffer {
  const chunks: string[][] = [];
  for (let i = 0; i < lines.length; i += MAX_LINES_PER_PAGE) {
    chunks.push([title, ...lines.slice(i, i + MAX_LINES_PER_PAGE)]);
  }
  if (chunks.length === 0) chunks.push([title, "Tidak ada data untuk periode ini."]);

  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pageIds: number[] = [];

  for (const chunk of chunks) {
    const ops = [`BT`, `/F1 11 Tf`, `${LINE_HEIGHT} TL`, `50 ${TOP} Td`];
    for (const line of chunk) {
      ops.push(`(${escapeText(line)}) Tj`, "T*");
    }
    ops.push("ET");
    const content = ops.join("\n");
    const contentId = add(
      `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    );
    pageIds.push(
      add(
        `<< /Type /Page /Parent __PAGES__ /MediaBox [0 0 595 ${PAGE_HEIGHT}] ` +
          `/Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      ),
    );
  }

  const pagesId = add(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
  );
  // Replace placeholder parent reference now that the Pages id is known.
  for (const id of pageIds) {
    objects[id - 1] = objects[id - 1].replace("__PAGES__", String(pagesId));
  }
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf +=
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, "latin1");
}
