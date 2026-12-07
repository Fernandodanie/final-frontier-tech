const TIERS = ['high', 'balanced', 'reduced'];

export const QUALITY_PROFILES = Object.freeze({
  high: Object.freeze({
    id: 'ultra',
    tier: 'high',
    label: 'Cinematic Ultra',
    scrollSteps: 56,
    pointerLighting: true,
    pointerParallax: true,
    magneticCta: true,
    sticky: true,
  }),
  balanced: Object.freeze({
    id: 'balanced',
    tier: 'balanced',
    label: 'Cinematic Balanced',
    scrollSteps: 26,
    pointerLighting: true,
    pointerParallax: false,
    magneticCta: true,
    sticky: true,
  }),
  reduced: Object.freeze({
    id: 'lite',
    tier: 'reduced',
    label: 'Cinematic Lite',
    scrollSteps: 0,
    pointerLighting: false,
    pointerParallax: false,
    magneticCta: false,
    sticky: false,
  }),
});

const PROFILE_ALIASES = Object.freeze({
  ultra: 0,
  high: 0,
  balanced: 1,
  lite: 2,
  reduced: 2,
});

export function qualityProfile(level) {
  return QUALITY_PROFILES[level] ?? QUALITY_PROFILES.reduced;
}

/**
 * One presentation budget per page. Continuous producers submit frame intervals
 * only while active. Demotions last for the visit so effects do not oscillate.
 */
export class MotionQuality extends EventTarget {
  constructor({ compact = false, constrained = false, forced = null, now = 0 } = {}) {
    super();
    const forcedTier = typeof forced === 'string' && Object.hasOwn(PROFILE_ALIASES, forced.toLowerCase())
      ? PROFILE_ALIASES[forced.toLowerCase()]
      : null;
    this.forced = forcedTier;
    this.floor = forcedTier ?? (compact || constrained ? 1 : 0);
    this.tier = this.floor;
    this.samples = [];
    this.lastChange = now;
  }

  get level() {
    return TIERS[this.tier];
  }

  get profile() {
    return QUALITY_PROFILES[this.level];
  }

  atMost(level) {
    const requested = TIERS.indexOf(level);
    return TIERS[Math.max(this.tier, requested === -1 ? 2 : requested)];
  }

  sample(interval, now) {
    if (this.forced !== null || this.tier === 2 || !Number.isFinite(interval) || interval <= 0) return;
    if (this.lastSample != null && now - this.lastSample > 480) this.samples.length = 0;
    this.lastSample = now;
    const windowSize = this.tier === 0 ? 20 : 30;
    const budget = this.tier === 0 ? 34 : 63;
    this.samples.push(interval > budget);
    if (this.samples.length > windowSize) this.samples.shift();
    if (this.samples.length < windowSize || now - this.lastChange < 1500) return;
    if (this.samples.filter(Boolean).length < Math.ceil(windowSize * .65)) return;
    this.tier++;
    this.lastChange = now;
    this.samples.length = 0;
    this.dispatchEvent(new Event('change'));
  }
}

let shared;

export function landingMotionQuality() {
  if (!shared) {
    const requested = typeof location === 'object' ? new URLSearchParams(location.search).get('quality') : null;
    shared = new MotionQuality({
      compact: matchMedia('(max-width: 900px), (pointer: coarse)').matches,
      constrained: Boolean(navigator.connection?.saveData || (navigator.hardwareConcurrency || 8) <= 4),
      forced: requested,
      now: performance.now(),
    });
  }
  return shared;
}
