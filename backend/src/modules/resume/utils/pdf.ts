import { createHash } from "node:crypto";
import { extractText, getDocumentProxy } from "unpdf";

// Every PDF starts with "%PDF-". The browser-sent mime type and file name can be anything,
// so this is the check we trust.
export const isPdf = (file: Buffer) => file.subarray(0, 5).toString("latin1") === "%PDF-";

export const sha256 = (file: Buffer) => createHash("sha256").update(file).digest("hex");

// Keep the user's file name for downloads, minus paths and control characters.
export function cleanFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    // eslint-disable-next-line no-control-regex -- stripping control characters is the point
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 255);
  return cleaned || "resume.pdf";
}

// All text of a PDF, pages joined. A scanned (image-only) PDF gives "" (no OCR yet, T5x).
export async function extractPdfText(file: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(file);
  const { text } = await extractText(pdf, { mergePages: true });
  return text.trim();
}
