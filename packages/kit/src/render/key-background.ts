// The keys' background, one choice for all keys of a plugin: black (default), or transparent, where
// the background picture of the Stream Deck page shows through. Applied on a picture's way to the
// deck (FeedbackPainter), so no key renderer has to know about it: the plain ground is left out, and
// symbols and texts get a soft dark shadow to stay readable on any picture. A key filled by a picture
// of its own (a cover) stays as it is.

import { softShadow } from './shadow.js';

export type KeyBackground = 'black' | 'transparent';

let current: KeyBackground = 'black';
const listeners = new Set<() => void>();

export function keyBackground(): KeyBackground {
    return current;
}

/** From the plugin's global settings; anything but "transparent" means black. Keys on the deck follow at once. */
export function setKeyBackground(value: unknown): void {
    const next: KeyBackground = value === 'transparent' ? 'transparent' : 'black';
    if (next === current) return;
    current = next;
    for (const fn of [...listeners]) fn();
}

/** Called when the background changes; returns the way to stop. */
export function onKeyBackground(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export type ParsedSvg = {
    /** The <svg …> tag's attributes. */
    attrs: string;
    content: string;
    /** The drawing's own width, in its units. */
    width: number | undefined;
};

/** An SVG data URI's drawing; undefined for a bitmap, a path or something broken. */
export function parseSvgUri(uri: string | undefined): ParsedSvg | undefined {
    if (!uri?.startsWith('data:image/svg+xml')) return undefined;
    const comma = uri.indexOf(',');
    const data = uri.slice(comma + 1);
    const svg = uri.slice(0, comma).includes(';base64') ? Buffer.from(data, 'base64').toString() : decodeURIComponent(data);
    const open = /<svg\b([^>]*)>/.exec(svg);
    const end = svg.lastIndexOf('</svg>');
    if (!open || end < 0) return undefined;
    const width = /viewBox="0 0 ([\d.]+)/.exec(open[1])?.[1] ?? /\bwidth="([\d.]+)"/.exec(open[1])?.[1];
    return { attrs: open[1], content: svg.slice(open.index + open[0].length, end), width: width === undefined ? undefined : Number(width) };
}

/** The plain grounds of the family's keys: black or nearly black. */
function isBlack(color: string): boolean {
    return color === 'black' || /^#(?:[01][0-9a-f]){3}$/i.test(color) || /^#[01]{3}$/.test(color) || color === 'none';
}

/** A key's picture without its plain ground, with the shadow; undefined when there is nothing to see through. */
export function transparentKey(uri: string | undefined): string | undefined {
    const svg = parseSvgUri(uri);
    if (!svg?.width) return undefined;
    const w = svg.width;
    const full = (tag: string) => new RegExp(`<${tag}\\b(?=[^>]*\\bwidth="${w}")(?=[^>]*\\bheight="${w}")(?![^>]*\\b[xy]=")[^>]*/>`, 'g');
    // A cover fills the key
    if (full('image').test(svg.content)) return undefined;
    // The ground, also a second one inside a cross-fade; a key filled with a colour says something with
    // it ("press again", a new message)
    const ground = new RegExp(`<rect width="${w}" height="${w}"(?: rx="[\\d.]+")? fill="([^"]*)"\\s*/>`, 'g');
    // (also a translucent layer of colour over the whole key, as when it pulses)
    if ([...svg.content.matchAll(full('rect'))].some((m) => !isBlack(/\bfill="([^"]*)"/.exec(m[0])?.[1] ?? 'black'))) return undefined;
    const drawing = svg.content.replace(ground, '');
    const shadow = softShadow(drawing.replace(full('rect'), ''), 'key-shadow', w / 144);
    const attrs = svg.attrs.includes('xmlns:xlink') ? svg.attrs : `${svg.attrs} xmlns:xlink="http://www.w3.org/1999/xlink"`;
    const out = `<svg${attrs}>${shadow}${drawing}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(out).toString('base64')}`;
}
