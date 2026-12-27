import { describe, expect, it } from 'vitest';
import { Browse, renderBrowseKey } from '../src/multi-state/index.js';
import { pulseAt } from '../src/render/index.js';

function browse() {
    let now = 1000;
    return { b: new Browse(() => now), wait: (ms: number) => void (now += ms) };
}

describe('Browse', () => {
    it('shows a state until nothing is pressed for 5 seconds', () => {
        const { b, wait } = browse();
        expect(b.at('k')).toBeUndefined();
        b.show('k', 1);
        wait(4000);
        b.show('k', 2);
        wait(4000);
        expect(b.at('k')).toBe(2);
        wait(1000);
        expect(b.at('k')).toBeUndefined();
    });
    it("doesn't go back while the key is held, and fills the frame after a moment", () => {
        const { b, wait } = browse();
        b.show('k', 1);
        wait(4900);
        b.down('k');
        wait(100);
        expect(b.held('k')).toBe(0);
        wait(210);
        expect(b.held('k')).toBeCloseTo(0.5);
        wait(190);
        expect(b.held('k')).toBe(1);
        expect(b.at('k')).toBe(1);
        b.up('k');
        expect(b.held('k')).toBe(0);
        wait(4900);
        expect(b.at('k')).toBe(1);
    });
    it("a key that is only held isn't browsing", () => {
        const { b } = browse();
        b.down('k');
        expect(b.at('k')).toBeUndefined();
        expect(b.held('k')).toBe(0);
    });
});

describe('renderBrowseKey', () => {
    const view = { index: 2, current: 0, count: 3, icon: 'M0 0h24v24H0z', color: '#E14190', text: 'Night', pulse: 0.5, held: 0 };
    const svgOf = (uri: string) => Buffer.from(uri.split(',')[1], 'base64').toString();

    it('marks the real state with a filled dot and the shown one with a ring', () => {
        const svg = svgOf(renderBrowseKey(view));
        expect(svg).toContain('Night');
        expect(svg.match(/r="3.5" fill="#ffffff"/g)).toHaveLength(1);
        expect(svg.match(/r="6"/g)).toHaveLength(1);
        expect(svg).toContain('opacity="0.5"');
        expect(svg).not.toContain('stroke-dasharray');
    });
    it('fills the frame while the key is held', () => {
        const dash = (held: number) => Number(/stroke-dasharray="([\d.]+)/.exec(svgOf(renderBrowseKey({ ...view, held })))?.[1]);
        expect(dash(1)).toBeCloseTo(dash(0.5) * 2, 0);
    });
});

describe('pulseAt', () => {
    it('goes from full to a third and back', () => {
        expect([0, 600, 1200].map(pulseAt)).toEqual([1, 0.35, 1]);
    });
});
