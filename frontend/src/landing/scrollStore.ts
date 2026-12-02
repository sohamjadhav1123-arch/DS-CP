export interface ScrollStoreState {
  /** Normalized section progress (0..1) */
  sections: {
    hero: number;
    features: number;
    walkthrough: number;
    night: number;
  };
  /** Scrubbed progress across the Features section (0..1) */
  featureFocus: number;
  /** True while the Features section is active in viewport */
  featuresActive: boolean;
  /** True when user triggers Simulate Critical or queue feature is active */
  queueCritical: boolean;
  /** Scrubbed progress across the 6-step Walkthrough (0..1) */
  walkthroughProgress: number;
  /** True while Walkthrough section is active */
  walkthroughActive: boolean;
  /** Current walkthrough step index (0..5) */
  walkthroughStep: number;
  /** 0 = daylight alabaster, 1 = dark obsidian night */
  night: number;
  /** Instantaneous Lenis scroll velocity */
  velocity: number;
}

export const scrollStore: ScrollStoreState = {
  sections: {
    hero: 0,
    features: 0,
    walkthrough: 0,
    night: 0,
  },
  featureFocus: 0,
  featuresActive: false,
  queueCritical: false,
  walkthroughProgress: 0,
  walkthroughActive: false,
  walkthroughStep: 0,
  night: 0,
  velocity: 0,
};

export function resetScrollStore(): void {
  scrollStore.sections.hero = 0;
  scrollStore.sections.features = 0;
  scrollStore.sections.walkthrough = 0;
  scrollStore.sections.night = 0;
  scrollStore.featureFocus = 0;
  scrollStore.featuresActive = false;
  scrollStore.queueCritical = false;
  scrollStore.walkthroughProgress = 0;
  scrollStore.walkthroughActive = false;
  scrollStore.walkthroughStep = 0;
  scrollStore.night = 0;
  scrollStore.velocity = 0;
}

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function shouldUseStaticMode(): boolean {
  if (typeof window === 'undefined') return true;
  const params = new URLSearchParams(window.location.search);
  if (params.has('still')) return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  if (!isWebGLAvailable()) return true;
  return false;
}

const ROUTE_WAYPOINTS: Array<{ p: number; x: number; z: number }> = [
  { p: 0.0, x: 0.4, z: 5.8 },   // 01 Arrives (Entrance)
  { p: 0.2, x: 0.4, z: 2.9 },   // 02 Registered (Reception)
  { p: 0.4, x: -5.4, z: 2.7 },  // 03 Triaged (Triage Bay)
  { p: 0.6, x: -2.2, z: 2.9 },  // 04 Queued (Waiting Area)
  { p: 0.7, x: -0.2, z: -0.3 }, // Corridor entry
  { p: 0.8, x: 6.5, z: 2.8 },   // 05 Seen (Treatment Room)
  { p: 1.0, x: 10.0, z: 0.8 },  // 06 Discharged (Discharge Canopy)
];

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes the local-space [x, z] position and triage-color blend (0..1)
 * for the guided Walkthrough patient token along the 6-step clinical route.
 */
export function sampleWalkthroughRoute(progress: number): {
  x: number;
  z: number;
  triageAssigned: number;
} {
  const p = Math.max(0, Math.min(1, progress));
  for (let i = 0; i < ROUTE_WAYPOINTS.length - 1; i++) {
    const a = ROUTE_WAYPOINTS[i];
    const b = ROUTE_WAYPOINTS[i + 1];
    if (p <= b.p || i === ROUTE_WAYPOINTS.length - 2) {
      const segT = smoothstep((p - a.p) / Math.max(0.0001, b.p - a.p));
      return {
        x: a.x + (b.x - a.x) * segT,
        z: a.z + (b.z - a.z) * segT,
        triageAssigned: smoothstep((p - 0.28) / 0.14),
      };
    }
  }
  return { x: 10.0, z: 0.8, triageAssigned: 1 };
}
