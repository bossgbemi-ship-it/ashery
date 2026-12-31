import { describe, expect, it } from 'vitest';
import { CHUNK_OVERLAP, CHUNK_SIZE, chunkBlocks, splitSentences, toBlocks } from './chunker';
import { sampleDoc } from './sampleDoc';
import { cosine, topK } from './vectorMath';

describe('chunkBlocks', () => {
  const words = Array.from({ length: 600 }, (_, i) => `word${i}`).join(' ');

  it('respects the size, overlaps neighbours and loses no words', () => {
    const chunks = chunkBlocks([{ label: 'Page 1', text: words }]);
    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks.every((c) => c.text.length <= CHUNK_SIZE)).toBe(true);
    expect(new Set(chunks.flatMap((c) => c.text.split(' '))).size).toBe(600);
    const tail = chunks[0]!.text.slice(-CHUNK_OVERLAP / 2);
    expect(chunks[1]!.text).toContain(tail);
  });

  it('ends even when a single word is longer than a chunk', () => {
    const chunks = chunkBlocks([{ label: 'x', text: 'a'.repeat(1200) }]);
    expect(chunks.map((c) => c.text).join('')).toBe('a'.repeat(1200));
  });

  it('never mixes two sections in one chunk', () => {
    const chunks = chunkBlocks(toBlocks('# One\nalpha\n# Two\nbeta'));
    expect(chunks.map((c) => [c.label, c.text])).toEqual([['One', 'alpha'], ['Two', 'beta']]);
  });
});

it('does not treat a comment inside a code fence as a heading', () => {
  expect(toBlocks('# Setup\n```\n# not a heading\n```')).toHaveLength(1);
});

it('gives every sample section its own citation', () => {
  expect(new Set(chunkBlocks(toBlocks(sampleDoc.text)).map((c) => c.label)).size).toBe(9);
});

it('returns sentence offsets that match the text', () => {
  const text = 'One is here. Two is there.';
  expect(splitSentences(text).map((s) => text.slice(s.start, s.end))).toEqual(['One is here.', 'Two is there.']);
});

describe('vectorMath', () => {
  it('measures direction and ignores length', () => {
    expect(cosine(new Float32Array([1, 0]), new Float32Array([5, 0]))).toBeCloseTo(1);
    expect(cosine(new Float32Array([1, 0]), new Float32Array([0, 2]))).toBeCloseTo(0);
    expect(cosine(new Float32Array([0, 0]), new Float32Array([1, 2]))).toBe(0);
  });
  it('ranks best first', () => expect(topK([0.1, 0.9, 0.5], 2)).toEqual([1, 2]));
});
