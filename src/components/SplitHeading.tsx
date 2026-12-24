import { Fragment } from 'react';

interface Segment {
  text: string;
  italic?: boolean;
}

interface SplitHeadingProps {
  segments: Segment[];
  className?: string;
  id?: string;
}

export function SplitHeading({ segments, className, id }: SplitHeadingProps) {
  let wordIndex = 0;

  return (
    <h2 id={id} className={className}>
      {segments.map((seg, sIdx) => {
        const parts = seg.text.split(/(\s+)/);
        const content = parts.map((part, pIdx) => {
          if (!part) return null;
          if (/^\s+$/.test(part)) return <Fragment key={pIdx}> </Fragment>;
          const idx = wordIndex++;
          return (
            <span className="w" key={pIdx}>
              <span className="wi" style={{ '--i': idx } as React.CSSProperties}>
                {part}
              </span>
            </span>
          );
        });
        return seg.italic ? <em key={sIdx}>{content}</em> : <Fragment key={sIdx}>{content}</Fragment>;
      })}
    </h2>
  );
}
