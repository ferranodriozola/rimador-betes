import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES, STYLES, barSeconds, familyBpm, pickStyle } from '../js/beat-styles.js';
import { createComposer } from '../js/beat-compose.js';

test('cada estil és en una família, i en una de sola', () => {
    const repartits = Object.values(FAMILIES).flatMap(({ styles }) => styles);
    assert.deepEqual(repartits.sort(), Object.keys(STYLES).sort());
});

test('amb qualsevol BPM del marge hi ha un estil que hi arriba', () => {
    for (const family of Object.keys(FAMILIES)) {
        const { min, max } = familyBpm(family);
        for (let bpm = min; bpm <= max; bpm++) {
            const triat = pickStyle(family, bpm, null);
            const marge = STYLES[triat.style].bpm;
            assert.equal(triat.bpm, bpm);
            assert.ok(bpm >= marge.min && bpm <= marge.max, `${triat.style} a ${bpm}`);
        }
    }
});

test('sense BPM, és un de qualsevol del marge, i cap estil surt dos cops seguits', () => {
    for (const family of Object.keys(FAMILIES)) {
        let ultim = null;
        const vistos = new Set();
        const bpms = new Set();
        for (let i = 0; i < 200; i++) {
            const { style, bpm } = pickStyle(family, null, ultim);
            assert.notEqual(style, ultim);
            const { min, max } = STYLES[style].bpm;
            assert.ok(Number.isInteger(bpm) && bpm >= min && bpm <= max, `${style} a ${bpm}`);
            vistos.add(style);
            bpms.add(bpm);
            ultim = style;
        }
        assert.equal(vistos.size, FAMILIES[family].styles.length);
        assert.ok(bpms.size > 5, 'el BPM ha de canviar');
    }
});

test('si amb el BPM triat només hi arriba un estil, es repeteix', () => {
    assert.equal(pickStyle('trap', 125, 'trap').style, 'trap');
});

// La pagina compta els compassos amb barSeconds, i el beat amb els seus: si divergissin, les
// paraules es desquadrarien sense donar cap error.
test('un compas dura el mateix per a les paraules que per al beat, i el vers comenca quan s\'acaba la intro', () => {
    for (const style of Object.values(STYLES)) {
        for (const bpm of [style.bpm.min, style.bpm.default, style.bpm.max]) {
            const composer = createComposer({ style, bpm, seed: 1 });
            assert.ok(Math.abs(composer.barDur - barSeconds(bpm)) < 1e-9, `a ${bpm}`);
            for (let i = 0; i < composer.info.barsIntro; i++) {
                assert.equal(composer.next().section, 'intro');
            }
            const primer = composer.next();
            assert.equal(primer.section, 'verse');
            assert.ok(Math.abs(primer.duration - barSeconds(bpm)) < 1e-9);
        }
    }
});
