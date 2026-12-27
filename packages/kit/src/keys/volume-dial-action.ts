// The universal Volume dial as a Stream Deck action (grill 2026-10-09), as VolumeKeyAction: a plugin
// gives it its UUID and players. It draws into the dial's full-canvas layout. Panorama: the plugin
// puts the dial into its row on `onShown` and gives the slice behind it as `underlay`.
import streamDeck, {
    SingletonAction,
    type DialAction,
    type DialDownEvent,
    type DialRotateEvent,
    type DidReceiveSettingsEvent,
    type TouchTapEvent,
    type WillAppearEvent,
    type WillDisappearEvent,
} from '@elgato/streamdeck';
import type { JsonObject } from '@elgato/utils';
import { VOLUME_BAR_LAYOUT, type VolumeBarFeedback } from '../render/volume-bar.js';
import { alertReason } from '../render/alert-reason.js';
import { FeedbackPainter } from '../render/feedback-painter.js';
import { VolumeDials, type VolumeDialSettings, type VolumeDialsOptions } from '../transport/volume-dials.js';

type Settings = VolumeDialSettings & JsonObject;

/** The dial's own layout in the manifest: one pixmap over the whole segment. */
const CANVAS_LAYOUT = 'layouts/canvas.json';

export type VolumeDialActionOptions<S extends Settings> = Omit<VolumeDialsOptions, 'draw' | 'drawBar' | 'rowColor' | 'savePreset'> & {
    rowColor?: (deviceId: string) => string | undefined;
    /** Older settings (SO-C: deviceIp, presetVolume) as the dial's own; return undefined to leave them. */
    migrate?: (settings: S) => S | undefined;
    /** The dial appeared: join the row's Panorama, etc. */
    onShown?: (action: DialAction<S>, settings: S) => void;
    onHidden?: (id: string) => void;
    /** The dial's settings changed (the Panorama part follows them). */
    onSettings?: (action: DialAction<S>, settings: S) => void;
    /** A picture instead of the dimmed dial while no player is found (e.g. "set up"). */
    unavailable?: (settings: S) => string | undefined;
};

export class VolumeDialAction<S extends Settings = Settings> extends SingletonAction<S> {
    private readonly shown = new Map<string, { action: DialAction<S>; settings: S; feedback: FeedbackPainter; image?: string }>();
    protected readonly dials: VolumeDials;

    constructor(private readonly options: VolumeDialActionOptions<S>) {
        super();
        this.dials = new VolumeDials({
            ...options,
            draw: (id, image) => this.draw(id, image),
            drawBar: (id, feedback) => this.drawBar(id, feedback),
            rowColor: (id) => {
                const s = this.shown.get(id);
                return s ? options.rowColor?.(s.action.device.id) : undefined;
            },
            savePreset: (id, volume) => {
                const s = this.shown.get(id);
                if (!s) return;
                s.settings = { ...s.settings, preset: volume };
                void s.action.setSettings(s.settings);
            },
        });
    }

    /** Draw a dial again (e.g. its row's Panorama moved). */
    redraw(id: string): void {
        this.dials.redraw(id);
    }

    /** The ids of the dials on the deck. */
    ids(): string[] {
        return [...this.shown.keys()];
    }

    override onWillAppear(ev: WillAppearEvent<S>): void {
        if (!ev.action.isDial()) return;
        let settings = ev.payload.settings;
        const migrated = this.options.migrate?.(settings);
        if (migrated) {
            settings = migrated;
            void ev.action.setSettings(migrated);
        }
        const { action } = ev;
        const send = (image?: string) => action.setFeedback({ 'full-canvas': image ?? '' }).catch((e) => streamDeck.logger.warn('[volume-dial] setFeedback failed', e));
        this.shown.get(action.id)?.feedback.dispose();
        this.shown.set(action.id, { action, settings, feedback: new FeedbackPainter(send, { width: 200, height: 100 }) });
        // Before anything draws: the manifest's layout is the canvas, so only the bar needs a switch
        if (settings.gauge === 'bar') this.layout(ev.action, VOLUME_BAR_LAYOUT);
        this.options.onShown?.(ev.action, settings);
        this.dials.show(ev.action.id, settings);
    }

    override onWillDisappear(ev: WillDisappearEvent<S>): void {
        this.shown.get(ev.action.id)?.feedback.dispose();
        this.shown.delete(ev.action.id);
        this.dials.hide(ev.action.id);
        this.options.onHidden?.(ev.action.id);
    }

    override onDidReceiveSettings(ev: DidReceiveSettingsEvent<S>): void {
        const s = this.shown.get(ev.action.id);
        if (!s || !ev.action.isDial()) return;
        const wasBar = s.settings.gauge === 'bar';
        s.settings = ev.payload.settings;
        const isBar = s.settings.gauge === 'bar';
        if (wasBar !== isBar) {
            s.image = undefined;
            s.feedback.dispose();
            this.layout(ev.action, isBar ? VOLUME_BAR_LAYOUT : CANVAS_LAYOUT);
        }
        this.options.onSettings?.(ev.action, s.settings);
        this.dials.show(ev.action.id, s.settings);
    }

    override onDialRotate(ev: DialRotateEvent<S>): void {
        this.dials.rotate(ev.action.id, ev.payload.ticks);
    }

    override async onDialDown(ev: DialDownEvent<S>): Promise<void> {
        await this.run(ev.action, () => this.dials.mute(ev.action.id));
    }

    override async onTouchTap(ev: TouchTapEvent<S>): Promise<void> {
        if (ev.payload.hold) {
            this.dials.savePreset(ev.action.id);
            return;
        }
        await this.run(ev.action, () => this.dials.recall(ev.action.id));
    }

    private async run(action: { id: string; showAlert(): Promise<void> }, fn: () => Promise<void>): Promise<void> {
        try {
            await fn();
        } catch (e) {
            streamDeck.logger.warn('[volume-dial] failed', e);
            const s = this.shown.get(action.id);
            // The bar look is Stream Deck's own layout, without a picture to draw on
            if (!s || s.settings.gauge === 'bar') await action.showAlert();
            else s.feedback.alert(alertReason(e));
        }
    }

    private layout(action: DialAction<S>, layout: string): void {
        void action.setFeedbackLayout(layout).catch((e) => streamDeck.logger.warn('[volume-dial] setFeedbackLayout failed', e));
    }

    private drawBar(id: string, feedback: VolumeBarFeedback): void {
        const s = this.shown.get(id);
        if (!s) return;
        void s.action.setFeedback(feedback).catch((e) => streamDeck.logger.warn('[volume-dial] setFeedback failed', e));
    }

    private draw(id: string, image: string): void {
        const s = this.shown.get(id);
        if (!s) return;
        if (!this.dials.player(id)) image = this.options.unavailable?.(s.settings) ?? image;
        if (image === s.image) return;
        s.image = image;
        s.feedback.draw(image);
    }
}
