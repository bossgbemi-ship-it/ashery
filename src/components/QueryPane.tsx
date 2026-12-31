import { LoaderCircle, Search } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import type { Hit, QueryResult } from '../lib/protocol';
import { type Credentials, type ProviderId, providers } from '../lib/synthesis';
import { ScoreStrip } from './ScoreStrip';

/** Unrelated questions score about 0.1 with this model. Good matches score 0.3 and up. */
const WEAK = 0.2;

export type Answer = { state: 'writing' } | { state: 'done'; text: string } | { state: 'failed'; message: string };

interface Props {
  hasDocument: boolean;
  suggestions: string[];
  waiting: boolean;
  result: QueryResult | null;
  matches: Set<number>;
  answer: Answer | null;
  synthesis: boolean;
  credentials: Credentials;
  onAsk: (question: string) => void;
  onSelect: (chunk: number) => void;
  onSynthesis: (on: boolean) => void;
  onCredentials: (value: Credentials) => void;
}

export function QueryPane(props: Props) {
  const { hasDocument, suggestions, waiting, result, matches, answer, synthesis, credentials } = props;
  const [question, setQuestion] = useState('');
  const best = result?.hits[0]?.score ?? 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) props.onAsk(question.trim());
  };

  return (
    <section aria-label="Questions" className="flex min-h-0 flex-col bg-ground lg:overflow-y-auto">
      <form onSubmit={submit} className="grid gap-3 border-b p-4 sm:p-6">
        <label htmlFor="question" className="text-sm font-medium">Your question</label>
        <div className="flex gap-3">
          <input
            id="question"
            className="field min-w-0 flex-1"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit(); }}
            disabled={!hasDocument}
            placeholder={hasDocument ? 'Ask in your own words' : 'Open a document first'}
            autoComplete="off"
          />
          <button className="key key-main" disabled={!hasDocument || waiting || !question.trim()}>
            {waiting ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Search size={16} aria-hidden />}
            Ask
          </button>
        </div>
        {hasDocument && suggestions.length > 0 && (
          <ul className="grid gap-x-5 sm:flex sm:flex-wrap">
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  disabled={waiting}
                  className="min-h-11 text-left text-sm text-soft underline decoration-line underline-offset-4 hover:text-ink sm:min-h-8"
                  onClick={() => { setQuestion(s); props.onAsk(s); }}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        <Synthesis {...{ synthesis, credentials }} onSynthesis={props.onSynthesis} onCredentials={props.onCredentials} />
      </form>

      {result ? (
        <div className="grid gap-5 p-4 sm:p-6">
          <div>
            <p role="status" className="mb-3 font-mono text-xs text-soft tabular-nums">
              Searched {result.scores.length} passages in {result.ms} ms
            </p>
            <ScoreStrip scores={result.scores} matches={matches} onSelect={props.onSelect} />
          </div>
          {best < WEAK && (
            <p className="text-sm">Nothing in this document is close to that question. These are the nearest passages, but they may not answer it.</p>
          )}
          {answer && <WrittenAnswer answer={answer} />}
          <ol className="border-t">
            {result.hits.map((hit, i) => (
              <Citation key={hit.chunk.id} hit={hit} rank={i + 1} onSelect={props.onSelect} />
            ))}
          </ol>
        </div>
      ) : (
        <div className="grid flex-1 content-center gap-2 p-6 sm:p-10" aria-busy={waiting}>
          <h2 className="text-lg font-semibold">{waiting ? 'Your question is next' : 'Answers come with their source'}</h2>
          <p className="max-w-prose text-soft">
            {waiting
              ? 'It runs as soon as the document is indexed.'
              : 'You get the four closest passages, the page or section each came from, and the sentence that matches best.'}
          </p>
        </div>
      )}
    </section>
  );
}

function Citation({ hit, rank, onSelect }: { hit: Hit; rank: number; onSelect: (chunk: number) => void }) {
  const { chunk, score, best: [from, to] } = hit;
  return (
    <li className="border-b py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-xs text-soft tabular-nums">[{rank}]</span>
        <button
          type="button"
          onClick={() => onSelect(chunk.id)}
          title="Show this passage in the document"
          className="min-h-9 rounded-[3px] border bg-panel px-2.5 text-left text-sm font-medium"
          style={{ borderColor: 'var(--edge)' }}
        >
          {chunk.label}
        </button>
        <span className="ml-auto font-mono text-xs tabular-nums">{score.toFixed(2)} match</span>
      </div>
      <p className="mt-2 max-w-prose leading-relaxed break-words text-soft">
        {chunk.text.slice(0, from)}
        <mark className="bg-transparent font-medium text-ink underline decoration-accent decoration-2 underline-offset-4">{chunk.text.slice(from, to)}</mark>
        {chunk.text.slice(to)}
      </p>
    </li>
  );
}

function WrittenAnswer({ answer }: { answer: Answer }) {
  let body: ReactNode;
  if (answer.state === 'writing') body = <p className="text-soft">Writing an answer from the passages below</p>;
  else if (answer.state === 'failed') body = <p className="text-bad">{answer.message}</p>;
  else body = <p className="whitespace-pre-wrap">{answer.text}</p>;
  return <div aria-live="polite" className="max-w-prose border-l-4 border-accent bg-panel p-4 leading-relaxed">{body}</div>;
}

function Synthesis({ synthesis, credentials, onSynthesis, onCredentials }: Pick<Props, 'synthesis' | 'credentials' | 'onSynthesis' | 'onCredentials'>) {
  const set = (patch: Partial<Credentials>) => onCredentials({ ...credentials, ...patch });
  const { name, keyHint } = providers[credentials.provider];
  return (
    <div>
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" className="size-4 accent-(--accent)" checked={synthesis} onChange={(e) => onSynthesis(e.target.checked)} />
        Also write an answer with my own API key
      </label>
      {synthesis && (
        <div className="grid gap-3 pt-1 sm:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Provider
            <select className="field" value={credentials.provider} onChange={(e) => {
              const provider = e.target.value as ProviderId;
              onCredentials({ provider, model: providers[provider].model, key: '' });
            }}>
              {Object.entries(providers).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Model
            <input className="field font-mono" value={credentials.model} onChange={(e) => set({ model: e.target.value })} spellCheck={false} autoCapitalize="off" />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Key
            <input className="field font-mono" type="password" value={credentials.key} onChange={(e) => set({ key: e.target.value })} placeholder={keyHint} autoComplete="off" />
          </label>
          <p className="text-sm leading-relaxed text-soft sm:col-span-3">
            This sends your question and the four matched passages to {name}. The rest of the document stays here. The key is kept in this tab and erased when it closes.
          </p>
        </div>
      )}
    </div>
  );
}
