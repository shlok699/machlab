import { memo } from 'react';
import type { RouteId } from './navigation';

interface FooterProps {
  onNavigate: (route: RouteId) => void;
}

export const Footer = memo(function Footer({ onNavigate }: FooterProps) {
  const go = (route: RouteId) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack-sm">
            <h2 className="footer-heading">MACHLAB Laboratory</h2>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              Browser-based aerospace physics and Mach-speed visualization laboratory executing a
              standalone U.S. Standard Atmosphere 1976, WGS-84 geodesy, and calorically perfect
              ideal-gas calculation engine.
            </p>
          </div>
          <div>
            <h2 className="footer-heading">Instruments</h2>
            <ul className="footer-links">
              <li><a href="#calculator" onClick={go('calculator')}>Mach Calculator</a></li>
              <li><a href="#compare" onClick={go('compare')}>Comparison Studio</a></li>
              <li><a href="#flow" onClick={go('flow')}>Flow Lab</a></li>
              <li><a href="#lab" onClick={go('lab')}>3D Visualization Lab</a></li>
              <li><a href="#atmosphere" onClick={go('atmosphere')}>Atmospheric Explorer</a></li>
            </ul>
          </div>
          <div>
            <h2 className="footer-heading">Scientific Basis</h2>
            <ul className="footer-links">
              <li><a href="#reference" onClick={go('reference')}>Governing Equations</a></li>
              <li><a href="#reference" onClick={go('reference')}>NASA-TM-X-74335 (US76)</a></li>
              <li><a href="#reference" onClick={go('reference')}>Solver Integration Status</a></li>
              <li><a href="#reference" onClick={go('reference')}>Validation Benchmarks</a></li>
            </ul>
          </div>
          <div className="stack-sm">
            <h2 className="footer-heading">Honesty Notice</h2>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
              Advanced external solvers (NASA CEA, FUN3D, SU2, DSMC/SPARTA) are NOT executed inside
              this browser app. US76 is strictly bounded to −5 km to +86 km geometric altitude with
              no silent extrapolation.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>MACHLAB v1.0 · Primary refs: NOAA/NASA/USAF US76 · NIST CODATA / SP 811 · NGA WGS-84</span>
          <span>Offline WGS-84 coastline geometry via Natural Earth 110m</span>
        </div>
      </div>
    </footer>
  );
});
