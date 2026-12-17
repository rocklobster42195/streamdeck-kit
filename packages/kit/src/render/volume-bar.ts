// The "bar" look of a volume dial: Stream Deck's own layout $B1 (title, icon, value, bar), the look
// of Elgato's Volume Controller. No picture of ours: the touch strip's own background shows through,
// and there is no room for a Panorama slice. SDK-free.
import { mdiCheck, mdiSpeakerOff, mdiTimerSand, mdiAlertCircle } from '@mdi/js';
import type { VolumeDialView } from './volume-dial.js';

/** The built-in layout the feedback belongs to (set it with `setFeedbackLayout`). */
export const VOLUME_BAR_LAYOUT = '$B1';

export type VolumeBarFeedback = {
    title: string;
    icon: string;
    value: string;
    indicator: { value: number; bar_fill_c: string };
};

const WHITE = '#ffffff';
const MUTED = '#ff8a8a';
const GREY = '#5a5a60';
/** The bar's dimmed fill, as Elgato's Volume Controller. */
const BAR_DIM = '#454545';
const SAVED = '#4caf50';

/** An MDI path as the layout's icon (a little air around it). */
function icon(path: string, color: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="-3 -3 30 30"><path fill="${color}" d="${path}"/></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/** The layout's own speaker, in outline like its neighbours: the waves follow the volume, muted it is struck through. */
function speaker(volume: number, muted: boolean): string {
    const color = muted ? MUTED : WHITE;
    const waves = muted ? '' : (volume > 0 ? '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' : '') + (volume > 33 ? '<path d="M18.5 5.5a9.2 9.2 0 0 1 0 13"/>' : '');
    const slash = muted ? '<path d="M3 3l18 18"/>' : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="-1 -1 26 26" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/>${waves}${slash}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export function renderVolumeBar(v: VolumeDialView): VolumeBarFeedback {
    const volume = Math.round(Math.min(100, Math.max(0, v.volume)));
    const bar = Math.round(Math.min(100, Math.max(0, v.gaugeVolume ?? volume)));
    const picture = v.unavailable
        ? icon(mdiSpeakerOff, GREY)
        : v.saved
          ? icon(mdiCheck, SAVED)
          : v.status === 'loading'
            ? icon(mdiTimerSand, WHITE)
            : v.status === 'failed'
              ? icon(mdiAlertCircle, MUTED)
              : v.icon && !v.muted
                ? icon(v.icon, WHITE)
                : speaker(volume, v.muted);
    return {
        title: v.name,
        icon: picture,
        value: v.unavailable ? '—' : v.muted ? v.mutedLabel : `${volume}%`,
        indicator: { value: v.unavailable ? 0 : bar, bar_fill_c: v.muted || v.unavailable ? BAR_DIM : (v.color ?? WHITE) },
    };
}
