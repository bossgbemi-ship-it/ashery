import type { Chunk } from './chunker';

export type Runtime = 'WebGPU' | 'WASM';

export type Source =
  | { name: string; file: File }
  | { name: string; text: string };

export interface Hit {
  chunk: Chunk;
  score: number;
  /** The sentence in the passage closest in meaning to the question. */
  best: [number, number];
}

export interface QueryResult {
  question: string;
  hits: Hit[];
  /** Similarity of every passage, in document order. */
  scores: number[];
  ms: number;
}

export type ToWorker =
  | { type: 'open'; id: number; source: Source }
  | { type: 'query'; id: number; question: string };

export type FromWorker =
  | { type: 'download'; loaded: number; total: number }
  | { type: 'runtime'; runtime: Runtime }
  | { type: 'chunks'; id: number; chunks: Chunk[] }
  | { type: 'indexing'; id: number; done: number; total: number }
  | { type: 'ready'; id: number; ms: number }
  | { type: 'result'; id: number; result: QueryResult }
  | { type: 'error'; id: number; message: string };
