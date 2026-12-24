import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grupsDe, repartir, tiraDeParaules } from '../js/paraules.js';

test('els grups només tenen els accents triats, i cada paraula les seves rimes', () => {
    const dades = {
        rimes: { o: 900, awlə: 7, il: 45 },
        conegudes: { 1: { o: ['camió', 'cançó'] }, 2: { awlə: ['taula'] }, 3: {} },
        pocConegudes: { 1: { il: ['adalil'] }, 2: {}, 3: {} },
    };
    const camio = { paraula: 'camió', clau: 'o', rimes: 900 };
    const canco = { paraula: 'cançó', clau: 'o', rimes: 900 };
    const taula = { paraula: 'taula', clau: 'awlə', rimes: 7 };
    const adalil = { paraula: 'adalil', clau: 'il', rimes: 45 };
    assert.deepEqual(grupsDe(dades, [1, 2, 3]), [[camio, canco, taula], [adalil]]);
    assert.deepEqual(grupsDe(dades, [2]), [[taula], []]);
});

test('el repartiment fa el percentatge, també sense límit', () => {
    assert.deepEqual(repartir(20, 0), [20, 0]);
    assert.deepEqual(repartir(20, 25), [15, 5]);
    assert.deepEqual(repartir(6, 100), [0, 6]);
    assert.deepEqual(repartir(Infinity, 35), [65, 35]);
});

test('la tira fa el percentatge i no repeteix cap paraula abans d\'hora', () => {
    const grups = [
        Array.from({ length: 200 }, (_, i) => `coneguda ${i}`),
        Array.from({ length: 60 }, (_, i) => `rara ${i}`),
    ];
    const tira = tiraDeParaules(grups, repartir(Infinity, 30), 'llavor');
    const surten = Array.from({ length: 200 }, () => tira.next().value);
    const rares = surten.filter((paraula) => paraula.startsWith('rara'));
    assert.equal(rares.length, 60);
    assert.equal(new Set(surten).size, 200);
    // La 61a rara ja és de la segona volta.
    let seguent;
    do seguent = tira.next().value; while (!seguent.startsWith('rara'));
    assert.equal(seguent, rares[0]);
});

test('amb 0 % i 100 %, l\'altre grup pot ser buit', () => {
    assert.equal(tiraDeParaules([['casa'], []], repartir(3, 0), 'x').next().value, 'casa');
    assert.equal(tiraDeParaules([[], ['adalil']], repartir(3, 100), 'x').next().value, 'adalil');
});

// Amb un arbre de joguina (RIMADOR_ARREL, vegeu diccionaris/python/camins.py).
test('generar_paraules.py reparteix les paraules i compta quantes hi rimen', (t) => {
    if (spawnSync('python3', ['--version']).error) {
        t.skip('no hi ha python3');
        return;
    }
    // forma, lema, codi, rima i ocurrències (null: encara no s'ha consultat)
    const entrades = [
        ['camió', 'camió', 'NCMS000', 'o', 380],
        ['camions', 'camió', 'NCMP000', 'os', 13],      // coneguda pel lema
        ['adalil', 'adalil', 'NCMS000', 'il', 379],
        ['català', 'català', 'AQ0MS0', 'a', 5000],
        ['català', 'català', 'NCMS000', 'a', 20],       // la mateixa forma, un sol cop
        ['cos', 'cos', 'NCMS000', 'os', 30],            // no rimen igual: la més freqüent
        ['cos', 'còs', 'NCMS000', 'ɔs', 20],
        ['Ramos', 'Ramos', 'NP00000', 'os', 0],         // els noms propis no compten
        ['màquina', 'màquina', 'NCFS000', 'akinə', 900],
        ['taula', 'taula', 'NCFS000', 'awlə', 200],
        ['taules', 'taula', 'NCFP000', 'awləs', 180],
        ['taulassa', 'taula', 'NCFS000', 'asə', 12],    // massa rara
        ['cantar', 'cantar', 'VMN00000', 'a', 9000],    // verb
        ['de', 'de', 'ZSPS00', 'ə', 4000000],           // gramatical
        ['zebra', 'zebra', 'NCFS000', 'ɛβɾə', null],
    ];
    const arrel = mkdtempSync(join(tmpdir(), 'freestyle-'));
    const escriure = (cami, linies) => {
        mkdirSync(dirname(join(arrel, cami)), { recursive: true });
        writeFileSync(join(arrel, cami), linies.join('\n'));
    };
    try {
        for (const columna of [0, 1, 2]) {
            escriure(`diccionaris/separat/col_${columna}.txt`, entrades.map((e) => e[columna]));
        }
        for (const columna of ['col_3_rimacons_ca', 'col_4_rimaass_ca']) {
            escriure(`dialectes_col/ca/trans_dicc/${columna}.txt`, entrades.map((e) => e[3]));
        }
        // Les de l'apèndix no surten, però hi rimen.
        const apendix = { 0: 'saula', 1: 'saula', 2: 'NCFS000', 3: 'awlə', 4: 'awlə' };
        for (const [columna, valor] of Object.entries(apendix)) {
            escriure(`dialectes_col/ca/apendix/col_${columna}_ca.txt`, [valor]);
        }
        escriure('diccionaris/ctilc/frequencies.txt', entrades
            .filter((e) => e[4] !== null)
            .map(([forma, lema, codi, , n]) => `${forma}$${lema}$${codi}$${n}`));

        const script = fileURLToPath(new URL('../eines/generar_paraules.py', import.meta.url));
        const resultat = spawnSync('python3', [script], {
            encoding: 'utf8',
            env: { ...process.env, RIMADOR_ARREL: arrel, PYTHONDONTWRITEBYTECODE: '1' },
        });
        assert.equal(resultat.status, 0, resultat.stderr);
        assert.match(resultat.stdout, /1 de 12 entrades encara no s'han consultat/);
        assert.deepEqual(JSON.parse(readFileSync(join(arrel, 'freestyle/dades/paraules.json'), 'utf8')), {
            // «a»: català i cantar. «os»: camions i cos.
            rimes: { a: 1, akinə: 0, awlə: 1, awləs: 0, il: 0, o: 0, os: 1 },
            conegudes: {
                1: { os: ['camions'], o: ['camió'], a: ['català'] },
                2: { awlə: ['taula'], awləs: ['taules'] },
                3: { akinə: ['màquina'] },
            },
            pocConegudes: { 1: { il: ['adalil'], os: ['cos'] }, 2: {}, 3: {} },
        });
    } finally {
        rmSync(arrel, { recursive: true, force: true });
    }
});
