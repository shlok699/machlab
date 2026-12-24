# MACHLAB — Aerospace Physics & Mach-Speed Visualization Laboratory

Interactive 3D scientific web laboratory built with **Vite + React 19 + TypeScript + Three.js + Vanilla CSS**. Every calculation executes inside a standalone, zero-DOM physics engine (`src/physics/`) validated against published NASA-TM-X-74335 (U.S. Standard Atmosphere 1976), NIST SP 811, NACA TR 1135, and NGA.STND.0036 (WGS 84) references.

## Quick Start

```bash
npm install
npm run dev      # Local development server
npm test         # Independent Vitest validation suite (31 tests)
npm run lint     # ESLint checks
npm run build    # Type-check + production bundle into dist/
npm run preview  # Serve production build locally
```

## Architecture

- `src/physics/` — Standalone calculation engine (zero DOM, React, or Three.js imports)
  - `constants.ts` — US76 Table 2/3/4/8 data, CODATA 2019 SI, WGS-84, NIST gas presets, exact conversions
  - `validation.ts` — Strict physical/finite guards and structured warnings
  - `units.ts` — Exact NIST SP 811 velocity, distance, time, altitude, pressure, and temperature conversions
  - `earth.ts` — WGS-84 equatorial, exact AGM elliptic meridional, IUGG mean sphere, authalic sphere, great-circle helpers
  - `atmosphere.ts` — Full US76 homosphere (−5 km to +86 km geometric), geometric ↔ geopotential altitude, Sutherland viscosity, blocked extrapolation
  - `acoustics.ts` — Speed of sound, Mach relations, Mach cone angle `μ = arcsin(1/M)`, isentropic stagnation, Rankine-Hugoniot normal shocks, illustrative diatomic `γ(T)`
  - `kinematics.ts` — `t = d/V`, `d = V·t`, Earth circumnavigation, multi-Mach comparison solver
  - `references.ts` — Citations, equation catalog, published test checkpoints, honest 4-tier solver status matrix
- `src/three/` — Three.js 3D scenes with `OrbitControls`, DPR capping, disposal, and WebGL detection
  - `machWaveScene.ts` — Lab A: exact acoustic wavelet envelopes (`x = −M·r`) & supersonic Mach cone
  - `atmosphereScene.ts` — Lab B: WGS-84 Earth with US76 atmospheric shells & true vs 28× exaggerated scale toggle
  - `earthTravelScene.ts` — Lab C: WGS-84 globe with equatorial/meridional rings & great-circle trajectories
  - `earthTextures.ts` — Offline Natural Earth 110m equirectangular canvas texture generator (exact lon/lat UV mapping)
- `src/components/` — Accessible reusable UI (`Header`, `Footer`, `WarningBanner`, `EquationCard`, `ScientificChart`, `Fallback2D`, `SpeedComparisonViz`)
- `src/sections/` — Full routed sections (`LandingPage`, `MachCalculatorPage`, `ComparisonStudioPage`, `AtmosphereExplorerPage`, `Lab3DPage`, `ReferenceLibraryPage`)
- `tests/` — Independent Vitest suite verifying reference tables, conversions, boundaries, and edge cases
- `docs/SCIENTIFIC_METHODOLOGY.md` — Detailed methodology, assumptions, and solver status ledger

## Deployment

`npm run build` outputs a self-contained static bundle in `dist/` with zero external runtime API dependencies or external image URLs (all Earth coastline data is bundled via `world-atlas`). Deploy `dist/` to any static host (Firebase Hosting, Cloud Run + nginx, Netlify, Cloudflare Pages, Vercel, or GitHub Pages).
