// Stream Deck + touch-strip segments: 200×100 SVG, sent as the pixmap of a full-canvas dial layout.
// Text uses Arial (renders reliably on the device) and is measured with real Arial glyph widths
// (text-width.ts).
import { stripShadow } from "./shadow.js";
import { measureArialWidth, truncateToWidth, wrapToWidth } from "./text-width.js";

export const STRIP_W = 200;
export const STRIP_H = 100;

/**
 * Full strip image. `underlay` (e.g. a panorama effect slice) is drawn between background and content.
 * With the background "none" the touch strip's own shows through; the drawing then gets a soft shadow,
 * unless an underlay brings its scrims.
 */
export function stripImage(parts: string[], background = "#0a0a0a", underlay = "", shadow = background === "none" && (!underlay || isFlat(underlay))): string {
    const drawing = parts.join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${STRIP_W}" height="${STRIP_H}" viewBox="0 0 ${STRIP_W} ${STRIP_H}"><defs><clipPath id="strip"><rect width="${STRIP_W}" height="${STRIP_H}"/></clipPath></defs><rect width="${STRIP_W}" height="${STRIP_H}" fill="${background}"/>${underlay ? `<g clip-path="url(#strip)">${underlay}</g>` : ""}${shadow ? stripShadow(drawing) : ""}${drawing}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Marks an underlay (a Panorama slice) as flat: the dials draw no soft scrims behind ring and text. */
export const FLAT_MARK = "data-kit-flat";
export const flatUnderlay = (svg: string): string => (svg ? `<g ${FLAT_MARK}="1">${svg}</g>` : svg);
export const isFlat = (underlay: string | undefined): boolean => !!underlay && underlay.includes(FLAT_MARK);

export function escapeXml(s: string): string {
    return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Cut text to fit `maxWidth` px at `fontSize` (real Arial glyph widths). */
export function fit(value: string, maxWidth: number, fontSize: number): string {
    return truncateToWidth(value.trim(), fontSize, maxWidth);
}

/** Split text into at most `maxLines` lines that fit `maxWidth` (measured); the last line gets an ellipsis if needed. */
export function wrap(value: string, maxWidth: number, fontSize: number, maxLines = 2): string[] {
    return wrapToWidth(value, fontSize, maxWidth, maxLines);
}

/** Width a text() call will take (fitted to `maxWidth`, measured with the bold metrics for bold text). */
export function textWidth(value: string, size: number, opts: { bold?: boolean; maxWidth?: number } = {}): number {
    const shown = opts.maxWidth ? fit(value, opts.maxWidth, size) : value;
    return measureArialWidth(shown, size, opts.bold);
}

/** On an effect background: darken only behind a ring's center … */
export function scrimDisc(cx: number, cy: number, r: number): string {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#000" opacity="0.5"/>`;
}

/**
 * A tight dark box behind one line of text over an effect (x/baseline as the text is drawn), so
 * the effect still shows around it. Rows of such boxes leave the gaps between them free.
 */
export function scrimText(x: number, baseline: number, value: string, size: number, opts: { bold?: boolean; maxWidth?: number; anchor?: "start" | "middle" | "end" } = {}): string {
    const w = Math.min(textWidth(value, size, { bold: opts.bold }), opts.maxWidth ?? Infinity);
    const left = opts.anchor === "end" ? x - w : opts.anchor === "middle" ? x - w / 2 : x;
    return `<rect x="${(left - 4).toFixed(1)}" y="${(baseline - size + 1).toFixed(1)}" width="${(w + 8).toFixed(1)}" height="${size + 4}" rx="5" fill="#000" opacity="0.55"/>`;
}

/** … and behind a block of text (x/y = top-left, sized to the text plus padding). */
export function scrimBox(x: number, y: number, w: number, h: number): string {
    return `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="8" fill="#000" opacity="0.5"/>`;
}

export function text(x: number, y: number, value: string, opts: { size?: number; color?: string; weight?: "bold" | "normal"; anchor?: "start" | "middle" | "end"; maxWidth?: number } = {}): string {
    const size = opts.size ?? 13;
    const shown = opts.maxWidth ? fit(value, opts.maxWidth, size) : value;
    return `<text x="${x}" y="${y}" fill="${opts.color ?? "#ffffff"}" font-family="Arial,sans-serif" font-size="${size}" font-weight="${opts.weight ?? "normal"}" text-anchor="${opts.anchor ?? "start"}">${escapeXml(shown)}</text>`;
}

/** MDI icon path, `size` px, top-left at (x, y). */
export function mdi(path: string, x: number, y: number, size: number, fill: string): string {
    return `<path transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}" d="${path}"/>`;
}

export function progressBar(x: number, y: number, w: number, value: number, color: string, h = 4): string[] {
    const v = Math.min(1, Math.max(0, value));
    return [`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#2c2c30"/>`, `<rect x="${x}" y="${y}" width="${Math.max(h, Math.round(w * v))}" height="${h}" rx="${h / 2}" fill="${color}"/>`];
}

/** Image (data URI) into a rect, cropped to fill. */
export function image(href: string, x: number, y: number, w: number, h: number): string {
    return `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
}

export function formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
