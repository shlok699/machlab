/**
 * WebGL capability detection with zero side effects.
 */
export function detectWebGLSupport(): { supported: boolean; version: 0 | 1 | 2; reason?: string } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, version: 0, reason: 'Non-browser environment' };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (gl2) {
      gl2.getExtension('WEBGL_lose_context')?.loseContext();
      return { supported: true, version: 2 };
    }
    const gl1 =
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (gl1) {
      gl1.getExtension('WEBGL_lose_context')?.loseContext();
      return { supported: true, version: 1 };
    }
    return { supported: false, version: 0, reason: 'WebGL context unavailable on this device or browser.' };
  } catch (err) {
    return {
      supported: false,
      version: 0,
      reason: err instanceof Error ? err.message : 'WebGL initialization blocked.',
    };
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
