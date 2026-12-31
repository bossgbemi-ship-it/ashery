import { Cpu, Lock, Send } from 'lucide-react';
import type { Runtime } from '../lib/protocol';

export function Header({ runtime, sendsTo }: { runtime: Runtime | null; sendsTo: string | null }) {
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b bg-panel px-4 py-3 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">Ashery</h1>
      <p className="hidden text-sm text-soft md:block">Ask a document. Keep it to yourself.</p>
      <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
        <p className="flex items-center gap-1.5" aria-live="polite">
          {sendsTo ? <Send size={14} aria-hidden /> : <Lock size={14} className="text-accent" aria-hidden />}
          {sendsTo ? `Matched passages go to ${sendsTo}` : 'Zero egress: text stays here'}
        </p>
        <p className="hidden items-center gap-1.5 font-mono text-soft sm:flex">
          <Cpu size={14} aria-hidden />
          {runtime ?? 'Model not loaded'}
        </p>
      </div>
    </header>
  );
}
