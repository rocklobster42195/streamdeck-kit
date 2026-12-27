// A key's (or a dial strip's) way to the deck, with the family's feedback on top: everything it
// draws goes through draw(). "ok" plays the check mark over the darkened picture. "alert" shows a red
// disc with the reason's symbol, which then shrinks into the corner, turns into the badge the family
// shows errors with (status-badge.ts) and stays there for a while, over whatever the key draws meanwhile.
import { mdiAlertCircle } from '@mdi/js';
import { feedbackMark, FEEDBACK_COLORS, type FeedbackKind } from './feedback.js';
import { ALERT_ICONS, type AlertReason } from './alert-reason.js';
import { keyBackground, onKeyBackground, parseSvgUri, transparentKey } from './key-background.js';
import { BADGE_ERROR, DIAL_BADGE, KEY_BADGE } from './status-badge.js';

const OK_MS = 700;
const GROW_MS = 250;
const HOLD_MS = 1000;
const SHRUNK_MS = 1350;
const ALERT_MS = 5000;
const GONE_MS = 5160;
const FRAME_MS = 40;
const DIM = 0.6;
/** The disc is drawn on 144 × 144, this large, and scaled from there. */
const SIZE = 144;
const DISC = 52;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** A colour between two (#RRGGBB). */
const mix = (a: string, b: string, t: number) =>
    `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

export type FeedbackPainterOptions = {
    /** Image size; default a key's 144 × 144, a dial's touch strip is 200 × 100. */
    width?: number;
    height?: number;
    /** The check mark's disc (default Yellow Sea). */
    color?: string;
};

export class FeedbackPainter {
    private readonly width: number;
    private readonly height: number;
    private image: string | undefined;
    /** The present picture for a transparent background, kept while it doesn't change. */
    private bare: { of: string | undefined; image: string | undefined } | undefined;
    private readonly unsubscribe: (() => void) | undefined;
    private drawn = false;
    /** The present picture as SVG, kept while it doesn't change. */
    private inner: { of: string | undefined; svg: string } | undefined;
    private running: { kind: FeedbackKind; icon?: string; start: number } | undefined;
    private frames: ReturnType<typeof setInterval> | undefined;
    private pause: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly send: (image: string | undefined) => Promise<unknown> | unknown,
        private readonly options: FeedbackPainterOptions = {},
    ) {
        this.width = options.width ?? SIZE;
        this.height = options.height ?? SIZE;
        // Only keys have a background to choose; the dials have settings of their own
        if (this.isKey) {
            this.unsubscribe = onKeyBackground(() => {
                if (this.drawn && !this.frames) this.show();
            });
        }
    }

    private get isKey(): boolean {
        return this.width === this.height;
    }

    private get transparent(): boolean {
        return this.isKey && keyBackground() === 'transparent';
    }

    /** The key's picture as it goes to the deck: with its ground, or without it. */
    private get picture(): string | undefined {
        if (!this.transparent) return this.image;
        if (!this.bare || this.bare.of !== this.image) this.bare = { of: this.image, image: transparentKey(this.image) ?? this.image };
        return this.bare.image;
    }

    /** The key's own picture; undefined: the manifest's. */
    draw(image: string | undefined): void {
        this.image = image;
        this.drawn = true;
        // The next frame takes it along
        if (!this.frames) this.show();
    }

    /** Something worked. */
    ok(): void {
        this.play('ok');
    }

    /** Something failed; without a known reason the disc shows "!". */
    alert(reason?: AlertReason): void {
        this.play('alert', reason && ALERT_ICONS[reason]);
    }

    /** The key is gone. */
    dispose(): void {
        this.unsubscribe?.();
        this.stop();
    }

    private stop(): void {
        clearInterval(this.frames);
        clearTimeout(this.pause);
        this.frames = this.pause = this.running = undefined;
    }

    private play(kind: FeedbackKind, icon?: string): void {
        this.stop();
        this.running = { kind, icon, start: Date.now() };
        this.animate();
    }

    private animate(): void {
        this.frames = setInterval(() => this.step(), FRAME_MS);
        this.show();
    }

    private step(): void {
        const ms = Date.now() - this.running!.start;
        const alert = this.running!.kind === 'alert';
        if (ms >= (alert ? GONE_MS : OK_MS)) this.stop();
        else if (alert && ms >= SHRUNK_MS && ms < ALERT_MS) {
            // It stands still in the corner: only the key's own pictures are drawn
            clearInterval(this.frames);
            this.frames = undefined;
            this.pause = setTimeout(() => this.animate(), ALERT_MS - ms);
        }
        this.show();
    }

    private show(): void {
        const image = this.running ? this.compose(Date.now() - this.running.start) : this.picture;
        try {
            void Promise.resolve(this.send(image)).catch(() => {});
        } catch {
            // The key is gone
        }
    }

    private compose(ms: number): string {
        const { kind, icon } = this.running!;
        const [dim, mark] = kind === 'ok' ? this.okLayer(ms) : this.alertLayer(ms, icon);
        const picture = this.picture;
        if (!this.inner || this.inner.of !== picture) this.inner = { of: picture, svg: pictureSvg(picture, this.width, this.height) };
        const { width: w, height: h } = this;
        const shade = dim > 0 ? `<rect width="${w}" height="${h}" fill="#000000" opacity="${dim.toFixed(3)}"/>` : '';
        const ground = this.transparent ? '' : `<rect width="${w}" height="${h}" fill="#000000"/>`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${ground}${this.inner.svg}${shade}${mark}</svg>`;
        return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    }

    /** A drawing on 144 × 144 with its centre at (x, y). */
    private place(content: string, x: number, y: number, scale: number): string {
        return `<g transform="translate(${(x - (SIZE / 2) * scale).toFixed(2)} ${(y - (SIZE / 2) * scale).toFixed(2)}) scale(${scale.toFixed(4)})">${content}</g>`;
    }

    private get full(): number {
        return Math.min(this.width, this.height) / SIZE;
    }

    private okLayer(ms: number): [number, string] {
        const p = clamp(ms / OK_MS);
        const dim = DIM * Math.min(1, p / 0.2, (1 - p) / 0.15);
        return [dim, this.place(feedbackMark('ok', p, this.options.color ?? FEEDBACK_COLORS.ok), this.width / 2, this.height / 2, this.full)];
    }

    private alertLayer(ms: number, icon: string | undefined): [number, string] {
        const grown = easeOut(clamp(ms / GROW_MS));
        const symbol = easeOut(clamp((ms - 120) / 200));
        const ring = clamp((ms - 175) / 315);
        const away = easeInOut(clamp((ms - HOLD_MS) / (SHRUNK_MS - HOLD_MS)));
        const gone = 1 - clamp((ms - ALERT_MS) / (GONE_MS - ALERT_MS));
        const badge = this.width === this.height ? KEY_BADGE : DIAL_BADGE;
        const corner = { x: badge.x + badge.size / 2, y: badge.y + badge.size / 2, r: badge.size / 2 + 3 };
        const x = this.width / 2 + (corner.x - this.width / 2) * away;
        const y = this.height / 2 + (corner.y - this.height / 2) * away;
        const scale = (this.full + (corner.r / DISC - this.full) * away) * gone;
        const c = SIZE / 2;
        const parts = [`<circle cx="${c}" cy="${c}" r="${(DISC * grown).toFixed(1)}" fill="${mix(FEEDBACK_COLORS.alert, '#000000', away)}"/>`];
        if (ring > 0 && ring < 1) parts.unshift(`<circle cx="${c}" cy="${c}" r="${(DISC + ring * 16).toFixed(1)}" fill="none" stroke="${FEEDBACK_COLORS.alert}" stroke-width="${(6 * (1 - ring)).toFixed(2)}" opacity="${(0.6 * (1 - ring)).toFixed(3)}"/>`);
        if (symbol > 0) {
            // On the badge the symbol is larger in its disc, and an unknown reason is the "failed" badge's
            const size = (64 + ((badge.size * DISC) / corner.r - 64) * away) * symbol;
            const path = icon ?? (away > 0.5 ? mdiAlertCircle : undefined);
            const ink = mix('#ffffff', BADGE_ERROR, away);
            parts.push(
                path
                    ? `<path transform="translate(${(c - size / 2).toFixed(1)} ${(c - size / 2).toFixed(1)}) scale(${(size / 24).toFixed(4)})" fill="${ink}" d="${path}"/>`
                    : `<g transform="translate(${(c - c * symbol).toFixed(1)} ${(c - c * symbol).toFixed(1)}) scale(${symbol.toFixed(4)})"><line x1="${c}" y1="44" x2="${c}" y2="82" stroke="${ink}" stroke-width="12" stroke-linecap="round"/><circle cx="${c}" cy="101" r="7" fill="${ink}"/></g>`,
            );
        }
        return [DIM * grown * (1 - away), scale > 0 ? this.place(parts.join(''), x, y, scale) : ''];
    }
}

/** An image URI as SVG content of the given size: an SVG's own content scaled, else a bitmap. */
function pictureSvg(uri: string | undefined, width: number, height: number): string {
    // A path to one of the plugin's files can't be drawn into an SVG
    if (!uri?.startsWith('data:')) return '';
    if (!uri.startsWith('data:image/svg+xml')) return `<image href="${uri}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice"/>`;
    const svg = parseSvgUri(uri);
    if (!svg) return '';
    const own = svg.width ?? width;
    return own === width ? svg.content : `<g transform="scale(${(width / own).toFixed(4)})">${svg.content}</g>`;
}
