// Proves dels torns: node --test "freestyle/proves/*.test.mjs"

import test from 'node:test';
import assert from 'node:assert/strict';

import { raperDe, totalDeParaules } from '../js/torns.js';

/** Els rapers de les `quantes` primeres paraules, comptant des de l'1. */
function ordre(config, quantes = totalDeParaules(config)) {
    return Array.from({ length: quantes }, (_, posicio) => raperDe(posicio, config) + 1);
}

test('una paraula per torn: el micro passa a cada paraula', () => {
    assert.deepEqual(ordre({ rapers: 3, torns: 2, perTorn: 1 }), [1, 2, 3, 1, 2, 3]);
});

test('tots els torns son sencers, tambe si nomes n\'hi ha un', () => {
    assert.deepEqual(ordre({ rapers: 2, torns: 2, perTorn: 3 }), [1, 1, 1, 2, 2, 2, 1, 1, 1, 2, 2, 2]);
    assert.deepEqual(ordre({ rapers: 2, torns: 1, perTorn: 5 }), [1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
});

test('amb un sol raper, cada torn es una paraula', () => {
    assert.deepEqual(ordre({ rapers: 1, torns: 4, perTorn: 3 }), [1, 1, 1, 1]);
});

test('sense limit, els torns roden', () => {
    const config = { rapers: 2, torns: Infinity, perTorn: 2 };
    assert.equal(totalDeParaules(config), Infinity);
    assert.deepEqual(ordre(config, 9), [1, 1, 2, 2, 1, 1, 2, 2, 1]);
});

test('tothom fa les mateixes paraules, amb qualsevol combinacio', () => {
    for (let rapers = 2; rapers <= 8; rapers++) {
        for (let torns = 1; torns <= 12; torns++) {
            for (let perTorn = 1; perTorn <= 14; perTorn++) {
                const compte = new Array(rapers).fill(0);
                for (const raper of ordre({ rapers, torns, perTorn })) compte[raper - 1]++;
                assert.deepEqual(compte, new Array(rapers).fill(torns * perTorn),
                                 `${rapers} rapers, ${torns} torns de ${perTorn}`);
            }
        }
    }
});
