import { env, type FeatureExtractionPipeline, pipeline } from '@huggingface/transformers';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { type Block, type Chunk, chunkBlocks, splitSentences, toBlocks } from '../lib/chunker';
import { parsePdf } from '../lib/pdfParser';
import type { FromWorker, QueryResult, Runtime, Source, ToWorker } from '../lib/protocol';
import { cosine, topK } from '../lib/vectorMath';

const MODEL = 'Xenova/all-MiniLM-L6-v2';
const TOP_K = 4;
const BATCH = 16;

const scope = self as unknown as DedicatedWorkerGlobalScope;
const post = (message: FromWorker) => scope.postMessage(message);

env.allowLocalModels = false;
// Serve the inference engine from this site instead of the library's default CDN.
const wasm = env.backends.onnx.wasm!;
wasm.wasmPaths = { wasm: wasmUrl };
wasm.numThreads = 1;

interface Index {
  chunks: Chunk[];
  vectors: Float32Array[];
}

let extractor: Promise<FeatureExtractionPipeline> | null = null;
let latest = 0;
let index: Promise<Index | null> = Promise.resolve(null);

async function load(runtime: Runtime, dtype: 'fp16' | 'fp32' | 'q8'): Promise<FeatureExtractionPipeline> {
  const files = new Map<string, { loaded: number; total: number }>();
  const pipe = await pipeline('feature-extraction', MODEL, {
    device: runtime === 'WebGPU' ? 'webgpu' : 'wasm',
    dtype,
    progress_callback: (event) => {
      if (event.status !== 'progress') return;
      files.set(event.file, { loaded: event.loaded, total: event.total });
      let loaded = 0;
      let total = 0;
      for (const file of files.values()) {
        loaded += file.loaded;
        total += file.total;
      }
      post({ type: 'download', loaded, total });
    },
  });
  // The first run compiles the graph. It also proves the runtime works before we commit to it.
  await pipe('warm up', { pooling: 'mean', normalize: true });
  post({ type: 'runtime', runtime });
  return pipe;
}

async function loadBest(): Promise<FeatureExtractionPipeline> {
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
  // A software adapter is slower than WASM, so only a real GPU counts.
  if (adapter && !adapter.info.isFallbackAdapter) {
    try {
      return await load('WebGPU', adapter.features.has('shader-f16') ? 'fp16' : 'fp32');
    } catch (error) {
      console.warn('WebGPU could not run the model. Using WASM instead.', error);
    }
  }
  return load('WASM', 'q8');
}

function getExtractor(): Promise<FeatureExtractionPipeline> {
  extractor ??= loadBest().catch((error: unknown) => {
    extractor = null;
    console.error(error);
    throw new Error('The language model could not be downloaded. Check your connection, then open the document again.');
  });
  return extractor;
}

async function embed(texts: string[]): Promise<Float32Array[]> {
  const pipe = await getExtractor();
  const output = await pipe(texts, { pooling: 'mean', normalize: true });
  const width = output.dims[1]!;
  const data = output.data as Float32Array;
  const vectors = texts.map((_, i) => data.slice(i * width, (i + 1) * width));
  output.dispose();
  return vectors;
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('The file could not be read. Try opening it again.'));
    reader.readAsText(file);
  });
}

async function readSource(source: Source): Promise<Block[]> {
  if ('text' in source) return toBlocks(source.text);
  if (/\.pdf$/i.test(source.name)) return parsePdf(await source.file.arrayBuffer());
  return toBlocks(await readText(source.file));
}

async function open(id: number, source: Source): Promise<Index | null> {
  const started = performance.now();
  const model = getExtractor();
  model.catch(() => {}); // Reported below, once the passages are on screen.
  const chunks = chunkBlocks(await readSource(source));
  if (id !== latest) return null;
  if (chunks.length === 0) throw new Error('This file is empty. Open one that contains text.');
  post({ type: 'chunks', id, chunks });
  await model;

  const vectors: Float32Array[] = [];
  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH);
    vectors.push(...(await embed(batch.map((c) => `${c.label}. ${c.text}`))));
    if (id !== latest) return null; // A newer document replaced this one.
    post({ type: 'indexing', id, done: vectors.length, total: chunks.length });
  }
  post({ type: 'ready', id, ms: Math.round(performance.now() - started) });
  return { chunks, vectors };
}

async function query(question: string, current: Index): Promise<QueryResult> {
  const started = performance.now();
  const [target] = await embed([question]);
  const scores = current.vectors.map((vector) => cosine(target!, vector));
  const top = topK(scores, TOP_K);

  // Compare each sentence of the winning passages with the question to choose the highlight.
  const candidates = top.flatMap((chunkIndex) => {
    const { text } = current.chunks[chunkIndex]!;
    return splitSentences(text).map((s) => ({ chunkIndex, ...s, text: text.slice(s.start, s.end) }));
  });
  const vectors = await embed(candidates.map((c) => c.text));
  const hits = top.map((chunkIndex) => {
    let best: [number, number] = [0, 0];
    let bestScore = -Infinity;
    candidates.forEach((candidate, i) => {
      if (candidate.chunkIndex !== chunkIndex) return;
      const score = cosine(target!, vectors[i]!);
      if (score > bestScore) {
        bestScore = score;
        best = [candidate.start, candidate.end];
      }
    });
    return { chunk: current.chunks[chunkIndex]!, score: scores[chunkIndex]!, best };
  });
  return { question, hits, scores, ms: Math.round(performance.now() - started) };
}

scope.addEventListener('message', async ({ data }: MessageEvent<ToWorker>) => {
  if (data.type !== 'open' && data.type !== 'query') return;
  try {
    if (data.type === 'open') {
      latest = data.id;
      const opening = open(data.id, data.source);
      index = opening.catch(() => null);
      await opening;
    } else {
      const current = await index;
      if (data.id !== latest) return;
      if (!current) throw new Error('This document is not indexed. Open it again, then ask.');
      post({ type: 'result', id: data.id, result: await query(data.question, current) });
    }
  } catch (error) {
    post({ type: 'error', id: data.id, message: (error as Error).message });
  }
});
