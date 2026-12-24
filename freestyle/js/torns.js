// De qui es cada paraula, quan hi ha mes d'un raper.
//
// Va a part de freestyle.js perque aquell toca el DOM tot just carregar-se, i
// aixi aixo es pot provar amb Node (vegeu ../proves/torns.test.mjs).

/**
 * Les paraules de tota la sessio. `torns` son els de cada raper: el limit es compta en
 * torns i no pas en paraules perque cap torn no quedi escapcat, i tots en facin les
 * mateixes. Amb un sol raper no hi ha micro per passar, i cada torn es una paraula.
 */
export function totalDeParaules({ rapers, torns, perTorn }) {
    return rapers === 1 ? torns : rapers * torns * perTorn;
}

/**
 * Quin raper (0, 1, 2...) fa la paraula d'una posicio. Cadascu en fa `perTorn`
 * de seguides abans de passar el micro.
 */
export function raperDe(posicio, { rapers, perTorn }) {
    return Math.floor(posicio / perTorn) % rapers;
}
