import { FileUp, ScrollText } from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import type { Chunk } from '../lib/chunker';
import { ModelProgress, type Progress } from './ModelProgress';

interface Props {
  name: string | null;
  chunks: Chunk[];
  matches: Set<number>;
  selected: number | null;
  progress: Progress | null;
  indexMs: number | null;
  error: string | null;
  onFile: (file: File) => void;
  onSample: () => void;
}

export function DocumentPane({ name, chunks, matches, selected, progress, indexMs, error, onFile, onSample }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const inspector = useRef<HTMLDetailsElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (selected === null || !inspector.current) return;
    inspector.current.open = true;
    inspector.current.querySelector(`[data-chunk="${selected}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [selected]);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <section
      aria-label="Document"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={drop}
      className={`flex min-h-0 flex-col bg-panel ${over ? 'outline-2 -outline-offset-2 outline-accent' : ''}`}
    >
      <div className={`grid gap-4 border-b p-4 sm:p-6 ${name ? '' : 'flex-1 content-center lg:border-b-0'}`}>
        <div>
          <h2 className="text-lg font-semibold break-words">{name ?? 'Open a document'}</h2>
          <p className="mt-1 text-sm text-soft">
            {name && chunks.length > 0 ? (
              <span className="font-mono text-xs tabular-nums">
                {chunks.length} {chunks.length === 1 ? 'passage' : 'passages'}{indexMs !== null && `, indexed in ${(indexMs / 1000).toFixed(1)} s`}
              </span>
            ) : (
              'Drop a PDF, Markdown or text file here. It is read on this device and never uploaded.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={`key grow sm:grow-0 ${name ? '' : 'key-main'}`} onClick={onSample}>
            <ScrollText size={16} aria-hidden />
            Load sample brief
          </button>
          <button type="button" className="key grow sm:grow-0" onClick={() => picker.current?.click()}>
            <FileUp size={16} aria-hidden />
            Choose a file
          </button>
          <input
            ref={picker}
            type="file"
            accept=".pdf,.md,.markdown,.txt"
            className="hidden"
            aria-label="Document file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFile(file);
              e.target.value = '';
            }}
          />
        </div>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      </div>
      {progress && <ModelProgress {...progress} />}
      {chunks.length > 0 && (
        <details ref={inspector} open={matchMedia('(min-width: 64rem)').matches} className="min-h-0 lg:flex-1 lg:overflow-y-auto">
          <summary className="flex min-h-11 items-center border-b px-4 text-sm font-medium sm:px-6">Passages in reading order</summary>
          <ol className="max-h-[60vh] overflow-y-auto lg:max-h-none lg:overflow-visible">
            {chunks.map((chunk) => (
              <li
                key={chunk.id}
                data-chunk={chunk.id}
                className={`border-b border-l-4 px-4 py-3 last:border-b-0 sm:px-5 ${matches.has(chunk.id) ? 'border-l-accent' : 'border-l-transparent'} ${selected === chunk.id ? 'bg-ground' : ''}`}
              >
                <p className="font-mono text-xs text-soft tabular-nums">{chunk.id + 1}. {chunk.label}</p>
                <p className="mt-1 text-sm leading-relaxed break-words">{chunk.text}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
