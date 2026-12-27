import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PanoramaEngine } from '../src/panorama/engine.js';
import { effectRange, liftDark, parseColor, scaleToEffect } from '../src/panorama/inputs.js';

describe('effect inputs', () => {
    it('reads colours in the forms HA and text helpers use', () => {
        expect(parseColor('#f80')).toBe('#FF8800');
        expect(parseColor('255, 136, 0')).toBe('#FF8800');
        expect(parseColor('rgb(255,136,0)')).toBe('#FF8800');
        expect(parseColor([255, 136, 0])).toBe('#FF8800');
        expect(parseColor('hs(0, 100)')).toBe('#FF0000');
        expect(parseColor({ h: 120, s: 100 })).toBe('#00FF00');
        expect(parseColor({ hue: 120, saturation: 100 })).toBe('#00FF00');
        expect(parseColor('{"r":255,"g":136,"b":0}')).toBe('#FF8800');
        expect(parseColor('{"state":1}')).toBeUndefined();
        expect(parseColor('{broken')).toBeUndefined();
        expect(parseColor('Rot')).toBe('#FF0000');
        expect(parseColor('Endeavour')).toBe('#005DA0');
        expect(parseColor('on')).toBeUndefined();
        expect(parseColor('300,0,0')).toBeUndefined();
        expect(parseColor(42)).toBeUndefined();
    });

    it('reads a lamp\'s x/y: the primaries and the white point', () => {
        const rgb = (x: number, y: number) => [1, 3, 5].map((i) => parseInt(parseColor({ x, y })!.slice(i, i + 2), 16));
        const [r, g, b] = rgb(0.7, 0.298);
        expect(r).toBe(255);
        expect(Math.max(g, b)).toBeLessThan(90);
        expect(rgb(0.136, 0.04)[2]).toBe(255);
        expect(Math.min(...rgb(0.3127, 0.329))).toBeGreaterThan(235);
        expect(parseColor({ x: 0.3, y: 0 })).toBeUndefined();
    });

    it('makes only very dark colours brighter, in their hue', () => {
        for (const c of ['#59A028', '#1B7BD5', '#9E9E9E', '#0000FF', '#FF0000', '#FFFFFF']) expect(liftDark(c)).toBe(c);
        expect(liftDark('#000080')).toMatch(/^#0000[EF]/);
        expect(liftDark('#000000')).toMatch(/^#([4-6].)\1\1$/);
        expect(liftDark('#300000')).toMatch(/^#[6-9A-F].0000$/);
    });

    it('scales a number onto an effect setting\'s range, rounded to its step', () => {
        const r = effectRange('boing-ball', 'savedSpeed')!;
        expect(r).toMatchObject({ min: 1, max: 5, step: 1 });
        expect(scaleToEffect('boing-ball', 'savedSpeed', 0, 0, 100)).toBe(1);
        expect(scaleToEffect('boing-ball', 'savedSpeed', 50, 0, 100)).toBe(3);
        expect(scaleToEffect('boing-ball', 'savedSpeed', 500, 0, 100)).toBe(5);
        expect(scaleToEffect('boing-ball', 'savedDensity', 50, 0, 100)).toBeUndefined();
        expect(scaleToEffect('boing-ball', 'savedSpeed', 5, 10, 10)).toBeUndefined();
    });
});

describe('live settings', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('win over every member\'s picked settings in the group', () => {
        const engine = new PanoramaEngine();
        const seen: Record<string, unknown>[] = [];
        engine.join('a', 'deck', 0, 'particles', { color: '#111111' }, () => {});
        engine.join('b', 'deck', 1, 'particles', {}, () => {});
        vi.advanceTimersByTime(100);
        const effect = engine.orchestrator.groupEffects.values().next().value!;
        effect.onSettingsChange = (s: Record<string, unknown>) => seen.push(s);
        engine.updateLive('b', { color: '#FF0000' });
        vi.advanceTimersByTime(100);
        expect(seen.at(-1)?.color).toBe('#FF0000');
        // A picked change later doesn't beat the live one
        engine.updateSettings('a', { color: '#222222' });
        vi.advanceTimersByTime(100);
        expect(seen.at(-1)?.color).toBe('#FF0000');
        engine.updateLive('b', {});
        vi.advanceTimersByTime(100);
        expect(seen.at(-1)?.color).toBe('#222222');
        engine.dispose();
    });
});
