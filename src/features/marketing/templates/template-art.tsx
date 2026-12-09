const SPARK = 'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z';

export function TemplateArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 160" role="presentation" aria-hidden="true" focusable="false" className={className}>
      <ellipse cx="130" cy="90" rx="120" ry="62" className="fill-warning-soft" />
      <rect x="58" y="40" width="92" height="112" rx="10" className="fill-card stroke-border" strokeWidth="2" transform="rotate(-8 104 96)" />
      <rect x="112" y="28" width="92" height="118" rx="10" className="fill-card stroke-border" strokeWidth="2" />
      <rect x="122" y="38" width="72" height="34" rx="6" className="fill-warning" />
      <rect x="122" y="80" width="56" height="6" rx="3" className="fill-muted" />
      <rect x="122" y="92" width="72" height="5" rx="2.5" className="fill-muted" />
      <rect x="122" y="102" width="64" height="5" rx="2.5" className="fill-muted" />
      <rect x="122" y="120" width="40" height="12" rx="6" className="fill-primary" />
      <path d={SPARK} transform="translate(222 40)" className="fill-primary" />
      <path d={SPARK} transform="translate(44 52) scale(0.6)" className="fill-warning" />
      <circle cx="226" cy="118" r="4" className="fill-info" />
      <circle cx="38" cy="112" r="3" className="fill-success" />
    </svg>
  );
}
