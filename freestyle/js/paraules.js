// D'on surten les paraules del Freestyle.
//
// Son a ../dades/paraules.json, que fa freestyle/eines/generar_paraules.py a partir
// de les frequencies del CTILC: noms i adjectius, repartits en conegudes i poc conegudes
// i, dins de cada grup, per classe d'accent (1 aguda, 2 plana, 3 esdruixola) i per clau
// de rima. Cada paraula hi es un sol cop. A part hi ha quantes paraules rimen amb cada
// clau, en consonant i en central.
//
// Relatiu al modul i no pas a la pagina, com a joc/js/dades.js.

import { barrejar } from '../../joc/js/bosses.js?v=dev';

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
 * [conegudes, poc conegudes], nomes amb les classes d'accent triades. De cada paraula,
 * `{ paraula, clau, rimes }`: amb quina terminacio rima i quantes n'hi ha que hi rimin.
 */
export function grupsDe(dades, accents) {
    return [dades.conegudes, dades.pocConegudes].map((grup) => (
        accents.flatMap((accent) => (
            Object.entries(grup[accent]).flatMap(([clau, paraules]) => (
                paraules.map((paraula) => ({ paraula, clau, rimes: dades.rimes[clau] }))))))));
}

/**
 * Quantes n'hi ha d'haver de cada grup, en el mateix ordre que grupsDe. `percentatge` es
 * el de poc conegudes. Una sessio sense final es reparteix de cent en cent.
 */
export function repartir(total, percentatge) {
    const quantes = total === Infinity ? 100 : total;
    const pocConegudes = Math.round((quantes * percentatge) / 100);
    return [quantes - pocConegudes, pocConegudes];
}

/**
 * Les paraules d'una sessio, una darrere l'altra i sense final. De cada grup no se'n
 * repeteix cap fins que han sortit totes.
 *
 * L'ordre dels dos grups es a l'atzar. Si anessin alternats, amb dos rapers i la meitat
 * de cada, totes les poc conegudes tocarien al mateix.
 */
export function* tiraDeParaules(grups, repartiment, llavor) {
    const barrejats = grups.map((grup, i) => barrejar(grup, `${llavor}|${i}`));
    const ordre = barrejar(
        repartiment.flatMap((quantes, i) => Array(quantes).fill(i)), `${llavor}|ordre`);
    const sortides = grups.map(() => 0);
    for (let posicio = 0; ; posicio++) {
        const grup = ordre[posicio % ordre.length];
        yield barrejats[grup][sortides[grup]++ % barrejats[grup].length];
    }
}
