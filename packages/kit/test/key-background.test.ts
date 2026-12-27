import { afterEach, describe, expect, it } from 'vitest';
import { FeedbackPainter, keyBackground, keyCaption, keyIcon, keySvg, noShadow, setKeyBackground, transparentKey } from '../src/render/index.js';

const svgOf = (uri?: string) => Buffer.from(String(uri).split(',')[1], 'base64').toString();
const uri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const icon = keyIcon('M1 1h2z', { size: 96, x: 24, y: 24 }, '#ff0000');

describe('transparentKey', () => {
    it('leaves out the ground and lays a black shadow under the drawing', () => {
        const svg = svgOf(transparentKey(keySvg([icon, keyCaption('Desk', '#ffffff')])));
        expect(svg).not.toContain('<rect width="144" height="144"');
        expect(svg.match(/<use /g)).toHaveLength(24);
        expect(svg.indexOf('<use')).toBeLessThan(svg.indexOf('fill="#ff0000"'));
        const shadow = /<g id="key-shadow">(.*?)<\/g><\/defs>/.exec(svg)![1];
        expect(shadow).toContain('fill="#000000"');
        expect(shadow).not.toContain('#ff0000');
        expect(shadow).toContain('Desk');
    });

    it('knows other sizes and a drawing without a ground', () => {
        expect(svgOf(transparentKey(uri('<svg viewBox="0 0 72 72">\n <rect width="72" height="72" fill="black" /><circle r="5"/></svg>')))).not.toContain('fill="black"');
        expect(svgOf(transparentKey(uri(`<svg viewBox="0 0 24 24"><path fill="#ccc" d="M1 1"/></svg>`)))).toContain('<path fill="#ccc" d="M1 1"/></svg>');
    });

    it('a key filled by a cover, a bitmap or a path stays as it is', () => {
        expect(transparentKey(keySvg(['<image href="data:image/png;base64,AA" width="144" height="144" preserveAspectRatio="xMidYMid slice"/>', icon]))).toBeUndefined();
        expect(transparentKey('data:image/png;base64,AA')).toBeUndefined();
        expect(transparentKey('imgs/key')).toBeUndefined();
        expect(transparentKey(undefined)).toBeUndefined();
    });

    it('a key filled with a colour stays as it is, with or without a black ground under it', () => {
        const yellow = '<rect width="144" height="144" fill="#F7A600"/>';
        expect(transparentKey(keySvg([yellow, icon]))).toBeUndefined();
        expect(transparentKey(keySvg([icon], '#F7A600'))).toBeUndefined();
        expect(transparentKey(keySvg([icon], '#0a0a0a'))).toBeDefined();
    });

    it('rounded grounds, as on a mixer key: black goes, a colour or a pulsing layer of colour stays', () => {
        const rounded = '<rect width="144" height="144" rx="14" fill="#101010"/>';
        const key = (parts: string) => uri(`<svg viewBox="0 0 144 144">${parts}${icon}</svg>`);
        expect(svgOf(transparentKey(key(rounded)))).not.toContain(rounded);
        expect(transparentKey(key('<rect width="144" height="144" rx="14" fill="#E30018"/>'))).toBeUndefined();
        expect(transparentKey(key(`${rounded}<rect width="144" height="144" rx="14" fill="#FFDD00" opacity="0.40"/>`))).toBeUndefined();
    });

    it('a cross-fade of two pictures has no ground either, but keeps a dark layer', () => {
        const ground = '<rect width="144" height="144" fill="#101010"/>';
        const svg = svgOf(transparentKey(uri(`<svg viewBox="0 0 144 144">${ground}<g opacity="0.4">${ground}${icon}</g><rect width="144" height="144" fill="#000" opacity="0.55"/></svg>`)));
        expect(svg).not.toContain(ground);
        expect(svg).toContain('fill="#000" opacity="0.55"');
    });

    it('a part marked with noShadow is in the key, but not in the shadow', () => {
        const svg = svgOf(transparentKey(keySvg([noShadow('<rect x="4" y="4" width="9" height="9" fill="#3fd47a"/>'), icon])));
        expect(svg.match(/width="9"/g)).toHaveLength(1);
        expect(svg.match(/M1 1h2z/g)).toHaveLength(2);
    });

    it('a small picture is not in the shadow, but in the key', () => {
        const svg = svgOf(transparentKey(keySvg(['<image href="x" x="36" y="10" width="72" height="72"/>', icon])));
        expect(svg.match(/<image/g)).toHaveLength(1);
    });
});

describe('FeedbackPainter with the background', () => {
    afterEach(() => setKeyBackground('black'));

    it('keys on the deck follow the setting at once, and back', () => {
        const sent: (string | undefined)[] = [];
        const painter = new FeedbackPainter((i) => void sent.push(i));
        const idle = new FeedbackPainter(() => expect.unreachable('nothing drawn yet'));
        const image = keySvg([icon]);
        painter.draw(image);
        setKeyBackground('transparent');
        expect(keyBackground()).toBe('transparent');
        expect(sent).toEqual([image, transparentKey(image)]);
        setKeyBackground(undefined);
        expect(sent.at(-1)).toBe(image);
        painter.dispose();
        idle.dispose();
        setKeyBackground('transparent');
        expect(sent).toHaveLength(3);
    });

    it('feedback has no black ground either; a dial strip is not affected', () => {
        setKeyBackground('transparent');
        const sent: (string | undefined)[] = [];
        const key = new FeedbackPainter((i) => void sent.push(i));
        key.draw(keySvg([icon]));
        key.ok();
        expect(svgOf(sent.at(-1))).not.toContain('fill="#000000"/><');
        expect(svgOf(sent.at(-1))).toContain('<use');
        key.dispose();
        const strip: (string | undefined)[] = [];
        const dial = new FeedbackPainter((i) => void strip.push(i), { width: 200, height: 100 });
        const image = uri('<svg viewBox="0 0 200 100"><rect width="200" height="100" fill="#0a0a0a"/></svg>');
        dial.draw(image);
        expect(strip).toEqual([image]);
        dial.dispose();
    });
});
