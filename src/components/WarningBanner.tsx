import type { PhysicsWarning } from '../physics';
import { IconError, IconInfo, IconWarn } from './Icons';

interface WarningBannerProps {
  warning: PhysicsWarning;
}

export function WarningBanner({ warning }: WarningBannerProps) {
  const Icon =
    warning.severity === 'error'
      ? IconError
      : warning.severity === 'warning'
        ? IconWarn
        : IconInfo;
  const severityLabel =
    warning.severity === 'error'
      ? 'Error'
      : warning.severity === 'warning'
        ? 'Caution'
        : 'Note';

  return (
    <div
      className={`warning-banner warning-banner--${warning.severity}`}
      role={warning.severity === 'error' ? 'alert' : 'note'}
    >
      <span className="warning-glyph" style={{
        color:
          warning.severity === 'error'
            ? 'var(--accent-coral)'
            : warning.severity === 'warning'
              ? 'var(--accent-amber)'
              : 'var(--accent-cyan)',
      }}>
        <Icon />
      </span>
      <div className="stack-sm" style={{ gap: '0.2rem' }}>
        <div>
          <strong style={{ fontWeight: 600 }}>
            {severityLabel}: {warning.title}
          </strong>
        </div>
        <span style={{ color: 'var(--ink-secondary)' }}>{warning.message}</span>
        {warning.reference && (
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
            Ref: {warning.reference}
          </span>
        )}
      </div>
    </div>
  );
}

export function WarningList({ warnings }: { warnings: readonly PhysicsWarning[] }) {
  if (warnings.length === 0) return null;
  // Deduplicate by warning code to avoid repetitive banners
  const seen = new Set<string>();
  const unique = warnings.filter((w) => {
    const key = `${w.code}:${w.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return (
    <div className="stack-sm">
      {unique.map((w, idx) => (
        <WarningBanner key={`${w.code}-${idx}`} warning={w} />
      ))}
    </div>
  );
}
