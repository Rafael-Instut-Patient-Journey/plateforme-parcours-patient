/**
 * A minimal one-page PDF (Helvetica, WinAnsi), to give the demo documents a
 * real content without binary fixtures in the repository.
 */
export function demoPdf(lines: string[]): Uint8Array<ArrayBuffer> {
  const latin1 = (text: string) =>
    text
      .replace(/[—–]/g, "-")
      .replace(/[’‘]/g, "'")
      .replace(/œ/g, "oe")
      .replace(/[^\x20-\xff]/g, "");
  const escape = (text: string) => latin1(text).replace(/[\\()]/g, (c) => `\\${c}`);
  const content = lines
    .map((line, index) => {
      const size = index === 0 ? 16 : 11;
      const y = 780 - index * 22 - (index > 0 ? 12 : 0);
      return `BT /F1 ${size} Tf 56 ${y} Td (${escape(line)}) Tj ET`;
    })
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}
