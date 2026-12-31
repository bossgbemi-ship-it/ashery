import type { Block } from './chunker';

/** Reads the text layer of a PDF, one block per page. Runs inside the RAG worker. */
export async function parsePdf(data: ArrayBuffer): Promise<Block[]> {
  // Loading the PDF engine as a module makes pdf.js run it here, in this worker,
  // instead of starting another worker of its own.
  await import('pdfjs-dist/build/pdf.worker.min.mjs');
  const { getDocument } = await import('pdfjs-dist');
  const task = getDocument({ data, useSystemFonts: false, disableFontFace: true, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const blocks: Block[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      const text = items
        .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
        .join('')
        .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')
        .trim();
      if (text) blocks.push({ label: `Page ${number}`, text });
      page.cleanup();
    }
    if (blocks.length === 0) {
      throw new Error('This PDF has no readable text. It is probably a scan, so run it through OCR first.');
    }
    return blocks;
  } catch (error) {
    if ((error as Error).name === 'PasswordException') {
      throw new Error('This PDF is locked with a password. Save an unlocked copy and open that.');
    }
    if ((error as Error).name === 'InvalidPDFException') {
      throw new Error('This file is not a valid PDF. Try exporting it again.');
    }
    throw error;
  } finally {
    await task.destroy();
  }
}
