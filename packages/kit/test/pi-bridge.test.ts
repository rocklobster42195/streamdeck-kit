import { beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (ev: { action: { id: string }; payload?: unknown }) => void;
const listeners: Record<'appear' | 'disappear' | 'message', Listener[]> = { appear: [], disappear: [], message: [] };
const sent: { to: string; msg: Record<string, unknown> }[] = [];
// Like the SDK: one visible action, messages to the PI without one are dropped
const ui = {
    action: undefined as { id: string } | undefined,
    onDidAppear: (fn: Listener) => void listeners.appear.push(fn),
    onDidDisappear: (fn: Listener) => void listeners.disappear.push(fn),
    onSendToPlugin: (fn: Listener) => void listeners.message.push(fn),
    sendToPropertyInspector: async (msg: Record<string, unknown>) => {
        if (ui.action) sent.push({ to: ui.action.id, msg });
    },
};
vi.mock('@elgato/streamdeck', () => ({ default: { ui, logger: { info() {}, warn() {} } } }));
const { PiBridge } = await import('../src/pi-bridge.js');

const appear = (id: string) => {
    ui.action = { id };
    for (const fn of listeners.appear) fn({ action: { id } });
};
const disappear = (id: string) => {
    ui.action = undefined;
    for (const fn of listeners.disappear) fn({ action: { id } });
};
const ask = (id: string, payload: Record<string, unknown>) => listeners.message.forEach((fn) => fn({ action: { id }, payload }));
const settled = () => new Promise((r) => setTimeout(r, 0));

describe('PiBridge', () => {
    let status: string;
    let bridge: InstanceType<typeof PiBridge>;
    beforeEach(() => {
        for (const list of Object.values(listeners)) list.length = 0;
        sent.length = 0;
        ui.action = undefined;
        status = 'connecting';
        bridge = new PiBridge();
        bridge.addPusher(() => [{ event: 'status', state: status }]);
        bridge.registerOptions('rooms', () => [{ value: 'a', label: 'A' }]);
        bridge.init();
    });

    it('answers the visible PI at once', async () => {
        appear('k1');
        ask('k1', { event: 'pi-ready' });
        ask('k1', { event: 'options', source: 'rooms', requestId: 1 });
        await settled();
        expect(sent.map((s) => s.msg.event)).toEqual(['status', 'options-result']);
    });

    it('keeps the requests of hidden PIs (OpenDeck loads all of them) until each appears', async () => {
        for (const id of ['k1', 'k2']) {
            ask(id, { event: 'options', source: 'rooms', requestId: 1 });
            ask(id, { event: 'pi-ready' });
        }
        await settled();
        expect(sent).toEqual([]);
        status = 'online';
        appear('k2');
        await settled();
        expect(sent.every((s) => s.to === 'k2')).toBe(true);
        expect(sent.find((s) => s.msg.event === 'options-result')?.msg).toMatchObject({ requestId: 1, items: [{ value: 'a' }] });
        expect(sent.filter((s) => s.msg.event === 'status').map((s) => s.msg.state)).toEqual(['online']);
        sent.length = 0;
        disappear('k2');
        appear('k1');
        await settled();
        expect(sent.map((s) => s.to)).toEqual(['k1', 'k1']);
    });

    it('gives a PI that stayed loaded the current state when it is shown again', async () => {
        appear('k1');
        ask('k1', { event: 'pi-ready' });
        await settled();
        disappear('k1');
        status = 'offline';
        sent.length = 0;
        appear('k1');
        await settled();
        expect(sent.map((s) => s.msg)).toEqual([{ event: 'status', state: 'offline' }]);
    });

    it('drops what a removed key had asked, and the oldest of too many requests', async () => {
        ask('k1', { event: 'pi-ready' });
        bridge.forget('k1');
        appear('k1');
        await settled();
        expect(sent).toEqual([]);
        disappear('k1');
        for (let i = 1; i <= 60; i++) ask('k1', { event: 'options', source: 'rooms', requestId: i });
        appear('k1');
        await settled();
        expect(sent.map((s) => s.msg.requestId)).toEqual(Array.from({ length: 50 }, (_, i) => i + 11));
    });
});
