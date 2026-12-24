import { useEffect, useRef } from 'react';
import { machAngleRad } from '../physics';
import { prefersReducedMotion } from '../three/webglSupport';

interface Fallback2DMachProps {
  mach: number;
  paused?: boolean;
  reason?: string;
}

/**
 * Mathematically accurate Canvas 2D fallback for environments without WebGL.
 * Draws exact circular acoustic wavelets at x = -M*r and tangent Mach lines μ = arcsin(1/M).
 */
export function Fallback2DMach({ mach, paused, reason }: Fallback2DMachProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPaused = paused ?? prefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf: number | null = null;
    let simTime = 0;
    let last = performance.now();

    const renderFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#05080f';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.72;
      const cy = h * 0.5;
      const scale = Math.min(w, h) * 0.44;
      const accent = mach < 0.85 ? '#38bdf8' : mach < 1.15 ? '#f59e0b' : '#fb7185';

      // Centerline
      ctx.strokeStyle = 'rgba(148, 179, 219, 0.2)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();

      // Exact acoustic wavelets
      const count = 14;
      for (let i = 0; i < count; i += 1) {
        const phase = ((((i / count) + simTime * 0.2) % 1) + 1) % 1;
        const r = phase * scale;
        if (r <= 0) continue;
        const wx = cx - mach * r;
        ctx.strokeStyle = accent;
        ctx.globalAlpha = Math.pow(1 - phase, 1.3) * 0.65;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(wx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Exact Mach angle tangent rays
      const mu = machAngleRad(mach);
      if (mu !== null && mach > 1.02) {
        const dx = cx;
        const dy = Math.tan(mu) * dx;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(0, cy - dy);
        ctx.moveTo(cx, cy);
        ctx.lineTo(0, cy + dy);
        ctx.stroke();
      }

      // Source marker
      ctx.fillStyle = '#eef3f9';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    };

    renderFrame();

    const resizeObserver = new ResizeObserver(() => {
      if (isPaused) renderFrame();
    });
    resizeObserver.observe(canvas);

    if (!isPaused) {
      const tick = (now: number) => {
        const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
        last = now;
        simTime += dt;
        renderFrame();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      resizeObserver.disconnect();
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [mach, isPaused]);

  return (
    <div style={{ position: 'relative', inlineSize: '100%', blockSize: '100%' }}>
      <canvas ref={canvasRef} style={{ inlineSize: '100%', blockSize: '100%' }} />
      {reason && (
        <div
          style={{
            position: 'absolute',
            insetBlockEnd: '2.2rem',
            insetInlineStart: '0.85rem',
            padding: '0.35rem 0.6rem',
            background: 'rgba(13,20,36,0.9)',
            border: '1px solid var(--border-mid)',
            borderRadius: '4px',
            fontSize: '0.72rem',
            color: 'var(--ink-secondary)',
          }}
        >
          2D mathematical fallback active ({reason})
        </div>
      )}
    </div>
  );
}

export function Fallback2DNotice({ title, description }: { title: string; description: string }) {
  return (
    <div
      style={{
        display: 'grid',
        placeContent: 'center',
        inlineSize: '100%',
        blockSize: '100%',
        padding: '2rem',
        textAlign: 'center',
        gap: '0.5rem',
        color: 'var(--ink-secondary)',
      }}
    >
      <strong style={{ color: 'var(--ink-primary)' }}>{title}</strong>
      <span style={{ fontSize: 'var(--text-sm)', maxInlineSize: '42ch' }}>{description}</span>
    </div>
  );
}
