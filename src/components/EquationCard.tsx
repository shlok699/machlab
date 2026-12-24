import { memo } from 'react';
import type { EquationRecord } from '../physics';

interface EquationCardProps {
  equation: EquationRecord;
  compact?: boolean;
}

export const EquationCard = memo(function EquationCard({ equation, compact = false }: EquationCardProps) {
  return (
    <article className="equation-card">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ fontSize: '1.02rem' }}>{equation.symbolTitle}</h3>
        <div className="row-wrap" style={{ gap: '0.35rem' }}>
          {equation.references.map((ref) => (
            <span key={ref} className="status-tag status-tag--slate">
              {ref}
            </span>
          ))}
        </div>
      </div>

      <div className="equation-formula" aria-label={`Formula for ${equation.symbolTitle}`}>
        {equation.formula}
      </div>

      {!compact && (
        <>
          <div className="table-wrap">
            <table className="sci-table">
              <caption className="visually-hidden">Variables for {equation.symbolTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">Definition</th>
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                {equation.variables.map((v) => (
                  <tr key={v.symbol}>
                    <td className="mono" style={{ color: 'var(--accent-cyan)', whiteSpace: 'nowrap' }}>
                      {v.symbol}
                    </td>
                    <td>{v.definition}</td>
                    <td className="mono" style={{ color: 'var(--ink-secondary)' }}>{v.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="split-layout split-layout--equal" style={{ gap: '0.9rem' }}>
            <div>
              <h4 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBlockEnd: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                Assumptions
              </h4>
              <ul style={{ margin: 0, paddingInlineStart: '1.15rem', fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
                {equation.assumptions.map((a) => (
                  <li key={a} style={{ marginBlockEnd: '0.25rem' }}>{a}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBlockEnd: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                Validity &amp; Limitations
              </h4>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', marginBlockEnd: '0.35rem' }}>
                {equation.validity}
              </p>
              <ul style={{ margin: 0, paddingInlineStart: '1.15rem', fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                {equation.limitations.map((l) => (
                  <li key={l} style={{ marginBlockEnd: '0.2rem' }}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </article>
  );
});
