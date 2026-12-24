import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIFICULTAT, grupsDe, repartir, tiraDeParaules } from '../js/paraules.js';

test('cada nivell només té els accents triats, i cada paraula les seves rimes', () => {
    const buit = { 1: {}, 2: {}, 3: {} };
    const dades = {
        rimes: { o: 900, awlə: 7, il: 45 },
        nivells: [
            { 1: { o: ['camió', 'cançó'] }, 2: { awlə: ['taula'] }, 3: {} },
            buit, buit, buit,
            { 1: { il: ['adalil'] }, 2: {}, 3: {} },
        ],
        zero: { 1: { il: ['abril'] }, 2: {}, 3: {} },
    };
    const camio = { paraula: 'camió', clau: 'o', rimes: 900 };
    const canco = { paraula: 'cançó', clau: 'o', rimes: 900 };
    const taula = { paraula: 'taula', clau: 'awlə', rimes: 7 };
    const adalil = { paraula: 'adalil', clau: 'il', rimes: 45 };
    const abril = { paraula: 'abril', clau: 'il', rimes: 45 };
    assert.deepEqual(grupsDe(dades, [1, 2, 3], 0), [[camio, canco, taula], [], [], [], [adalil]]);
    assert.deepEqual(grupsDe(dades, [2], 0), [[taula], [], [], [], []]);
    // Les de 0 ocurrències, només amb el 100 %.
    assert.deepEqual(grupsDe(dades, [1], 95)[4], [adalil]);
    assert.deepEqual(grupsDe(dades, [1], 100)[4], [adalil, abril]);
});

// La taula s'edita a mà: aquí no es mira quins números hi ha, sinó que siguin possibles.
test('la taula té una fila per posició del lliscador, i cada fila suma 100', () => {
    for (let percentatge = 0; percentatge <= 100; percentatge += 5) {
        const fila = DIFICULTAT[percentatge];
        assert.equal(fila?.length, 5, `la fila del ${percentatge} % ha de tenir 5 números`);
        assert.ok(fila.every((n) => Number.isInteger(n) && n >= 0), `la fila del ${percentatge} %`);
        assert.equal(fila.reduce((a, b) => a + b), 100, `la fila del ${percentatge} % ha de sumar 100`);
    }
});

test('el repartiment segueix la taula, i el total sempre quadra', () => {
    for (let percentatge = 0; percentatge <= 100; percentatge += 5) {
        assert.deepEqual(repartir(Infinity, percentatge), DIFICULTAT[percentatge]);
        for (let total = 1; total <= 300; total++) {
            const quantes = repartir(total, percentatge);
            assert.equal(quantes.reduce((a, b) => a + b), total);
            assert.ok(quantes.every((n) => n >= 0), `${total} al ${percentatge} %`);
        }
    }
});

/** Cinc nivells de `quantes` paraules, que es diuen com el seu nivell: «3-17». */
const nivellsDeProva = (quantes) => [1, 2, 3, 4, 5].map((nivell) => (
    Array.from({ length: quantes }, (_, i) => `${nivell}-${i}`)));

test('la tira fa el repartiment i no repeteix cap paraula abans d\'hora', () => {
    const tira = tiraDeParaules(nivellsDeProva(40), [20, 20, 20, 20, 20], 'llavor');
    const surten = Array.from({ length: 200 }, () => tira.next().value);
    assert.equal(new Set(surten).size, 200);
    // La 41a del nivell 5 ja és de la segona volta.
    let seguent;
    do seguent = tira.next().value; while (!seguent.startsWith('5-'));
    assert.equal(seguent, surten.find((paraula) => paraula.startsWith('5-')));
});

test('les difícils van escampades, i no totes juntes', () => {
    for (let llavor = 0; llavor < 200; llavor++) {
        const tira = tiraDeParaules(nivellsDeProva(40), [20, 20, 20, 20, 20], `${llavor}`);
        for (let grup = 0; grup < 20; grup++) {
            const nivells = Array.from({ length: 5 }, () => tira.next().value[0]);
            assert.deepEqual(nivells.sort(), ['1', '2', '3', '4', '5']);
        }
    }
});

test('un nivell que no es fa servir pot ser buit', () => {
    assert.equal(tiraDeParaules([['casa'], [], [], [], []], [3, 0, 0, 0, 0], 'x').next().value, 'casa');
    assert.equal(tiraDeParaules([[], [], [], [], ['adalil']], [0, 0, 0, 0, 3], 'x').next().value, 'adalil');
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
        ['camions', 'camió', 'NCMP000', 'os', 13],
        ['adalil', 'adalil', 'NCMS000', 'il', 379],
        ['català', 'català', 'AQ0MS0', 'a', 5000],
        ['català', 'català', 'NCMS000', 'a', 20],       // la mateixa forma, un sol cop
        ['cos', 'cos', 'NCMS000', 'os', 30],            // no rimen igual: la més freqüent
        ['cos', 'còs', 'NCMS000', 'ɔs', 20],
        ['Ramos', 'Ramos', 'NP00000', 'os', 0],         // els noms propis no compten
        ['màquina', 'màquina', 'NCFS000', 'akinə', 900],
        ['taula', 'taula', 'NCFS000', 'awlə', 200],
        ['taules', 'taula', 'NCFP000', 'awləs', 180],
        ['taulassa', 'taula', 'NCFS000', 'asə', 0],     // no compta per fer els nivells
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
            rimes: { a: 1, akinə: 0, asə: 0, awlə: 1, awləs: 0, il: 0, o: 0, os: 1 },
            // Vuit paraules en cinc trossos: 1, 2, 1, 2 i 2.
            nivells: [
                { 1: { a: ['català'] }, 2: {}, 3: {} },
                { 1: { o: ['camió'] }, 2: {}, 3: { akinə: ['màquina'] } },
                { 1: { il: ['adalil'] }, 2: {}, 3: {} },
                { 1: {}, 2: { awlə: ['taula'], awləs: ['taules'] }, 3: {} },
                { 1: { os: ['camions', 'cos'] }, 2: {}, 3: {} },
            ],
            zero: { 1: {}, 2: { asə: ['taulassa'] }, 3: {} },
        });
    } finally {
        rmSync(arrel, { recursive: true, force: true });
    }
});
