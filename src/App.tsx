import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocumentPane } from './components/DocumentPane';
import { Header } from './components/Header';
import type { Progress } from './components/ModelProgress';
import { type Answer, QueryPane } from './components/QueryPane';
import type { Chunk } from './lib/chunker';
import type { FromWorker, QueryResult, Runtime, Source, ToWorker } from './lib/protocol';
import { sampleDoc, sampleQuestions } from './lib/sampleDoc';
import { type Credentials, loadCredentials, providers, saveCredentials, synthesize } from './lib/synthesis';

const MB = 1_000_000;
const NO_MATCHES = new Set<number>();

export function App() {
  const worker = useRef<Worker | null>(null);
  const docId = useRef(0);
  const [name, setName] = useState<string | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [indexMs, setIndexMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [synthesis, setSynthesis] = useState(false);
  const [credentials, setCredentials] = useState<Credentials>(
    () => loadCredentials() ?? { provider: 'openai', model: providers.openai.model, key: '' },
  );
  const writer = useRef({ synthesis, credentials });
  writer.current = { synthesis, credentials };

  const write = useCallback(async (found: QueryResult) => {
    const { synthesis: on, credentials: c } = writer.current;
    if (!on) return setAnswer(null);
    if (!c.key.trim()) return setAnswer({ state: 'failed', message: 'Add your API key above to get a written answer.' });
    setAnswer({ state: 'writing' });
    let next: Answer;
    try {
      next = { state: 'done', text: await synthesize(c, found.question, found.hits.map((h) => h.chunk)) };
    } catch (e) {
      next = { state: 'failed', message: (e as Error).message };
    }
    // Drop the reply if another question has been asked since.
    setResult((current) => {
      if (current === found) setAnswer(next);
      return current;
    });
  }, []);

  useEffect(() => {
    const w = new Worker(new URL('./workers/rag.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if ('id' in data && data.id !== docId.current) return;
      switch (data.type) {
        case 'download':
          setProgress({
            label: 'Downloading the language model, once',
            detail: `${(data.loaded / MB).toFixed(1)} of ${(data.total / MB).toFixed(1)} MB`,
            value: data.total ? data.loaded / data.total : null,
          });
          break;
        case 'runtime':
          setRuntime(data.runtime);
          break;
        case 'chunks':
          setChunks(data.chunks);
          break;
        case 'indexing':
          setProgress({ label: 'Indexing the document', detail: `${data.done} of ${data.total}`, value: data.done / data.total });
          break;
        case 'ready':
          setProgress(null);
          setIndexMs(data.ms);
          break;
        case 'result':
          setWaiting(false);
          setSelected(null);
          setResult(data.result);
          void write(data.result);
          break;
        case 'error':
          setWaiting(false);
          setProgress(null);
          setError(data.message);
          break;
      }
    };
    return () => w.terminate();
  }, [write]);

  const send = (message: ToWorker) => worker.current?.postMessage(message);

  const open = (source: Source) => {
    setName(source.name);
    setChunks([]);
    setResult(null);
    setAnswer(null);
    setSelected(null);
    setWaiting(false);
    setIndexMs(null);
    setError(null);
    setProgress({ label: 'Reading the document', detail: '', value: null });
    send({ type: 'open', id: ++docId.current, source });
  };

  const openFile = (file: File) => {
    if (/\.(pdf|md|markdown|txt)$/i.test(file.name)) open({ name: file.name, file });
    else setError(`${file.name} is not a PDF, Markdown or text file.`);
  };

  const ask = (question: string) => {
    setWaiting(true);
    setResult(null);
    setAnswer(null);
    send({ type: 'query', id: docId.current, question });
  };

  const matches = useMemo(() => (result ? new Set(result.hits.map((h) => h.chunk.id)) : NO_MATCHES), [result]);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <Header runtime={runtime} sendsTo={synthesis ? providers[credentials.provider].name : null} />
      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] gap-px bg-line lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[minmax(0,1fr)]">
        <DocumentPane
          {...{ name, chunks, matches, selected, progress, indexMs, error }}
          onFile={openFile}
          onSample={() => open(sampleDoc)}
        />
        <QueryPane
          hasDocument={chunks.length > 0}
          suggestions={name === sampleDoc.name ? sampleQuestions : []}
          {...{ waiting, result, matches, answer, synthesis, credentials }}
          onAsk={ask}
          onSelect={setSelected}
          onSynthesis={setSynthesis}
          onCredentials={(value) => {
            setCredentials(value);
            saveCredentials(value.key ? value : null);
          }}
        />
      </main>
      <footer className="flex flex-wrap justify-between gap-x-6 border-t bg-panel px-4 py-2.5 text-xs text-soft sm:px-6">
        <span className="flex gap-5">
          <a href="https://madebyjoseph.com" className="hover:text-ink">Made by Joseph <span aria-hidden>♥</span></a>
          <a href="https://github.com/bossgbemi-ship-it/ashery" className="underline decoration-line underline-offset-4 hover:text-ink">See the code</a>
        </span>
        <span className="font-mono sm:hidden">{runtime ?? 'Model not loaded'}</span>
      </footer>
    </div>
  );
}
