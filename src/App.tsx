import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type { ComparisonEntryInput, DistanceUnit, VelocityUnit } from './physics';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import type { RouteId } from './components/navigation';

const LandingPage = lazy(() =>
  import('./sections/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const MachCalculatorPage = lazy(() =>
  import('./sections/MachCalculatorPage').then((m) => ({ default: m.MachCalculatorPage })),
);
const ComparisonStudioPage = lazy(() =>
  import('./sections/ComparisonStudioPage').then((m) => ({ default: m.ComparisonStudioPage })),
);
const FlowLabPage = lazy(() =>
  import('./sections/FlowLabPage').then((m) => ({ default: m.FlowLabPage })),
);
const Lab3DPage = lazy(() =>
  import('./sections/Lab3DPage').then((m) => ({ default: m.Lab3DPage })),
);
const AtmosphereExplorerPage = lazy(() =>
  import('./sections/AtmosphereExplorerPage').then((m) => ({ default: m.AtmosphereExplorerPage })),
);
const ReferenceLibraryPage = lazy(() =>
  import('./sections/ReferenceLibraryPage').then((m) => ({ default: m.ReferenceLibraryPage })),
);

const ROUTE_TITLES: Record<RouteId, string> = {
  overview: 'MACHLAB — Aerospace Physics & Mach-Speed Visualization Laboratory',
  calculator: 'Mach Calculator | MACHLAB',
  compare: 'Mach Comparison Studio | MACHLAB',
  flow: 'Compressible Flow Laboratory | MACHLAB',
  lab: '3D Scientific Laboratory | MACHLAB',
  atmosphere: 'US76 Atmospheric Explorer | MACHLAB',
  reference: 'Reference Library & Validation | MACHLAB',
};

const VALID_ROUTES = new Set<RouteId>([
  'overview',
  'calculator',
  'compare',
  'flow',
  'lab',
  'atmosphere',
  'reference',
]);

function readInitialRoute(): RouteId {
  if (typeof window === 'undefined') return 'overview';
  const hash = window.location.hash.replace('#', '') as RouteId;
  return VALID_ROUTES.has(hash) ? hash : 'overview';
}

const DEFAULT_ENTRIES: ComparisonEntryInput[] = [
  { id: 'def-sub', label: 'Airliner Cruise', mach: 0.85, colorToken: '#38bdf8', altitudeOverrideM: 11_000 },
  { id: 'def-sonic', label: 'Sound Barrier', mach: 1.0, colorToken: '#f59e0b', altitudeOverrideM: null },
  { id: 'def-sst', label: 'Supersonic Transport', mach: 2.02, colorToken: '#fb7185', altitudeOverrideM: 18_000 },
  { id: 'def-hyp', label: 'Hypersonic Threshold', mach: 5.0, colorToken: '#34d399', altitudeOverrideM: 30_000 },
];

function RouteLoadingFallback() {
  return (
    <div
      className="container page-section"
      role="status"
      aria-live="polite"
      style={{ color: 'var(--ink-secondary)', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}
    >
      Loading laboratory module…
    </div>
  );
}

export function App() {
  const [activeRoute, setActiveRoute] = useState<RouteId>(readInitialRoute);
  const [sharedMach, setSharedMach] = useState(2.0);
  const [sharedAltitudeM, setSharedAltitudeM] = useState(11_019.07);
  const [comparisonEntries, setComparisonEntries] = useState<ComparisonEntryInput[]>(DEFAULT_ENTRIES);
  const [velocityUnit, setVelocityUnit] = useState<VelocityUnit>('km/h');
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>('km');

  useEffect(() => {
    document.title = ROUTE_TITLES[activeRoute];
    const hashTarget = `#${activeRoute}`;
    if (window.location.hash !== hashTarget) {
      window.history.replaceState(null, '', hashTarget);
    }
  }, [activeRoute]);

  useEffect(() => {
    const onHash = () => {
      const raw = window.location.hash.replace('#', '');
      if (raw === 'main-content') return;
      setActiveRoute(readInitialRoute());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleNavigate = useCallback((route: RouteId) => {
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="app-shell">
      <Header activeRoute={activeRoute} onNavigate={handleNavigate} />

      <main id="main-content" className="main-content" tabIndex={-1}>
        <Suspense fallback={<RouteLoadingFallback />}>
          {activeRoute === 'overview' && (
            <LandingPage
              onNavigate={handleNavigate}
              sharedMach={sharedMach}
              onSharedMachChange={setSharedMach}
            />
          )}
          {activeRoute === 'calculator' && (
            <MachCalculatorPage
              sharedMach={sharedMach}
              onSharedMachChange={setSharedMach}
              sharedAltitudeM={sharedAltitudeM}
              onSharedAltitudeMChange={setSharedAltitudeM}
            />
          )}
          {activeRoute === 'compare' && (
            <ComparisonStudioPage
              entries={comparisonEntries}
              onEntriesChange={setComparisonEntries}
              sharedAltitudeM={sharedAltitudeM}
              onSharedAltitudeMChange={setSharedAltitudeM}
              velocityUnit={velocityUnit}
              onVelocityUnitChange={setVelocityUnit}
              distanceUnit={distanceUnit}
              onDistanceUnitChange={setDistanceUnit}
            />
          )}
          {activeRoute === 'flow' && (
            <FlowLabPage
              sharedMach={sharedMach}
              onSharedMachChange={setSharedMach}
              sharedAltitudeM={sharedAltitudeM}
            />
          )}
          {activeRoute === 'lab' && (
            <Lab3DPage
              sharedMach={sharedMach}
              onSharedMachChange={setSharedMach}
              sharedAltitudeM={sharedAltitudeM}
              onSharedAltitudeMChange={setSharedAltitudeM}
              comparisonEntries={comparisonEntries}
              velocityUnit={velocityUnit}
              distanceUnit={distanceUnit}
            />
          )}
          {activeRoute === 'atmosphere' && (
            <AtmosphereExplorerPage
              sharedAltitudeM={sharedAltitudeM}
              onSharedAltitudeMChange={setSharedAltitudeM}
            />
          )}
          {activeRoute === 'reference' && <ReferenceLibraryPage />}
        </Suspense>
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

export default App;
