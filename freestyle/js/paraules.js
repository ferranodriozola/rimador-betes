// D'on surten les paraules del Freestyle.
//
// Son a ../dades/paraules.json, que fa freestyle/eines/generar_paraules.py a partir
// de les frequencies del CTILC: noms i adjectius, repartits en cinc nivells iguals, de
// les mes frequents a les que menys, i un grup a part amb les de 0 ocurrencies. Dins de
// cada grup van per classe d'accent (1 aguda, 2 plana, 3 esdruixola) i per clau de rima.
// Cada paraula hi es un sol cop. A part hi ha quantes paraules rimen amb cada clau, en
// consonant i en central.
//
// Relatiu al modul i no pas a la pagina, com a joc/js/dades.js.

import { barrejar } from '../../joc/js/bosses.js?v=dev';
import { generador, llavor as sembra } from '../../joc/js/objectius.js?v=dev';

/**
 * LA TAULA DE LA DIFICULTAT, que s'edita a ma. Una fila per cada posicio del lliscador: de
 * cada cent paraules, quantes n'han de sortir de cada nivell. Cada fila ha de sumar 100 (ho
 * comproven les proves). Si canvia l'step del lliscador, a l'index.html, calen altres files.
 */
export const DIFICULTAT = {
    //    niv. 1    2    3    4    5
    0:   [100,   0,   0,   0,   0],
    5:   [ 95,   5,   0,   0,   0],
    10:  [ 89,  10,   1,   0,   0],
    15:  [ 82,  15,   2,   1,   0],
    20:  [ 75,  19,   5,   1,   0],
    25:  [ 67,  22,   8,   2,   1],
    30:  [ 58,  25,  10,   5,   2],
    35:  [ 48,  26,  14,   8,   4],
    40:  [ 38,  26,  17,  11,   8],
    45:  [ 29,  23,  19,  16,  13],
    50:  [ 20,  20,  20,  20,  20],
    55:  [ 13,  16,  19,  23,  29],
    60:  [  8,  11,  17,  26,  38],
    65:  [  4,   8,  14,  26,  48],
    70:  [  2,   5,  10,  25,  58],
    75:  [  1,   2,   8,  22,  67],
    80:  [  0,   1,   5,  19,  75],
    85:  [  0,   1,   2,  15,  82],
    90:  [  0,   0,   1,  10,  89],
    95:  [  0,   0,   0,   5,  95],
    100: [  0,   0,   0,   0, 100],
};

const ADRECA = new URL('../dades/paraules.json', import.meta.url);

let peticio = null;

/** Es baixen un sol cop per visita. Si falla, el proxim intent ho torna a provar. */
export function carregarParaules() {
    if (!peticio) {
        peticio = fetch(ADRECA).then((resposta) => {
            if (!resposta.ok) throw new Error(`paraules.json: ${resposta.status}`);
            return resposta.json();
        }).catch((error) => {
            peticio = null;
            throw error;
        });
    }
    return peticio;
}

/**
 * Els cinc nivells, del mes facil al mes dificil, nomes amb les classes d'accent triades.
 * De cada paraula, `{ paraula, clau, rimes }`: amb quina terminacio rima i quantes n'hi ha
 * que hi rimin.
 *
 * Les de 0 ocurrencies nomes hi son si es demana un 100 % de dificultat: s'afegeixen a les
 * del nivell 5.
 */
export function grupsDe(dades, accents, percentatge) {
    const paraulesDe = (grup) => accents.flatMap((accent) => (
        Object.entries(grup[accent]).flatMap(([clau, paraules]) => (
            paraules.map((paraula) => ({ paraula, clau, rimes: dades.rimes[clau] }))))));
    const nivells = dades.nivells.map(paraulesDe);
    if (percentatge === 100) nivells[4] = nivells[4].concat(paraulesDe(dades.zero));
    return nivells;
}

/**
 * Quantes n'hi ha d'haver de cada nivell, segons la taula DIFICULTAT. Una sessio sense
 * final es reparteix de cent en cent.
 */
export function repartir(total, percentatge) {
    const quantes = total === Infinity ? 100 : total;
    // S'arrodoneix on acaba cada nivell, i no pas quantes en te: aixi el total sempre quadra.
    let acumulat = 0;
    const finals = DIFICULTAT[percentatge].map((deCadaCent) => {
        acumulat += deCadaCent;
        return Math.round((quantes * acumulat) / 100);
    });
    return finals.map((final, i) => final - (finals[i - 1] ?? 0));
}

/**
 * Les paraules d'una sessio, una darrere l'altra i sense final. De cada nivell no se'n
 * repeteix cap fins que han sortit totes.
 *
 * Cada nivell va escampat per tota la sessio: si n'ha de tenir deu, la sessio es parteix
 * en deu trams i n'hi ha una a cada tram. Aixi no s'ajunten totes les dificils. El lloc
 * dins del tram es a l'atzar: si anessin alternades, amb dos rapers totes les dificils
 * podrien tocar al mateix.
 */
export function* tiraDeParaules(grups, repartiment, llavor) {
    const barrejats = grups.map((grup, i) => barrejar(grup, `${llavor}|${i}`));
    const atzar = generador(sembra(`${llavor}|ordre`));
    const ordre = repartiment
        .flatMap((quantes, grup) => (
            Array.from({ length: quantes }, (_, i) => ({ grup, lloc: (i + atzar()) / quantes }))))
        .sort((a, b) => a.lloc - b.lloc);
    const sortides = grups.map(() => 0);
    for (let posicio = 0; ; posicio++) {
        const { grup } = ordre[posicio % ordre.length];
        yield barrejats[grup][sortides[grup]++ % barrejats[grup].length];
    }
}
