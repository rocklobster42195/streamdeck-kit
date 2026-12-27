// The keys' background, one choice for all keys of a plugin: black (default), or transparent, where
// the background picture of the Stream Deck page shows through. Applied on a picture's way to the
// deck (FeedbackPainter), so no key renderer has to know about it: the plain ground is left out, and
// symbols and texts get a soft dark shadow to stay readable on any picture. A key filled by a picture
// of its own (a cover) stays as it is.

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

// The shadow is the drawing itself in black, laid around it in faint copies: Stream Deck's renderer
// has no reliable blur filter. Radii on a key of 144, each with the opacity of one copy.
const RINGS = [
    { r: 2, opacity: 0.34 },
    { r: 5, opacity: 0.17 },
    { r: 9, opacity: 0.07 },
];
const DIRECTIONS = 8;

const NO_SHADOW = 'data-kit-no-shadow';

/**
 * Marks a part of a key's picture that needs no shadow on a transparent key: one with dark fields of its
 * own, redrawn many times a second (a meter), where the copies would cost the most. No groups inside.
 */
export const noShadow = (svg: string): string => `<g ${NO_SHADOW}="1">${svg}</g>`;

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
    const black = drawing
        .replace(/<defs\b[\s\S]*?<\/defs>/g, '')
        .replace(new RegExp(`<g ${NO_SHADOW}="1">[\\s\\S]*?</g>`, 'g'), '')
        .replace(/<image\b[^>]*\/>/g, '')
        .replace(full('rect'), '')
        .replace(/\b(fill|stroke)="(?!none)[^"]*"/g, '$1="#000000"');
    const copies = RINGS.flatMap(({ r, opacity }) =>
        Array.from({ length: DIRECTIONS }, (_, i) => {
            const angle = (i / DIRECTIONS) * 2 * Math.PI;
            const at = (v: number) => ((v * r * w) / 144).toFixed(3);
            return `<g opacity="${opacity}" transform="translate(${at(Math.cos(angle))} ${at(Math.sin(angle))})"><use xlink:href="#key-shadow"/></g>`;
        }),
    );
    const attrs = svg.attrs.includes('xmlns:xlink') ? svg.attrs : `${svg.attrs} xmlns:xlink="http://www.w3.org/1999/xlink"`;
    const out = `<svg${attrs}><defs><g id="key-shadow">${black}</g></defs>${copies.join('')}${drawing}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(out).toString('base64')}`;
}
