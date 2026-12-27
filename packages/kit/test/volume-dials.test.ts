import { afterEach, describe, expect, it, vi } from 'vitest';
import { VolumeDials, type Player, type PlayerEntry, type TransportCommand } from '../src/index.js';

const svgOf = (dataUri: string) => Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64').toString();

function fakeBoard(entry: Partial<PlayerEntry> | undefined) {
    let player: Player | undefined = entry ? ({ player: 'p', name: 'Room', kind: 'speaker', playing: true, since: 0, id: 'device:p', routes: [], via: {} as never, from: {} as never, ...entry } as Player) : undefined;
    const sent: [TransportCommand, unknown][] = [];
    const listeners = new Set<() => void>();
    return {
        sent,
        set(patch: Partial<PlayerEntry>) {
            player = { ...player!, ...patch };
            for (const l of listeners) l();
        },
        board: {
            resolve: () => player,
            send: async (_p: unknown, command: TransportCommand, value?: unknown) => void sent.push([command, value]),
            onChange: (fn: () => void) => {
                listeners.add(fn);
                return () => listeners.delete(fn);
            },
        },
    };
}

const all: VolumeDials[] = [];
afterEach(() => {
    all.splice(0).forEach((d) => d.dispose());
    vi.useRealTimers();
});
function make(entry: Partial<PlayerEntry> | undefined, extra: { defaultStep?: number } = {}) {
    const fake = fakeBoard(entry);
    const images: string[] = [];
    const saved: number[] = [];
    const d = new VolumeDials({
        board: fake.board as never,
        draw: (_id, img) => images.push(svgOf(img)),
        mutedLabel: () => 'Muted',
        noPlayerLabel: () => 'No player',
        savePreset: (_id, v) => saved.push(v),
        ...extra,
    });
    all.push(d);
    return { d, fake, images, saved };
}

describe('VolumeDials', () => {
    it('rotate: shows the target at once, sends only the latest value, a fast spin doubles the step', async () => {
        vi.useFakeTimers();
        const { d, fake, images } = make({ volume: 20, muted: false, can: ['volume', 'mute'] });
        d.show('a', { step: 2 });
        d.rotate('a', 1);
        expect(images.at(-1)).toContain('>22%<');
        expect(fake.sent).toEqual([['volume', 22]]);
        d.rotate('a', 1);
        d.rotate('a', 5);
        expect(images.at(-1)).toContain('>44%<');
        expect(fake.sent).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(150);
        expect(fake.sent.at(-1)).toEqual(['volume', 44]);
    });

    it('turning a muted player unmutes it; a player with only steps gets volume-by', async () => {
        const a = make({ volume: 20, muted: true, can: ['volume', 'mute'] });
        a.d.show('a', {});
        a.d.rotate('a', 1);
        await Promise.resolve();
        expect(a.fake.sent).toEqual([['mute', false], ['volume', 21]]);
        const b = make({ volume: 50, can: ['volume-by'] });
        b.d.show('a', {});
        b.d.rotate('a', -3);
        expect(b.fake.sent).toEqual([['volume-by', -3]]);
    });

    it('push mutes explicitly; the dial shows it at once', async () => {
        const { d, fake, images } = make({ volume: 40, muted: false });
        d.show('a', {});
        await d.mute('a');
        expect(fake.sent).toEqual([['mute', true]]);
        expect(images.at(-1)).toContain('Muted');
    });

    it('a tap recalls the preset (unmuting), a long tap saves the current volume', async () => {
        const { d, fake, saved } = make({ volume: 40, muted: true });
        d.show('a', { preset: 15 });
        await d.recall('a');
        expect(fake.sent).toEqual([['mute', false], ['volume', 15]]);
        fake.set({ volume: 33, muted: false });
        d.show('a', { preset: 15 });
        d.savePreset('a');
        expect(saved).toEqual([15]);
    });

    it('no player: a dimmed dial, no commands', () => {
        const { d, fake, images } = make(undefined);
        d.show('a', {});
        d.rotate('a', 1);
        expect(fake.sent).toEqual([]);
        expect(images.at(-1)).toContain('No player');
    });
});

describe('VolumeDials looks', () => {
    it('bar: feedback for $B1 instead of a picture, muted greys the bar', async () => {
        const fake = fakeBoard({ volume: 34, muted: false, can: ['volume', 'mute'] });
        const bars: { title: string; value: string; indicator: { value: number; bar_fill_c: string } }[] = [];
        const images: string[] = [];
        const d = new VolumeDials({
            board: fake.board as never,
            draw: (_id, img) => images.push(img),
            drawBar: (_id, f) => bars.push(f),
            mutedLabel: () => 'Muted',
            noPlayerLabel: () => 'No player',
        });
        all.push(d);
        d.show('bar-dial', { gauge: 'bar' });
        expect(bars.at(-1)).toMatchObject({ title: 'Room', value: '34%', indicator: { value: 34, bar_fill_c: '#ffffff' } });
        fake.set({ muted: true });
        expect(bars.at(-1)).toMatchObject({ value: 'Muted', indicator: { bar_fill_c: '#454545' } });
        expect(images).toHaveLength(0);
    });

    it('transparent: no dark fill behind the dial, a shadow instead, or the scrims over a Panorama slice', () => {
        const fake = fakeBoard({ volume: 34, muted: false });
        const images: string[] = [];
        let underlay: string | undefined = undefined;
        const d = new VolumeDials({
            board: fake.board as never,
            draw: (_id, img) => images.push(svgOf(img)),
            underlay: () => underlay,
            mutedLabel: () => 'Muted',
            noPlayerLabel: () => 'No player',
        });
        all.push(d);
        d.show('a', {});
        expect(images.at(-1)).toContain('fill="#0a0a0a"');
        d.show('a', { stripBackground: 'transparent' });
        expect(images.at(-1)).not.toContain('#0a0a0a');
        expect(images.at(-1)).toContain('strip-shadow');
        underlay = '<g id="slice"/>';
        d.show('a', { stripBackground: 'transparent' });
        expect(images.at(-1)).not.toContain('#0a0a0a');
        expect(images.at(-1)).not.toContain('strip-shadow');
        expect(images.at(-1)).toContain('fill="#000" opacity=');
    });
});
