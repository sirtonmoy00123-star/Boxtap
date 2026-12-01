// Test helper (unit and browser tests; the app never imports it): the text drawn on each page of a PDF made with
// pdf-lib's standard fonts, one string per text line, in drawing order. Lines drawn as pictures (Bangla) are not text.
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream, type PDFRef } from 'pdf-lib';

const WIN_ANSI: Record<number, string> = { 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0xb7: '·' };

function decodeHex(hex: string): string {
  let out = '';
  for (let i = 0; i < hex.length; i += 2) {
    const c = parseInt(hex.slice(i, i + 2), 16);
    out += WIN_ANSI[c] ?? String.fromCharCode(c);
  }
  return out;
}

export async function pdfPagesText(bytes: Uint8Array): Promise<string[][]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const contents = page.node.get(PDFName.of('Contents'));
    const refs = contents instanceof PDFArray ? contents.asArray() : [contents];
    let ops = '';
    for (const r of refs) {
      const stream = doc.context.lookup(r as PDFRef);
      if (stream instanceof PDFRawStream) ops += new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode()) + '\n';
    }
    return [...ops.matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g)].map((m) => decodeHex(m[1]!));
  });
}

/** Number of pictures (logo, photos, signatures, Bangla lines) on a page. */
export async function pdfImageCount(bytes: Uint8Array, pageIndex = 0): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPages()[pageIndex]!;
  const xo = page.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict);
  return xo ? xo.keys().length : 0;
}
