export interface Progress {
  label: string;
  detail: string;
  /** 0 to 1, or null while the size is unknown. */
  value: number | null;
}

export function ModelProgress({ label, detail, value }: Progress) {
  return (
    <div className="border-b px-4 py-3 sm:px-6">
      <div className="flex justify-between gap-4 text-sm">
        <span>{label}</span>
        <span className="font-mono text-xs leading-5 text-soft tabular-nums">{detail}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : Math.round(value * 100)}
        className="mt-2 h-2 overflow-hidden rounded-[2px] border bg-ground"
        style={{ borderColor: 'var(--edge)' }}
      >
        <div className="h-full origin-left bg-accent transition-transform duration-150" style={{ transform: `scaleX(${value ?? 0})` }} />
      </div>
    </div>
  );
}
