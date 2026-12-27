// The soft dark shadow that keeps symbols and texts readable on any background picture: the drawing
// itself in black, laid around it in faint copies, as Stream Deck's renderer has no reliable blur filter.

// Radii on a key of 144, each with the opacity of one copy.
const RINGS = [
    { r: 2, opacity: 0.34 },
    { r: 5, opacity: 0.17 },
    { r: 9, opacity: 0.07 },
];
const DIRECTIONS = 8;
/** A touch strip's picture has about half a key's pixels for the same size. */
const STRIP_SCALE = 0.55;

const NO_SHADOW = 'data-kit-no-shadow';

/**
 * Marks a part of a picture that needs no shadow on a transparent background: one with dark fields of
 * its own, redrawn many times a second (a meter), where the copies would cost the most. No groups inside.
 */
export const noShadow = (svg: string): string => `<g ${NO_SHADOW}="1">${svg}</g>`;

/** The shadow of a drawing, to put under it; needs the xlink namespace. `scale`: the radii's, 1 on a key of 144. */
export function softShadow(drawing: string, id: string, scale = 1): string {
    const black = drawing
        .replace(/<defs\b[\s\S]*?<\/defs>/g, '')
        .replace(new RegExp(`<g ${NO_SHADOW}="1">[\\s\\S]*?</g>`, 'g'), '')
        .replace(/<image\b[^>]*\/>/g, '')
        .replace(/\b(fill|stroke)="(?!none)[^"]*"/g, '$1="#000000"');
    const copies = RINGS.flatMap(({ r, opacity }) =>
        Array.from({ length: DIRECTIONS }, (_, i) => {
            const angle = (i / DIRECTIONS) * 2 * Math.PI;
            const at = (v: number) => (v * r * scale).toFixed(3);
            return `<g opacity="${opacity}" transform="translate(${at(Math.cos(angle))} ${at(Math.sin(angle))})"><use xlink:href="#${id}"/></g>`;
        }),
    );
    return `<defs><g id="${id}">${black}</g></defs>${copies.join('')}`;
}

/** The shadow for a drawing on a transparent touch strip (200 × 100), to put under it. */
export const stripShadow = (drawing: string): string => `<g xmlns:xlink="http://www.w3.org/1999/xlink">${softShadow(drawing, 'strip-shadow', STRIP_SCALE)}</g>`;
