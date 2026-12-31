interface Props {
  scores: number[];
  matches: Set<number>;
  onSelect: (index: number) => void;
}

/** The whole document as one row of bars. Height is similarity, so you see where the answer lives. */
export function ScoreStrip({ scores, matches, onSelect }: Props) {
  const max = Math.max(...scores, 0.01);
  const gap = scores.length > 80 ? 0 : 0.2;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${scores.length} 100`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Similarity across all ${scores.length} passages. The best matches are passages ${[...matches].sort((a, b) => a - b).map((i) => i + 1).join(', ')}.`}
        className="h-20 w-full border-b"
        style={{ borderColor: 'var(--edge)' }}
      >
        {scores.map((score, i) => {
          const height = Math.max(3, (Math.max(score, 0) / max) * 100);
          return (
            <g key={i} onClick={() => onSelect(i)} className="cursor-pointer">
              <rect x={i} width={1} height={100} fill="transparent" />
              <rect x={i + gap / 2} width={1 - gap} y={100 - height} height={height} fill={matches.has(i) ? 'var(--accent)' : 'var(--edge)'} />
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1.5 flex justify-between text-xs text-soft">
        <span>Start of document</span>
        <span>End</span>
      </figcaption>
    </figure>
  );
}
