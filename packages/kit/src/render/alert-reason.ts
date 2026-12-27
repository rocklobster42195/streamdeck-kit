// Why something failed, as a symbol: a key's alert says more than "!" when the reason is known.
import { mdiCancel, mdiCloudOffOutline, mdiMusicNoteOff, mdiTimerOffOutline } from '@mdi/js';

/**
 * `offline`: the player can't be reached or isn't there; `timeout`: no answer; `unplayable`: it was
 * reached, but can't play this; `unsupported`: it can't do that at all (skip on a radio station).
 */
export type AlertReason = 'offline' | 'timeout' | 'unplayable' | 'unsupported';

/** MDI paths. `offline` is the cloud of the "offline" badge; no hourglass for `timeout`: that is the family's "loading". */
export const ALERT_ICONS: Record<AlertReason, string> = {
    offline: mdiCloudOffOutline,
    timeout: mdiTimerOffOutline,
    unplayable: mdiMusicNoteOff,
    unsupported: mdiCancel,
};

/** The order matters: "connect ETIMEDOUT" is a speaker that is off, not a slow answer. */
const PATTERNS: [AlertReason, RegExp][] = [
    ['offline', /ECONNREFUSED|ECONNRESET|EHOSTUNREACH|EHOSTDOWN|ENETUNREACH|ENOTFOUND|ETIMEDOUT|fetch failed|no player|no such player|unknown player|no peer|peer left|not on the bus/i],
    ['timeout', /no answer from|timed out|timeout|aborted/i],
    ['unsupported', /\bcan't (?:play|pause|next|previous|skip|mute|seek|shuffle|repeat|crossfade|autoplay|volume)|has no volume/i],
];

/**
 * The reason of an error, from its code or message (an error that came over deckbus is only its
 * message); undefined when it isn't known: the alert then shows "!".
 */
export function alertReason(e: unknown): AlertReason | undefined {
    const text: string[] = [];
    for (let at = e, depth = 0; at && depth < 4; depth++) {
        if (typeof at === 'string') {
            text.push(at);
            break;
        }
        if (typeof at !== 'object') break;
        const { name, code, message, cause } = at as { name?: unknown; code?: unknown; message?: unknown; cause?: unknown };
        text.push([name, code, message].filter((v) => typeof v === 'string').join(' '));
        at = cause;
    }
    const all = text.join('\n');
    return PATTERNS.find(([, pattern]) => pattern.test(all))?.[0];
}
