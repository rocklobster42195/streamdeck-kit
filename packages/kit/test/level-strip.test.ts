import { describe, expect, it } from 'vitest';
import { inkOn, levelStyleShowsMeter, renderLevelMessage, renderLevelStrip, type LevelStripView } from '../src/render/level-strip.js';

const svg = (uri: string) => Buffer.from(uri.split(',')[1], 'base64').toString();
const view: LevelStripView = { style: 'digital', name: 'Vocals', valueText: '-3.5 dB', position: 0.7, color: '#E30018', muted: false, levels: [-20, -18], peaks: [-10, -9], vus: [-3, -2] };

describe('level strip icon', () => {
    const icon = 'data:image/png;base64,AAAA';
    const imageAt = (style: 'ring' | 'pie' | 'open') => {
        const m = /<image href="data:image\/png;base64,AAAA" x="([\d.]+)" y="([\d.]+)"/.exec(svg(renderLevelStrip({ ...view, style, icon })));
        return m ? { x: Number(m[1]), y: Number(m[2]) } : undefined;
    };

    it('sits in the middle of the ring and the pie, and in the gap at the bottom of the open ring', () => {
        expect(imageAt('ring')?.y).toBe(32);
        expect(imageAt('pie')?.y).toBe(30);
        const open = imageAt('open')!;
        // centred under the ring's middle, below its middle line
        expect(open.x).toBe(39);
        expect(open.y).toBeGreaterThan(60);
    });
});

describe('level strip', () => {
    for (const style of ['digital', 'classic', 'ring', 'pie', 'open'] as const) {
        it(`${style}: shows the value, MUTE when muted, a backing only over an effect`, () => {
            expect(svg(renderLevelStrip({ ...view, style }))).toContain('-3.5 dB');
            expect(svg(renderLevelStrip({ ...view, style, muted: true }))).toContain('MUTE');
            expect(svg(renderLevelStrip({ ...view, style }))).not.toContain('opacity="0.55"');
            expect(svg(renderLevelStrip({ ...view, style, background: '<g id="fx"/>' }))).toContain('<g id="fx"/>');
        });
    }

    it('transparent: no dark fill (classic keeps its own), boxes only in digital, also behind an effect', () => {
        const dark = 'height="100" fill="#0a0a0a"/>';
        for (const style of ['digital', 'ring', 'pie', 'open'] as const) {
            expect(svg(renderLevelStrip({ ...view, style }))).toContain(dark);
            expect(svg(renderLevelStrip({ ...view, style, transparent: true }))).not.toContain(dark);
            expect(svg(renderLevelStrip({ ...view, style, transparent: true })).includes('opacity="0.55"')).toBe(style === 'digital');
            // A shadow where no boxes are
            expect(svg(renderLevelStrip({ ...view, style, transparent: true })).includes('strip-shadow')).toBe(style !== 'digital');
            const fx = { ...view, style, background: '<g id="fx"/>' };
            expect(svg(renderLevelStrip(fx))).toContain(dark);
            expect(svg(renderLevelStrip({ ...fx, transparent: true }))).toBe(svg(renderLevelStrip(fx)).replace(dark, 'height="100" fill="none"/>'));
        }
        expect(renderLevelStrip({ ...view, style: 'classic', transparent: true })).toBe(renderLevelStrip({ ...view, style: 'classic' }));
        expect(svg(renderLevelMessage('M1', '#fff', 'Offline', '', true))).not.toContain(dark);
    });

    it('draws an inactive dial grey, without its level, and never as muted', () => {
        const s = svg(renderLevelStrip({ ...view, inactive: true, muted: true, icon: 'data:image/png;base64,AAAA' }));
        expect(s).not.toContain('MUTE');
        expect(s).toContain('#8a8a90');
    });

    it('a send name goes on two lines in the ring look', () => {
        const s = svg(renderLevelStrip({ ...view, style: 'ring', subName: '→ Reverb', caption: 'PRE' }));
        expect(s).toContain('→ Reverb');
        expect(s).toContain('PRE');
    });

    it('knows which looks need meter data, and black or white text on a colour', () => {
        expect(levelStyleShowsMeter('digital')).toBe(true);
        expect(levelStyleShowsMeter('pie')).toBe(false);
        expect(levelStyleShowsMeter('open')).toBe(false);
        expect(inkOn('#FFDD00')).toBe('#000000');
        expect(inkOn('#005DA0')).toBe('#FFFFFF');
    });
});
