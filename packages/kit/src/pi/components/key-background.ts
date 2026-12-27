import { escapeHtml } from '../dom.js';
import { t } from '../i18n.js';
import { sd } from '../sd-client.js';

const SETTING = 'keyBackground';
const VALUES = ['black', 'transparent'] as const;

/**
 * <pi-key-background> — the background of all of the plugin's keys, as one global setting
 * ("keyBackground": "black" | "transparent"): black, or the page's own background picture shows
 * through (see render/key-background.ts; the plugin passes the setting to setKeyBackground).
 */
export class PiKeyBackground extends HTMLElement {
    private unsubscribe?: () => void;

    connectedCallback(): void {
        this.unsubscribe = sd.onGlobalSettings(() => this.render());
        this.render();
    }

    disconnectedCallback(): void {
        this.unsubscribe?.();
    }

    private render(): void {
        const value = sd.globalSettings[SETTING] === 'transparent' ? 'transparent' : 'black';
        const tiles = VALUES.map((v) => `<button type="button" class="pi-choice-tile" data-value="${v}" aria-pressed="${v === value}"><span>${escapeHtml(t(`kit.key_background_${v}`))}</span></button>`);
        this.innerHTML = `<div class="pi-choice" style="--pi-choice-columns: ${VALUES.length}">${tiles.join('')}</div>
            <div class="pi-hint">${escapeHtml(t('kit.key_background_hint'))}</div>`;
        this.querySelectorAll<HTMLElement>('[data-value]').forEach((el) =>
            el.addEventListener('click', () => {
                sd.setGlobalSetting(SETTING, el.dataset.value);
                this.render();
            }),
        );
    }
}
