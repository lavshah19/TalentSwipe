// Builds real, minimal PDFs in memory, so tests need no binary fixture files.
// makeTextPdf(lines) has extractable text; makeImageOnlyPdf() draws a shape but has no text,
// like a scanned resume.

function buildPdf(contentStream: string, withFont: boolean) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R${
      withFont ? " /Resources << /Font << /F1 5 0 R >> >>" : ""
    } >>`,
    `<< /Length ${Buffer.byteLength(contentStream, "latin1")} >>\nstream\n${contentStream}\nendstream`,
    ...(withFont ? ["<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"] : []),
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

const escape = (text: string) => text.replace(/[\\()]/g, (c) => `\\${c}`);

export function makeTextPdf(lines: string[]) {
  const body = lines
    .map((line, i) => `BT /F1 11 Tf 50 ${740 - i * 16} Td (${escape(line)}) Tj ET`)
    .join("\n");
  return buildPdf(body, true);
}

export function makeImageOnlyPdf() {
  return buildPdf("0.5 g 50 500 300 200 re f", false);
}
