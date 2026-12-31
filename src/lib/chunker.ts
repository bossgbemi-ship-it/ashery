export const CHUNK_SIZE = 500;
export const CHUNK_OVERLAP = 80;

/** A stretch of the document with one citation: a PDF page or a headed section. */
export interface Block {
  label: string;
  text: string;
}

export interface Chunk {
  id: number;
  /** "Page 4" or the section heading. */
  label: string;
  text: string;
}

export interface Sentence {
  start: number;
  end: number;
}

/** Splits Markdown or plain text at its headings so every passage can cite its section. */
export function toBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let label = 'Opening';
  let lines: string[] = [];
  let fenced = false;
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) blocks.push({ label, text });
    lines = [];
  };
  for (const line of source.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^#{1,6}\s+(.+?)\s*#*$/.exec(line);
    if (heading) {
      flush();
      label = heading[1]!;
    } else {
      lines.push(line);
    }
  }
  flush();
  return blocks;
}

/**
 * Sliding window over each block. Windows never cross a block, so a citation is never
 * ambiguous, and both ends snap to white space, so no word is cut in half.
 */
export function chunkBlocks(blocks: Block[], size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): Chunk[] {
  const chunks: Chunk[] = [];
  for (const { label, text: raw } of blocks) {
    const text = raw.replace(/\s+/g, ' ').trim();
    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + size, text.length);
      if (end < text.length) {
        const space = text.lastIndexOf(' ', end);
        if (space > start + size / 2) end = space;
      }
      chunks.push({ id: chunks.length, label, text: text.slice(start, end).trim() });
      if (end === text.length) break;
      const next = text.indexOf(' ', end - overlap);
      start = next === -1 || next >= end ? end : next + 1;
    }
  }
  return chunks;
}

export function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  for (const { segment, index } of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) {
    const trimmed = segment.trim();
    if (trimmed.length < 3) continue;
    const start = index + segment.indexOf(trimmed);
    sentences.push({ start, end: start + trimmed.length });
  }
  return sentences.length > 0 ? sentences : [{ start: 0, end: text.length }];
}
