import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALERT_ICONS, alertReason, FeedbackPainter, keyOfflineBadge } from '../src/render/index.js';

const svgOf = (uri?: string) => Buffer.from(String(uri).split(',')[1], 'base64').toString();
const own = (id: string, size = 144) => `data:image/svg+xml;base64,${Buffer.from(`<svg viewBox="0 0 ${size} ${size}"><path id="${id}"/></svg>`).toString('base64')}`;

describe('FeedbackPainter', () => {
    let sent: (string | undefined)[];
    let painter: FeedbackPainter;
    const last = () => sent.at(-1);
    beforeEach(() => {
        vi.useFakeTimers();
        sent = [];
        painter = new FeedbackPainter((i) => void sent.push(i));
    });
    afterEach(() => void vi.useRealTimers());

    it('passes the picture on as it is', () => {
        painter.draw(own('a'));
        painter.draw(undefined);
        expect(sent).toEqual([own('a'), undefined]);
    });

    it('ok: a check mark over the darkened picture, then the picture again', () => {
        painter.draw(own('a', 72));
        painter.ok();
        vi.advanceTimersByTime(350);
        expect(svgOf(last())).toContain('scale(2.0000)"><path id="a"/>');
        expect(svgOf(last())).toContain('opacity="0.600"');
        expect(svgOf(last())).toContain('<polyline');
        vi.advanceTimersByTime(400);
        expect(last()).toBe(own('a', 72));
        const count = sent.length;
        vi.advanceTimersByTime(10_000);
        expect(sent).toHaveLength(count);
    });

    it('alert: the reason on a disc, then small in the corner over what the key draws, gone after 5 s', () => {
        painter.draw(own('a'));
        painter.alert('offline');
        vi.advanceTimersByTime(800);
        expect(svgOf(last())).toContain(ALERT_ICONS.offline);
        expect(svgOf(last())).toContain('scale(1.0000)');
        vi.advanceTimersByTime(800);
        const small = 'translate(1.62 1.62) scale(0.2692)';
        expect(svgOf(last())).toContain(small);
        // In the look of the offline badge: its cloud, coral on black, 22 px
        expect(svgOf(last())).toMatch(/r="52.0" fill="#000000"/);
        expect(svgOf(last())).toContain('scale(3.4048)" fill="#ff6b6b"');
        expect(keyOfflineBadge()).toContain(ALERT_ICONS.offline);
        const count = sent.length;
        vi.advanceTimersByTime(2000);
        expect(sent).toHaveLength(count);
        painter.draw(own('b'));
        expect(svgOf(last())).toContain('id="b"');
        expect(svgOf(last())).toContain(small);
        expect(svgOf(last())).not.toContain('opacity');
        vi.advanceTimersByTime(2000);
        expect(last()).toBe(own('b'));
    });

    it('a success clears the corner, and a key that is gone gets nothing more', () => {
        painter.draw(own('a'));
        painter.alert();
        vi.advanceTimersByTime(2000);
        painter.ok();
        vi.advanceTimersByTime(800);
        expect(last()).toBe(own('a'));
        painter.alert();
        painter.dispose();
        const count = sent.length;
        vi.advanceTimersByTime(6000);
        expect(sent).toHaveLength(count);
    });

    it('on a dial strip the corner is the bottom left', () => {
        const strip = new FeedbackPainter((i) => void sent.push(i), { width: 200, height: 100 });
        strip.alert('timeout');
        vi.advanceTimersByTime(1500);
        expect(svgOf(last())).toContain('translate(-3.23 72.77) scale(0.2115)');
    });
});

describe('alertReason', () => {
    it('reads codes, causes and messages that came over the bus', () => {
        expect(alertReason(Object.assign(new TypeError('fetch failed'), { cause: { code: 'EHOSTUNREACH' } }))).toBe('offline');
        expect(alertReason(new Error('request to http://x failed, reason: connect ETIMEDOUT'))).toBe('offline');
        expect(alertReason(new Error('volume: no player'))).toBe('offline');
        expect(alertReason(new Error('transport: no answer from Music Assistant Controller'))).toBe('timeout');
        expect(alertReason(new Error("playback: Harbor FM can't previous"))).toBe('unsupported');
        expect(alertReason(new Error('UPnPError 804'))).toBeUndefined();
        expect(alertReason(undefined)).toBeUndefined();
    });
});
