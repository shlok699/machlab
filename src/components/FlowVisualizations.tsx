/**
 * Accessible 2D analytical visualizations for Compressible Flow Laboratory:
 *  - ObliqueShockContourCanvas (P/P₁ or T/T₁ exact piecewise field + shock/wedge geometry)
 *  - ThetaBetaCurveChart (θ–β–M analytical diagram with weak/strong branches)
 *  - ExpansionFanContourCanvas (exact local characteristic Prandtl–Meyer fan P/P₁ or T/T₁ field)
 *  - NozzleCutawaySvg (schematic parabolic de Laval cutaway with exact numerical shock plane)
 *  - NozzleProfileChart (axial M(x), P(x)/P₀, and T(x)/T₀ profiles split across shock discontinuity)
 *
 * All thermodynamic and shock values come strictly from ../physics.
 */

import { useEffect, useRef } from 'react';
import {
  samplePrandtlMeyerFanCharacteristics,
  type NozzleFlowResult,
  type ObliqueShockResult,
  type PrandtlMeyerResult,
} from '../physics';

type FieldMetric = 'pressure' | 'temperature';

/**
 * Scientific perceptual dark-navy → cyan → amber → coral ramp (no rainbow/purple).
 */
function scalarToRgb(tRaw: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, tRaw));
  if (t < 0.33) {
    const f = t / 0.33;
    return [
      Math.round(12 + f * 44),
      Math.round(32 + f * 157),
      Math.round(68 + f * 180),
    ];
  }
  if (t < 0.67) {
    const f = (t - 0.33) / 0.34;
    return [
      Math.round(56 + f * 189),
      Math.round(189 - f * 31),
      Math.round(248 - f * 237),
    ];
  }
  const f = (t - 0.67) / 0.33;
  return [
    Math.round(245 + f * 6),
    Math.round(158 - f * 45),
    Math.round(11 + f * 122),
  ];
}

function rgbStr(rgb: [number, number, number]): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function ObliqueShockContourCanvas({
  result,
  metric,
}: {
  result: ObliqueShockResult;
  metric: FieldMetric;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 640;
    const h = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const xApex = 180;
    const yBase = 278;
    const thetaRad = (result.deflectionDeg * Math.PI) / 180;
    const valPost =
      metric === 'pressure' ? (result.pressureRatioP2P1 ?? 1) : (result.temperatureRatioT2T1 ?? 1);
    const valMax = metric === 'pressure' ? Math.max(4, valPost * 1.15) : Math.max(1.8, valPost * 1.15);
    const normPre = 0.08;
    const normPost = Math.min(1, (valPost - 1) / Math.max(0.1, valMax - 1));

    // Region 1 (upstream uniform)
    ctx.fillStyle = rgbStr(scalarToRgb(normPre));
    ctx.fillRect(0, 0, w, h);

    if (result.attached && result.shockAngleDeg !== null) {
      const betaRad = (result.shockAngleDeg * Math.PI) / 180;
      const dxMax = w - xApex;
      const yShockEnd = yBase - Math.tan(betaRad) * dxMax;
      const yWedgeEnd = yBase - Math.tan(thetaRad) * dxMax;

      // Region 2 (uniform post-shock wedge layer)
      ctx.fillStyle = rgbStr(scalarToRgb(normPost));
      ctx.beginPath();
      ctx.moveTo(xApex, yBase);
      ctx.lineTo(w, yShockEnd);
      ctx.lineTo(w, yWedgeEnd);
      ctx.closePath();
      ctx.fill();

      // Shock wave line
      ctx.strokeStyle = '#eef3f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xApex, yBase);
      ctx.lineTo(w, yShockEnd);
      ctx.stroke();

      // Labels
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#eef3f9';
      ctx.fillText(`Region 1 · M₁=${result.upstreamMach.toFixed(2)}`, 18, 34);
      ctx.fillText(`${metric === 'pressure' ? 'P/P₁' : 'T/T₁'} = 1.00`, 18, 52);

      const labelX = Math.min(w - 190, xApex + 195);
      const labelY = Math.max(60, Math.min(yBase - 35, yBase - Math.tan((betaRad + thetaRad) * 0.5) * (labelX - xApex)));
      ctx.fillStyle = '#05080f';
      ctx.fillRect(labelX - 8, labelY - 16, 178, 42);
      ctx.fillStyle = '#eef3f9';
      ctx.fillText(`Region 2 · M₂=${result.downstreamMach?.toFixed(2) ?? '—'}`, labelX, labelY);
      ctx.fillText(
        `${metric === 'pressure' ? 'P₂/P₁' : 'T₂/T₁'} = ${valPost.toFixed(3)}`,
        labelX,
        labelY + 18,
      );
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`β = ${result.shockAngleDeg.toFixed(2)}°`, xApex + 48, Math.max(24, yBase - Math.tan(betaRad) * 95 - 12));
    } else {
      // Schematic detached curved bow shock (explicitly labelled schematic)
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(xApex - 44, yBase);
      ctx.quadraticCurveTo(xApex - 32, yBase - 140, xApex + 140, 22);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(5, 8, 15, 0.85)';
      ctx.fillRect(22, 22, 410, 56);
      ctx.fillStyle = '#fcd34d';
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.fillText(`DETACHED BOW SHOCK (θ ${result.deflectionDeg.toFixed(1)}° > θ_max ${result.thetaMaxDeg.toFixed(1)}°)`, 34, 45);
      ctx.fillStyle = '#b4c2d6';
      ctx.font = '400 11px "IBM Plex Mono", monospace';
      ctx.fillText('Schematic stand-off curve only — CFD required for curved field.', 34, 64);
    }

    // Solid wedge body
    const yWedgeEnd = yBase - Math.tan(thetaRad) * (w - xApex);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xApex, yBase);
    ctx.lineTo(w, yWedgeEnd);
    ctx.lineTo(w, h);
    ctx.lineTo(xApex, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal freestream reference & flow arrows
    ctx.strokeStyle = 'rgba(238,243,249,0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    ctx.lineTo(xApex, yBase);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(238,243,249,0.75)';
    ctx.lineWidth = 1.6;
    for (const ay of [125, 195, 250]) {
      ctx.beginPath();
      ctx.moveTo(28, ay);
      ctx.lineTo(118, ay);
      ctx.lineTo(109, ay - 5);
      ctx.moveTo(118, ay);
      ctx.lineTo(109, ay + 5);
      ctx.stroke();
    }

    // Color scale bar
    const barX = 18;
    const barY = h - 30;
    const barW = 140;
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, rgbStr(scalarToRgb(0)));
    grad.addColorStop(0.33, rgbStr(scalarToRgb(0.33)));
    grad.addColorStop(0.67, rgbStr(scalarToRgb(0.67)));
    grad.addColorStop(1, rgbStr(scalarToRgb(1)));
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barY, barW, 10);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(barX, barY, barW, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.fillText('1.0', barX, barY - 4);
    ctx.fillText(`${valMax.toFixed(1)}×`, barX + barW - 28, barY - 4);
  }, [result, metric]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={
        result.attached
          ? `2D oblique shock ${metric} contour showing upstream Mach ${result.upstreamMach.toFixed(2)}, deflection ${result.deflectionDeg.toFixed(1)} degrees, wave angle ${result.shockAngleDeg?.toFixed(2)} degrees`
          : `Schematic detached bow shock diagram at deflection ${result.deflectionDeg.toFixed(1)} degrees exceeding maximum attached angle ${result.thetaMaxDeg.toFixed(1)} degrees`
      }
      style={{ inlineSize: '100%', blockSize: 'auto', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
    />
  );
}

export function ThetaBetaCurveChart({
  curve,
  result,
}: {
  curve: readonly { betaDeg: number; thetaDeg: number }[];
  result: ObliqueShockResult;
}) {
  const W = 440;
  const H = 260;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const padB = 42;
  const maxTheta = Math.max(45, Math.ceil((result.thetaMaxDeg + 6) / 5) * 5);
  const sx = (th: number) => padL + (th / maxTheta) * (W - padL - padR);
  const sy = (b: number) => padT + (H - padT - padB) * (1 - b / 90);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Oblique shock theta-beta-Mach curve for Mach ${result.upstreamMach.toFixed(2)} showing maximum turning angle ${result.thetaMaxDeg.toFixed(2)} degrees`}
      style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.65)', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
    >
      <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#475e7d" />
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#475e7d" />

      {[0, 30, 60, 90].map((b) => (
        <g key={b}>
          <line x1={padL} y1={sy(b)} x2={W - padR} y2={sy(b)} stroke="rgba(148,179,219,0.12)" />
          <text x={padL - 8} y={sy(b) + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{b}°</text>
        </g>
      ))}
      {[0, Math.round(maxTheta / 3), Math.round((2 * maxTheta) / 3), maxTheta].map((th) => (
        <text key={th} x={sx(th)} y={H - padB + 16} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{th}°</text>
      ))}
      <text x={(padL + W - padR) / 2} y={H - 8} textAnchor="middle" fill="#b4c2d6" fontSize="11" fontFamily="IBM Plex Mono, monospace">Deflection Angle θ (deg)</text>
      <text x={14} y={(padT + H - padB) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(padT + H - padB) / 2})`} fill="#b4c2d6" fontSize="11" fontFamily="IBM Plex Mono, monospace">Wave Angle β (deg)</text>

      {curve.length > 0 && (
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.3"
          points={curve.map((p) => `${sx(p.thetaDeg).toFixed(1)},${sy(p.betaDeg).toFixed(1)}`).join(' ')}
        />
      )}

      {/* θ_max marker */}
      <circle cx={sx(result.thetaMaxDeg)} cy={sy(result.betaAtThetaMaxDeg)} r="4" fill="#f59e0b" />
      <text x={sx(result.thetaMaxDeg) + 6} y={sy(result.betaAtThetaMaxDeg) + 4} fill="#fcd34d" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        θ_max {result.thetaMaxDeg.toFixed(1)}°
      </text>

      {/* Current operating point */}
      {result.attached && result.shockAngleDeg !== null && (
        <circle cx={sx(result.deflectionDeg)} cy={sy(result.shockAngleDeg)} r="5.5" fill="#fb7185" stroke="#eef3f9" strokeWidth="1.5" />
      )}
    </svg>
  );
}

export function ExpansionFanContourCanvas({
  result,
  metric,
}: {
  result: PrandtlMeyerResult;
  metric: FieldMetric;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 640;
    const h = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = 220;
    const cy = 175;
    const radMax = 560;
    const turnRad = (result.turnDeg * Math.PI) / 180;

    // Region 1 (upstream uniform)
    ctx.fillStyle = rgbStr(scalarToRgb(0.92));
    ctx.fillRect(0, 0, w, h);

    if (result.valid && result.downstreamMach !== null && result.rearwardMachAngleRelFreestreamDeg !== null) {
      let samples: ReturnType<typeof samplePrandtlMeyerFanCharacteristics>;
      try {
        samples = samplePrandtlMeyerFanCharacteristics(
          result.upstreamMach,
          result.turnDeg,
          result.gamma,
          48,
        );
      } catch {
        samples = [];
      }

      const rearRelRad = (result.rearwardMachAngleRelFreestreamDeg * Math.PI) / 180;
      const valPost =
        metric === 'pressure' ? (result.pressureRatioP2P1 ?? 1) : (result.temperatureRatioT2T1 ?? 1);

      if (samples.length > 1) {
        // Exact centered Prandtl–Meyer fan wedges: ν(f)=ν₁+fθ, M(f)=ν⁻¹(ν(f)), α(f)=μ(f)−fθ
        for (let i = 0; i < samples.length - 1; i += 1) {
          const s0 = samples[i];
          const s1 = samples[i + 1];
          const ang0 = (s0.characteristicAngleDeg * Math.PI) / 180;
          const ang1 = (s1.characteristicAngleDeg * Math.PI) / 180;
          const ratioMid =
            metric === 'pressure'
              ? 0.5 * (s0.pressureOverP1 + s1.pressureOverP1)
              : 0.5 * (s0.temperatureOverT1 + s1.temperatureOverT1);
          const norm = Math.max(0, Math.min(1, (ratioMid - valPost) / Math.max(0.05, 1.0 - valPost)));
          ctx.fillStyle = rgbStr(scalarToRgb(norm * 0.92));
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang0) * radMax, cy - Math.sin(ang0) * radMax);
          ctx.lineTo(cx + Math.cos(ang1) * radMax, cy - Math.sin(ang1) * radMax);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Downstream uniform region between trailing wave (-rearRelRad in canvas) and wall (+turnRad)
      ctx.fillStyle = rgbStr(scalarToRgb(0));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radMax, -rearRelRad, turnRad, false);
      ctx.closePath();
      ctx.fill();

      // Exact characteristic Mach wave rays (every 8th sample across f = 0..1)
      if (samples.length > 1) {
        ctx.strokeStyle = 'rgba(238,243,249,0.58)';
        ctx.lineWidth = 1.1;
        for (let i = 0; i < samples.length; i += 8) {
          const ang = (samples[i].characteristicAngleDeg * Math.PI) / 180;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * radMax, cy - Math.sin(ang) * radMax);
          ctx.stroke();
        }
      }

      // Labels
      ctx.fillStyle = 'rgba(5,8,15,0.78)';
      ctx.fillRect(14, 16, 178, 44);
      ctx.fillStyle = '#eef3f9';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(`M₁ = ${result.upstreamMach.toFixed(2)}`, 24, 34);
      ctx.fillText(`${metric === 'pressure' ? 'P₁/P₁' : 'T₁/T₁'} = 1.000`, 24, 52);

      ctx.fillStyle = 'rgba(5,8,15,0.78)';
      ctx.fillRect(w - 196, 16, 182, 44);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`M₂ = ${result.downstreamMach.toFixed(2)}`, w - 186, 34);
      ctx.fillText(`${metric === 'pressure' ? 'P₂/P₁' : 'T₂/T₁'} = ${valPost.toFixed(3)}`, w - 186, 52);
    } else {
      ctx.fillStyle = 'rgba(5,8,15,0.85)';
      ctx.fillRect(24, 24, 500, 54);
      ctx.fillStyle = '#fcd34d';
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.fillText(
        result.nu2Deg >= result.nuMaxDeg
          ? `VACUUM LIMIT EXCEEDED (ν₂ = ${result.nu2Deg.toFixed(1)}° ≥ ν_max ${result.nuMaxDeg.toFixed(1)}°)`
          : `BRACKET CEILING EXCEEDED (ν₂ = ${result.nu2Deg.toFixed(3)}°, M > 10,000)`,
        34,
        47,
      );
      ctx.fillStyle = '#b4c2d6';
      ctx.font = '400 11px "IBM Plex Mono", monospace';
      ctx.fillText(
        result.nu2Deg >= result.nuMaxDeg
          ? 'Continuum ideal-gas expansion terminates at zero density/pressure.'
          : 'Target Mach exceeds numerical root-search bracket ceiling.',
        34,
        66,
      );
    }

    // Solid convex corner body
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + Math.cos(turnRad) * radMax, cy + Math.sin(turnRad) * radMax);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Color scale bar
    const barX = 18;
    const barY = h - 30;
    const barW = 140;
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, rgbStr(scalarToRgb(0)));
    grad.addColorStop(0.5, rgbStr(scalarToRgb(0.5)));
    grad.addColorStop(1, rgbStr(scalarToRgb(0.92)));
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barY, barW, 10);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(barX, barY, barW, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    const minVal =
      metric === 'pressure' ? (result.pressureRatioP2P1 ?? 0) : (result.temperatureRatioT2T1 ?? 0);
    ctx.fillText(`${minVal.toFixed(2)}`, barX, barY - 4);
    ctx.fillText('1.00', barX + barW - 26, barY - 4);
  }, [result, metric]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Centered Prandtl-Meyer expansion fan ${metric} contour with exact local characteristic angles from Mach ${result.upstreamMach.toFixed(2)} around a ${result.turnDeg.toFixed(1)} degree corner`}
      style={{ inlineSize: '100%', blockSize: 'auto', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
    />
  );
}

export function NozzleCutawaySvg({
  result,
  colorBy,
}: {
  result: NozzleFlowResult;
  colorBy: 'mach' | 'pressure' | 'temperature';
}) {
  const W = 640;
  const H = 260;
  const padX = 36;
  const cy = H / 2;
  const maxArea = Math.max(...result.stations.map((s) => s.areaRatio));
  const sx = (xNorm: number) => padX + ((xNorm + 1) / 2) * (W - 2 * padX);
  const halfH = (areaRatio: number) => 22 + Math.sqrt(areaRatio / maxArea) * 74;
  const maxMach = Math.max(1.2, ...result.stations.map((s) => s.mach));

  const fillFor = (s: NozzleFlowResult['stations'][number]) => {
    const val =
      colorBy === 'mach'
        ? s.mach / maxMach
        : colorBy === 'pressure'
          ? s.pressureOverP0
          : s.temperatureOverT0;
    return rgbStr(scalarToRgb(val));
  };

  const hasShock =
    result.shockXNorm !== null &&
    result.shockAreaRatio !== null &&
    result.shockUpstreamMach !== null &&
    result.shockDownstreamMach !== null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Schematic parabolic converging-diverging nozzle cutaway showing ${result.regimeLabel}, exit Mach ${result.exitMach.toFixed(2)}${hasShock ? `, normal shock at area ratio ${result.shockAreaRatio!.toFixed(3)}` : ''}`}
      style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.72)', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
    >
      {/* Station strips (skip zero-width jump between paired upstream/downstream shock stations) */}
      {result.stations.slice(0, -1).map((s, idx) => {
        const next = result.stations[idx + 1];
        if (s.shockSide === 'upstream' && next.shockSide === 'downstream') {
          return null;
        }
        const x0 = sx(s.xNorm);
        const x1 = sx(next.xNorm);
        const h0 = halfH(s.areaRatio);
        const h1 = halfH(next.areaRatio);
        return (
          <polygon
            key={`${s.xNorm}-${s.shockSide ?? 'cont'}`}
            points={`${x0.toFixed(1)},${(cy - h0).toFixed(1)} ${x1.toFixed(1)},${(cy - h1).toFixed(1)} ${x1.toFixed(1)},${(cy + h1).toFixed(1)} ${x0.toFixed(1)},${(cy + h0).toFixed(1)}`}
            fill={fillFor(s)}
            stroke={fillFor(s)}
            strokeWidth="0.6"
          />
        );
      })}

      {/* Upper & lower walls (schematic parabolic contour) */}
      <polyline
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="3"
        points={result.stations.map((s) => `${sx(s.xNorm).toFixed(1)},${(cy - halfH(s.areaRatio)).toFixed(1)}`).join(' ')}
      />
      <polyline
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="3"
        points={result.stations.map((s) => `${sx(s.xNorm).toFixed(1)},${(cy + halfH(s.areaRatio)).toFixed(1)}`).join(' ')}
      />

      {/* Throat marker */}
      <line x1={sx(0)} y1={cy - halfH(1) - 10} x2={sx(0)} y2={cy + halfH(1) + 10} stroke="rgba(238,243,249,0.8)" strokeDasharray="4 4" strokeWidth="1.5" />
      <text x={sx(0)} y={22} textAnchor="middle" fill="#eef3f9" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">
        Throat A* {result.choked ? '(M = 1.00)' : '(subsonic)'}
      </text>

      {/* Normal shock plane at exact numerical shockXNorm / shockAreaRatio */}
      {hasShock && (
        <g>
          <line
            x1={sx(result.shockXNorm!)}
            y1={cy - halfH(result.shockAreaRatio!)}
            x2={sx(result.shockXNorm!)}
            y2={cy + halfH(result.shockAreaRatio!)}
            stroke="#eef3f9"
            strokeWidth="3.5"
          />
          <text
            x={W - padX}
            y={H - 12}
            textAnchor="end"
            fill="#fda4af"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            Shock A_s/A*={result.shockAreaRatio!.toFixed(3)} · x/L={result.shockXNorm!.toFixed(2)} (M₁={result.shockUpstreamMach!.toFixed(2)}→{result.shockDownstreamMach!.toFixed(2)})
          </text>
        </g>
      )}

      {/* Exit status label */}
      <text x={W - padX} y={22} textAnchor="end" fill="#7dd3fc" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">
        Exit M_e = {result.exitMach.toFixed(2)}
      </text>
      <text x={padX} y={H - 12} fill="#94a3b8" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        Schematic parabolic contour
      </text>
    </svg>
  );
}

export function NozzleProfileChart({ result }: { result: NozzleFlowResult }) {
  const W = 640;
  const H = 220;
  const padL = 48;
  const padR = 48;
  const padT = 22;
  const padB = 34;
  const maxM = Math.max(2.0, Math.ceil(Math.max(...result.stations.map((s) => s.mach)) * 2) / 2);
  const sx = (xNorm: number) => padL + ((xNorm + 1) / 2) * (W - padL - padR);
  const syM = (m: number) => padT + (H - padT - padB) * (1 - m / maxM);
  const syR = (r: number) => padT + (H - padT - padB) * (1 - r);

  // Split curves cleanly across the normal shock pair to avoid smoothing across the jump
  const preEndIdx = result.stations.findIndex((s) => s.shockSide === 'upstream');
  const postStartIdx = result.stations.findIndex((s) => s.shockSide === 'downstream');
  const hasSplit =
    preEndIdx >= 0 &&
    postStartIdx === preEndIdx + 1 &&
    result.shockXNorm !== null &&
    result.shockUpstreamMach !== null &&
    result.shockDownstreamMach !== null &&
    result.shockPrePressureOverP0 !== null &&
    result.shockPostPressureOverP0 !== null &&
    result.shockPreTempOverT0 !== null &&
    result.shockPostTempOverT0 !== null;

  const preStations = hasSplit ? result.stations.slice(0, preEndIdx + 1) : result.stations;
  const postStations = hasSplit ? result.stations.slice(postStartIdx) : [];

  const polyPoints = (
    pts: readonly NozzleFlowResult['stations'][number][],
    yFn: (s: NozzleFlowResult['stations'][number]) => number,
  ) => pts.map((s) => `${sx(s.xNorm).toFixed(1)},${yFn(s).toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Axial profiles of Mach number, static pressure ratio, and temperature ratio across the converging-diverging nozzle${hasSplit ? ` with unsmoothed normal shock discontinuity at A_s/A* ${result.shockAreaRatio?.toFixed(3)}` : ''}`}
      style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.68)', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
    >
      <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#475e7d" />
      <line x1={W - padR} y1={padT} x2={W - padR} y2={H - padB} stroke="#475e7d" />
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#475e7d" />
      <line x1={sx(0)} y1={padT} x2={sx(0)} y2={H - padB} stroke="rgba(148,179,219,0.22)" strokeDasharray="4 4" />

      {/* Pre-shock or continuous curves */}
      <polyline fill="none" stroke="#38bdf8" strokeWidth="2.3" points={polyPoints(preStations, (s) => syM(s.mach))} />
      <polyline fill="none" stroke="#34d399" strokeWidth="2.1" points={polyPoints(preStations, (s) => syR(s.pressureOverP0))} />
      <polyline fill="none" stroke="#f59e0b" strokeWidth="2.0" strokeDasharray="6 3" points={polyPoints(preStations, (s) => syR(s.temperatureOverT0))} />

      {/* Post-shock curves + vertical dashed discontinuity connectors */}
      {hasSplit && (
        <g>
          <line x1={sx(result.shockXNorm!)} y1={padT} x2={sx(result.shockXNorm!)} y2={H - padB} stroke="rgba(251,113,133,0.4)" strokeDasharray="3 3" strokeWidth="1.2" />
          <line x1={sx(result.shockXNorm!)} y1={syM(result.shockUpstreamMach!)} x2={sx(result.shockXNorm!)} y2={syM(result.shockDownstreamMach!)} stroke="#38bdf8" strokeDasharray="2 3" strokeWidth="1.5" />
          <line x1={sx(result.shockXNorm!)} y1={syR(result.shockPrePressureOverP0!)} x2={sx(result.shockXNorm!)} y2={syR(result.shockPostPressureOverP0!)} stroke="#34d399" strokeDasharray="2 3" strokeWidth="1.5" />
          <line x1={sx(result.shockXNorm!)} y1={syR(result.shockPreTempOverT0!)} x2={sx(result.shockXNorm!)} y2={syR(result.shockPostTempOverT0!)} stroke="#f59e0b" strokeDasharray="2 3" strokeWidth="1.5" />
          <polyline fill="none" stroke="#38bdf8" strokeWidth="2.3" points={polyPoints(postStations, (s) => syM(s.mach))} />
          <polyline fill="none" stroke="#34d399" strokeWidth="2.1" points={polyPoints(postStations, (s) => syR(s.pressureOverP0))} />
          <polyline fill="none" stroke="#f59e0b" strokeWidth="2.0" strokeDasharray="6 3" points={polyPoints(postStations, (s) => syR(s.temperatureOverT0))} />
          <text x={Math.min(W - padR - 4, sx(result.shockXNorm!) - 4)} y={padT + 12} textAnchor="end" fill="#fda4af" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
            Shock A_s/A*={result.shockAreaRatio?.toFixed(3)}
          </text>
        </g>
      )}

      {/* Legend */}
      <text x={padL + 8} y={padT + 12} fill="#7dd3fc" fontSize="10" fontFamily="IBM Plex Mono, monospace">─ M(x)</text>
      <text x={padL + 72} y={padT + 12} fill="#6ee7b7" fontSize="10" fontFamily="IBM Plex Mono, monospace">─ P/P₀</text>
      <text x={padL + 132} y={padT + 12} fill="#fcd34d" fontSize="10" fontFamily="IBM Plex Mono, monospace">┄ T/T₀</text>

      {[0, maxM / 2, maxM].map((m) => (
        <text key={m} x={padL - 8} y={syM(m) + 4} textAnchor="end" fill="#7dd3fc" fontSize="10" fontFamily="IBM Plex Mono, monospace">{m.toFixed(1)}</text>
      ))}
      {[0, 0.5, 1].map((r) => (
        <text key={r} x={W - padR + 8} y={syR(r) + 4} textAnchor="start" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{r.toFixed(1)}</text>
      ))}
      <text x={sx(0)} y={H - 10} textAnchor="middle" fill="#b4c2d6" fontSize="10" fontFamily="IBM Plex Mono, monospace">Throat (x/L = 0 · schematic)</text>
      <text x={padL} y={H - 10} fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">Inlet</text>
      <text x={W - padR} y={H - 10} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">Exit</text>
    </svg>
  );
}
