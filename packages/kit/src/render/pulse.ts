const PULSE_MS = 1200;

/** The opacity of something pulsing, `ms` after it began: from full down to a third and back, over and over. */
export function pulseAt(ms: number): number {
    return Math.round((0.675 + 0.325 * Math.cos((2 * Math.PI * ms) / PULSE_MS)) * 100) / 100;
}
