// De qui es cada paraula, quan hi ha mes d'un raper.
//
// Va a part de freestyle.js perque aquell toca el DOM tot just carregar-se, i
// aixi aixo es pot provar amb Node (vegeu ../proves/torns.test.mjs).

/** Les paraules de tota la sessio: `paraules` son les de cada raper. */
export function totalDeParaules({ rapers, paraules }) {
    return rapers * paraules;
}

/**
 * Quin raper (0, 1, 2...) fa la paraula d'una posicio. Cadascu en fa `perTorn`
 * de seguides abans de passar el micro. Si les paraules per raper no en son
 * multiple, l'ultima volta es mes curta per a tothom: aixi tots en fan les
 * mateixes.
 */
export function raperDe(posicio, { rapers, paraules, perTorn }) {
    const volta = rapers * perTorn;
    const fetes = Math.floor(posicio / volta) * perTorn;
    const torn = Math.min(perTorn, paraules - fetes);
    return Math.floor((posicio % volta) / torn);
}
