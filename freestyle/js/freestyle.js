// El freestyle: un generador de paraules per improvisar-hi rimes.
//
// LA IDEA. Qui fa freestyle demana paraules i hi improvisa. Aqui no hi ha cap
// camp de text ni cap puntuacio: cada X segons surt una paraula nova en gran, amb
// quantes paraules hi rimen a sota, i prou. Abans de comencar es tria el ritme (cada quants segons i quantes paraules,
// que diu quant durara) i de quina mena han de ser les paraules.
//
// NO TOCA RES DEL JOC: ni la classificacio, ni els records, ni l'adreca. Els
// ajustos es recorden en aquest navegador i prou.
//
// LES PARAULES ES TRIEN PER FREQUENCIA, i no per rimes: un lliscador diu com de
// dificils les vols, del 0 al 100 % (vegeu paraules.js). Per aixo la pagina no
// demana ni el dialecte ni si la rima es assonant o consonant: quantes paraules rimen
// amb cadascuna es diu sempre en consonant i en central. Les que compleixen els filtres es barregen a cada
// sessio, i NO SE'N REPETEIX CAP fins que han sortit totes.
//
// I POT NO TENIR FINAL. Amb "Sense limit de paraules", la sessio dura fins que
// l'aturis: quan s'acaba la llista, torna a comencar.
//
// AMB MES D'UN RAPER, les paraules es reparteixen per torns i una fila
// («Raper 1», «Raper 2»...) diu a qui li toca. Llavors el limit es compta en torns de
// cadascu, i no en paraules: qui vulgui el total l'ha de demanar a totalDeParaules
// (vegeu torns.js).
//
// EL BEAT es opcional, i te el seu propi BPM, un d'aleatori a cada sessio. Sense beat, cada
// paraula dura uns segons; amb beat, uns COMPASSOS, i qui mana es el rellotge de l'audio:
// el compte enrere es la intro, i les paraules canvien amb el primer cop d'un compas (vegeu
// tic). Mig compas abans, la que ve surt en petit, que qui rapeja no hagi de comencar sense
// saber-la ni perdi abans d'hora la que encara rima (vegeu AVANC i pintarPropera). El beat no sap res de les paraules: aqui nomes s'engega, s'atura i es posa en
// pausa alhora que la sessio. El motor (beat-engine.js i companyia) nomes es baixa si
// algu marca la casella: qui no en vol, no paga res. Si el beat peta, les paraules
// segueixen igual (vegeu engegarBeat).
//
// EL ?v= DE LES IMPORTACIONS el reescriu el deploy.yml, com als moduls del joc
// (vegeu el comentari de dalt de principal.js). Els del joc s'han de demanar amb
// el mateix ?v= que fan servir ells: si no, el navegador en carregaria dos.

import { barrejar } from '../../joc/js/bosses.js?v=dev';
import { llavorNova } from '../../joc/js/personalitzat.js?v=dev';
import { formatarTemps } from '../../joc/js/motor.js?v=dev';
import * as ui from '../../joc/js/ui.js?v=dev';
import { FAMILIES, DEFAULT_FAMILY, barSeconds, familyBpm, pickStyle } from './beat-styles.js?v=dev';
import { carregarParaules, grupsDe, repartir, tiraDeParaules } from './paraules.js?v=dev';
import { raperDe, totalDeParaules } from './torns.js?v=dev';

// Els limits del formulari. Dos segons per paraula ja es un ritme de batalla;
// mes de dos minuts ja no es freestyle, es escriure una canco.
const LIMITS = {
    segons: { min: 2, max: 120 },
    torns: { min: 1, max: 200 },
    // Vuit, que son els colors que hi ha a freestyle.scss (data-color).
    rapers: { min: 1, max: 8 },
    perTorn: { min: 1, max: 20 },
    pocConegudes: { min: 0, max: 100 },
};

// Els del <select> de l'index.html. Potencies de dos perque els blocs del beat son de 8
// compassos: amb 1, 2 o 4, cada tornada entra amb una paraula nova.
const COMPASSOS_VALIDS = [1, 2, 4, 8, 16];

const PER_DEFECTE = {
    segons: 15,
    compassos: 4,           // nomes amb beat
    torns: Infinity,        // sense limit de paraules
    rapers: 1,
    perTorn: 1,
    pocConegudes: 0,        // el percentatge de dificultat
    accents: [1, 2, 3],
};

// Els que surten al camp quan es treu el "Sense limit".
const TORNS_AMB_LIMIT = 6;

const ACCENTS_VALIDS = [1, 2, 3];

// El 3, 2, 1 d'abans de la primera paraula: el temps de deixar el mobil i
// agafar el micro.
const COMPTE_ENRERE = 3;

// Amb beat, el compte enrere es la intro (un compas o dos) i son quatre cops iguals: 4, 3,
// 2, 1. Aixi sempre cauen damunt d'un temps.
const COPS_DE_LA_INTRO = 4;

// Amb beat, amb quanta antelacio surt en petit la paraula que ve. En compassos.
const AVANC = 0.5;

// Cada quants ms es mira el rellotge. Prou sovint perque el canvi de paraula es vegi
// alhora que se sent el temps on cau.
const TIC_MS = 25;

// v5: el limit es compta en torns i no pas en paraules, i de serie no n'hi ha. El que hi
// havia desat a la v4 parlava d'una altra cosa.
const CLAU_AJUSTOS = 'rimador.joc.freestyle.v5';

const estat = {
    config: null,
};

// La sessio que corre (o l'ultima que ha corregut, per a la pantalla de final).
const sessio = {
    config: null,
    colors: [],             // el color (data-color) de cada raper
    paraules: null,         // la tira d'on surten (vegeu tiraDeParaules)
    sortides: [],           // les que ja s'han ensenyat
    propera: null,          // la que ve, si ja s'ha avisat
    pas: -1,                // -1 = el compte enrere; 0.. = quina paraula es a la pantalla
    segons: 0,              // el que dura cada paraula; amb beat, segons el BPM
    avanc: 0,               // amb beat, els segons que fa l'AVANC
    durada: 0,              // segons del pas que corre
    compasFinal: 0,         // amb beat, el compas on s'acaba el pas que corre
    instantFinal: 0,
    restantsEnPausa: null,  // ms que li quedaven al pas; si no es null, esta en pausa
    temporitzador: null,
    enMarxa: false,
    compteVist: null,       // l'ultim numero del compte enrere que s'ha pintat
    fet: 0,                 // ms de les paraules que ja han marxat, pauses fora
};

let marquesAccents = null;
let opcionsEstil = null;

// El context d'audio es un de sol per a tota la visita: els navegadors en limiten el
// nombre, i a l'iPhone n'hi ha prou amb uns pocs per quedar-se sense so.
let contextBeat = null;
let motorBeat = null;       // la promesa de l'import, que nomes es fa una vegada
let beatActual = null;
let ultimEstil = null;      // el de l'ultim beat, per no repetir-lo a la sessio seguent

// Mentre una sessio s'esta preparant (les paraules, si encara es baixen), una segona
// crida a comencarSessio -un doble clic- deixaria dos intervals a la vegada, i nomes
// se'n podria aturar un.
let iniciant = false;

// ------------------------------------------------------------------- El DOM

const el = {};

const NOMS = [
    'pantalla-ajustos', 'pantalla-generador', 'pantalla-fi',
    'fs-rapers', 'fs-per-torn', 'fs-nombre-rotul',
    'fs-segons', 'fs-segons-camp', 'fs-compassos', 'fs-compassos-camp', 'fs-nombre', 'fs-sense-limit', 'fs-durada',
    'fs-beat', 'fs-beat-opcions', 'fs-beat-estil',
    'fs-mescla', 'fs-poc-conegudes', 'fs-accents',
    'fs-recompte', 'fs-avis', 'fs-comencar',
    'fs-comptador', 'fs-seguent', 'fs-temps', 'fs-barra', 'fs-torns', 'fs-punts', 'fs-etiqueta',
    'fs-paraula', 'fs-pausa-rotul', 'fs-rimes', 'fs-locutor',
    'fs-propera', 'fs-propera-rotul', 'fs-propera-paraula',
    'fs-pausa', 'fs-atura',
    'fs-fi-titol', 'fs-fi-total', 'fs-fi-text', 'fs-fi-llista', 'fs-una-altra',
    'fs-ajustos',
];

function aCamell(text) {
    return text.replace(/-([a-z])/g, (_, lletra) => lletra.toUpperCase());
}

const PANTALLES = ['ajustos', 'generador', 'fi'];

function mostrarPantalla(nom) {
    for (const pantalla of PANTALLES) {
        el[aCamell(`pantalla-${pantalla}`)].hidden = pantalla !== nom;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
}

function numero(n) {
    return n.toLocaleString('ca-ES');
}

// ------------------------------------------------------------------ Arrencada

for (const nom of NOMS) {
    el[aCamell(nom)] = document.getElementById(nom);
}
marquesAccents = ui.grupMarques(el.fsAccents, 'accent', () => refrescarAjustos());
pintarEstils();
opcionsEstil = ui.grupOpcions(el.fsBeatEstil, 'estil', () => refrescarAjustos());

for (const camp of [el.fsRapers, el.fsPerTorn, el.fsSegons, el.fsCompassos, el.fsNombre,
    el.fsPocConegudes]) {
    camp.addEventListener('input', () => refrescarAjustos());
    // En marxar del camp, el formulari ensenya el que s'usara de debo: 500
    // segons passen a 120. Mentre s'escriu no es toca, que el camp passa per
    // valors a mig fer.
    camp.addEventListener('change', () => omplirFormulari(estat.config));
}
el.fsSenseLimit.addEventListener('change', () => {
    const senseLimit = el.fsSenseLimit.checked;
    el.fsNombre.disabled = senseLimit;
    // Tornant a posar limit amb el camp buit, la sessio es quedaria sense final
    // sense que ho digues res: hi escrivim el nombre de sempre.
    if (!senseLimit && el.fsNombre.value === '') {
        el.fsNombre.value = String(TORNS_AMB_LIMIT);
    }
    refrescarAjustos();
});

el.fsBeat.addEventListener('change', () => {
    el.fsBeatOpcions.hidden = !el.fsBeat.checked;
    if (el.fsBeat.checked) carregarMotorBeat().catch(() => {});
    refrescarAjustos();
});

// Els colors es reparteixen aqui i no pas a engegarSessio: amb "Una altra",
// cadascu conserva el seu.
el.fsComencar.addEventListener('click', () => {
    repartirColors();
    comencarSessio();
});
el.fsUnaAltra.addEventListener('click', comencarSessio);
el.fsAjustos.addEventListener('click', () => mostrarPantalla('ajustos'));
el.fsPausa.addEventListener('click', alternarPausa);
el.fsAtura.addEventListener('click', aturar);

// Despres d'un clic de ratolí o de dit, el focus es queda al boto, i llavors
// l'espai tornaria a prémer-lo (aturant la sessio, per exemple) en comptes de fer
// la pausa. El clic de teclat (detail 0) en conserva el focus, que qui navega
// amb teclat no el perdi.
for (const boto of [el.fsPausa, el.fsAtura]) {
    boto.addEventListener('click', (esdeveniment) => {
        if (esdeveniment.detail > 0) boto.blur();
    });
}

// Espai per fer pausa. Cap tecla atura la sessio: un Esc sense voler et deixava
// sense paraules enmig d'una improvisacio, i per aturar-la ja hi ha el boto.
document.addEventListener('keydown', (esdeveniment) => {
    if (!sessio.enMarxa || el.pantallaGenerador.hidden) return;
    // Amb ctrl, cmd o alt les tecles son del navegador o del sistema.
    if (esdeveniment.ctrlKey || esdeveniment.metaKey || esdeveniment.altKey) return;
    // Damunt d'un boto, l'espai i el retorn ja el premen: si tambe els
    // agafessim aqui, la pausa s'activaria i es desactivaria d'una tirada.
    const objectiu = esdeveniment.target;
    const damuntDUnBoto = objectiu instanceof Element && objectiu.closest('button, a, input');
    if (esdeveniment.key === ' ' && !damuntDUnBoto) {
        esdeveniment.preventDefault();
        if (!esdeveniment.repeat) alternarPausa();
    }
});

// Si canvies de pestanya o s'apaga la pantalla, la sessio s'espera: les
// paraules no tenen gaire sentit si no les veu ningu. I el bloqueig de pantalla
// el treu el navegador tot sol quan la pagina s'amaga, o sigui que en tornar
// s'ha de demanar de nou.
document.addEventListener('visibilitychange', () => {
    if (!sessio.enMarxa) return;
    if (document.visibilityState === 'hidden') pausar();
    else mantenirPantallaEncesa();
});

estat.config = llegirAjustosDesats();
omplirFormulari(estat.config);
marquesAccents.seleccionar(estat.config.accents);
opcionsEstil.seleccionar(estat.config.beat.estil);
if (estat.config.beat.actiu) carregarMotorBeat().catch(() => {});
refrescarAjustos();

// ------------------------------------------------------------------- Ajustos

function enterEntre(valor, limits, perDefecte) {
    // Un camp buit no es un zero (vegeu el mateix a personalitzat.js).
    if (valor === '' || valor === null || valor === undefined) return perDefecte;
    const enter = Math.round(Number(valor));
    if (!Number.isFinite(enter)) return perDefecte;
    if (enter < limits.min) return limits.min;
    if (limits.max !== undefined && enter > limits.max) return limits.max;
    return enter;
}

/** Els accents triats, ordenats i sense repetits; si no n'hi ha cap, els de sempre. */
function accentsNets(cru) {
    const accents = ACCENTS_VALIDS.filter((accent) => (cru || []).includes(accent));
    return accents.length > 0 ? accents : PER_DEFECTE.accents;
}

function nomDeRaper(raper) {
    return `Raper ${raper + 1}`;
}

/** El beat: apagat si no s'ha dit el contrari. */
function beatNet(cru) {
    const dades = cru || {};
    return {
        actiu: dades.actiu === true,
        estil: FAMILIES[dades.estil] ? dades.estil : DEFAULT_FAMILY,
    };
}

/**
 * Deixa els ajustos en condicions, vinguin del formulari o del localStorage:
 * valors dins dels limits i accents sense repetits. El nombre de torns tambe pot
 * ser infinit: es desa com a null (el JSON no sap que es l'Infinity) i aqui torna a
 * ser infinit.
 */
function netejar(cru) {
    const dades = cru || {};
    const senseLimit = dades.torns === Infinity || dades.torns === null;

    return {
        rapers: enterEntre(dades.rapers, LIMITS.rapers, PER_DEFECTE.rapers),
        perTorn: enterEntre(dades.perTorn, LIMITS.perTorn, PER_DEFECTE.perTorn),
        segons: enterEntre(dades.segons, LIMITS.segons, PER_DEFECTE.segons),
        compassos: COMPASSOS_VALIDS.includes(Number(dades.compassos))
            ? Number(dades.compassos)
            : PER_DEFECTE.compassos,
        torns: senseLimit
            ? Infinity
            : enterEntre(dades.torns, LIMITS.torns, PER_DEFECTE.torns),
        pocConegudes: enterEntre(
            dades.pocConegudes, LIMITS.pocConegudes, PER_DEFECTE.pocConegudes),
        accents: accentsNets(dades.accents),
        beat: beatNet(dades.beat),
    };
}

function llegirAjustosDesats() {
    try {
        const desat = localStorage.getItem(CLAU_AJUSTOS);
        if (desat) return netejar(JSON.parse(desat));
    } catch (error) {
        // Mode privat, o el que hi havia no es JSON: els de sempre.
    }
    return netejar(PER_DEFECTE);
}

function desarAjustos(config) {
    try {
        localStorage.setItem(CLAU_AJUSTOS, JSON.stringify(config));
    } catch (error) {
        // Sense memoria, la propera visita tornara a comencar pels de sempre.
    }
}

function omplirFormulari(config) {
    el.fsRapers.value = String(config.rapers);
    el.fsPerTorn.value = String(config.perTorn);
    el.fsSegons.value = String(config.segons);
    el.fsCompassos.value = String(config.compassos);
    el.fsSenseLimit.checked = config.torns === Infinity;
    el.fsNombre.value = config.torns === Infinity ? '' : String(config.torns);
    el.fsNombre.disabled = config.torns === Infinity;
    el.fsPocConegudes.value = String(config.pocConegudes);

    el.fsBeat.checked = config.beat.actiu;
    el.fsBeatOpcions.hidden = !config.beat.actiu;
}

/**
 * Amb un sol raper no hi ha torns: la casella queda grisa. No s'amaga, perque les
 * altres no saltin de lloc en canviar el nombre de rapers.
 */
function pintarRapersTriats({ rapers }) {
    const sol = rapers === 1;
    el.fsPerTorn.disabled = sol;
    el.fsNombreRotul.textContent = sol ? 'Paraules' : 'Torns per raper';
}

/** Segons o compassos: nomes es veu el que mana. L'altre conserva el valor que tenia. */
function pintarRitmeTriat({ beat }) {
    el.fsSegonsCamp.hidden = beat.actiu;
    el.fsCompassosCamp.hidden = !beat.actiu;
}

/** Una opcio per familia d'estils. */
function pintarEstils() {
    el.fsBeatEstil.replaceChildren(...Object.entries(FAMILIES).map(([id, { name }]) => {
        const boto = document.createElement('button');
        boto.className = 'opcio';
        boto.type = 'button';
        boto.dataset.estil = id;
        boto.setAttribute('role', 'radio');
        boto.setAttribute('aria-checked', 'false');
        const titol = document.createElement('span');
        titol.className = 'opcio__titol';
        titol.textContent = name;
        boto.append(titol);
        return boto;
    }));
}

/**
 * El que hi ha escrit al formulari. Els camps BUITS no s'hi posen, com a
 * llegirPersonalitzat de ui.js: mentre s'escriu un numero el camp passa per
 * buit, i el valor no ha de saltar al minim entremig.
 */
function llegirFormulari() {
    const dades = {
        pocConegudes: el.fsPocConegudes.value,
        accents: marquesAccents.valor(),
        compassos: el.fsCompassos.value,
    };
    if (el.fsRapers.value !== '') dades.rapers = el.fsRapers.value;
    if (el.fsPerTorn.value !== '') dades.perTorn = el.fsPerTorn.value;
    if (el.fsSegons.value !== '') dades.segons = el.fsSegons.value;
    if (el.fsSenseLimit.checked) dades.torns = Infinity;
    else if (el.fsNombre.value !== '') dades.torns = el.fsNombre.value;
    dades.beat = {
        actiu: el.fsBeat.checked,
        estil: opcionsEstil.valor(),
    };
    return dades;
}

/** Torna a llegir el formulari i diu quant durara i quantes paraules hi ha. */
async function refrescarAjustos() {
    const config = netejar({ ...estat.config, ...llegirFormulari() });
    estat.config = config;
    pintarRapersTriats(config);
    pintarRitmeTriat(config);
    pintarDurada(config);
    pintarMescla(config);

    try {
        const dades = await carregarParaules();
        // L'estat.config i no pas el config: mentre es baixaven, pot haver canviat.
        const { accents, pocConegudes } = estat.config;
        pintarRecompte(grupsDe(dades, accents, pocConegudes), estat.config);
    } catch (error) {
        // Sense paraules no hi ha res a comptar; el boto es queda actiu i, si de debo
        // no es poden baixar, ja ho dira l'avis.
        console.warn('No s\'han pogut baixar les paraules', error);
        el.fsRecompte.hidden = true;
        el.fsComencar.disabled = false;
    }
}

/** "1 h 5 min", "2 min 30 s", "45 s". */
function durada(total) {
    const hores = Math.floor(total / 3600);
    const minuts = Math.floor((total % 3600) / 60);
    const segons = total % 60;
    const trossos = [];
    if (hores) trossos.push(`${hores} h`);
    if (minuts) trossos.push(`${minuts} min`);
    if (segons || trossos.length === 0) trossos.push(`${segons} s`);
    return trossos.join(' ');
}

/** El que dura cada paraula, tal com s'ha triat: "15 s" o, amb beat, "4 compassos". */
function ritmeTriat({ segons, compassos, beat }) {
    if (!beat.actiu) return `${segons} s`;
    return `${compassos} ${compassos === 1 ? 'compàs' : 'compassos'}`;
}

/** El minim i el maxim de segons per paraula. Amb beat, el BPM no se sap fins que comença. */
function margeDeSegons({ segons, compassos, beat }) {
    if (!beat.actiu) return [segons, segons];
    const { min, max } = familyBpm(beat.estil);
    return [compassos * barSeconds(max), compassos * barSeconds(min)];
}

function pintarDurada(config) {
    const { torns, rapers, perTorn, beat } = config;
    const ritme = ritmeTriat(config);
    const [minim, maxim] = margeDeSegons(config);
    if (torns === Infinity) {
        const quan = document.createElement('strong');
        quan.textContent = "fins que l'aturis";
        const decimal = (n) => n.toLocaleString('ca-ES', { maximumFractionDigits: 1 });
        const enSegons = beat.actiu
            ? `: entre ${decimal(minim)} i ${decimal(maxim)} s, segons el beat`
            : '';
        el.fsDurada.replaceChildren(
            'La sessió durarà ', quan, ` (una paraula cada ${ritme}${enSegons})`);
        return;
    }
    const quantes = totalDeParaules(config);
    const total = document.createElement('strong');
    total.textContent = beat.actiu
        ? `entre ${durada(Math.round(minim * quantes))} i ${durada(Math.round(maxim * quantes))}`
        : durada(minim * quantes);
    const perRaper = rapers === 1
        ? ''
        : `${rapers} rapers × ${torns} ${torns === 1 ? 'torn' : 'torns'} × `;
    const paraules = rapers === 1 ? torns : perTorn;
    el.fsDurada.replaceChildren(
        'La sessió durarà ', total,
        ` (${perRaper}${paraules} ${paraules === 1 ? 'paraula' : 'paraules'} × ${ritme})`,
    );
}

/** El que diu el lliscador, en lletres. */
function pintarMescla({ pocConegudes }) {
    const text = `${pocConegudes} % de dificultat`;
    el.fsMescla.textContent = text;
    // Sense aixo, un lector de pantalla nomes llegiria el numero.
    el.fsPocConegudes.setAttribute('aria-valuetext', text);
}

/** Quantes paraules hi ha amb els filtres d'ara, i si n'hi haura prou. */
function pintarRecompte(grups, config) {
    const total = totalDeParaules(config);
    const repartiment = repartir(total, config.pocConegudes);
    const usats = grups.filter((_, i) => repartiment[i] > 0);
    const quantes = usats.reduce((suma, grup) => suma + grup.length, 0);

    const buit = usats.some((grup) => grup.length === 0);
    el.fsRecompte.hidden = false;
    el.fsComencar.disabled = buit;
    el.fsRecompte.classList.toggle('recompte--buit', buit);

    if (buit) {
        el.fsRecompte.textContent = 'Amb aquests filtres no hi ha cap paraula.';
        return;
    }
    // Repetir-ne no es cap error, pero s'ha de saber.
    const repetides = total !== Infinity && grups.some((grup, i) => repartiment[i] > grup.length);
    el.fsRecompte.textContent = `${numero(quantes)} paraules possibles`
        + (repetides ? '. En demanes tantes que alguna es repetirà' : '');
}

// ------------------------------------------------------------------- Sessio

async function comencarSessio() {
    if (iniciant) return;
    iniciant = true;
    try {
        await engegarSessio();
    } finally {
        iniciant = false;
    }
}

async function engegarSessio() {
    aturarSessio();
    el.fsAvis.hidden = true;

    const config = estat.config;
    desarAjustos(config);
    const { beat } = config;
    const triat = beat.actiu ? pickStyle(beat.estil, null, ultimEstil) : null;
    sessio.segons = triat ? config.compassos * barSeconds(triat.bpm) : config.segons;
    // Abans del primer await: fora del clic, el navegador no deixaria sonar res.
    if (triat) despertarAudio();

    try {
        const dades = await carregarParaules();
        sessio.config = config;
        // Una llavor nova a cada sessio, que no surtin sempre en el mateix ordre.
        sessio.paraules = tiraDeParaules(
            grupsDe(dades, config.accents, config.pocConegudes),
            repartir(totalDeParaules(config), config.pocConegudes),
            llavorNova());
        sessio.sortides = [];
    } catch (error) {
        console.error(error);
        el.fsAvis.textContent = "No s'han pogut baixar les paraules. Comprova la connexió i torna-ho a provar.";
        el.fsAvis.hidden = false;
        mostrarPantalla('ajustos');
        return;
    }

    // Abans del compte enrere i no pas amb la primera paraula: amb beat, el compte enrere
    // es la intro.
    if (triat) await engegarBeat(triat);
    sessio.avanc = beatActual ? AVANC * barSeconds(triat.bpm) : 0;
    sessio.propera = null;
    el.fsPropera.hidden = !beatActual;
    amagarPropera();

    pintarRapers();
    // Ja al compte enrere, que el primer sapiga que comenca.
    pintarTorn(0);
    pintarPunts(0);
    mostrarPantalla('generador');
    sessio.enMarxa = true;
    // Despres de l'enMarxa: si la sessio s'acaba abans que el navegador
    // contesti, mantenirPantallaEncesa ho veu i deixa anar el bloqueig.
    mantenirPantallaEncesa();
    sessio.compteVist = null;
    sessio.fet = 0;
    comencarPas(-1);
    // El temps de debo el marca instantFinal, no pas el nombre de tics (com a la
    // Partida de motor.js).
    clearInterval(sessio.temporitzador);
    sessio.temporitzador = setInterval(tic, TIC_MS);
}

/**
 * `inici` es quan comenca el pas. Quan el temps s'acaba sol, es l'instant en
 * que havia d'acabar l'anterior, i no pas ara: el tic arriba una mica
 * tard, i comptant des d'ara cada paraula duraria una mica mes i, en una sessio
 * de dues-centes, el retard s'aniria sumant.
 *
 * Pero nomes si el retard es petit. Si el navegador ha deixat la pagina
 * aturada una bona estona (un mobil que va just, una pestanya al fons abans
 * que arribi el visibilitychange), recuperar el compte voldria dir passar les
 * paraules seguents en un no res: val mes comencar des d'ara.
 *
 * Amb beat passa el mateix, pero comptat en compassos: se'n salten els que ja han
 * sonat, i la paraula s'acaba igualment amb el primer cop d'un compas.
 */
function comencarPas(pas, inici) {
    const ara = Date.now();
    sessio.pas = pas;
    sessio.durada = pas < 0 ? COMPTE_ENRERE : sessio.segons;
    if (beatActual) {
        const { bpm, barsIntro } = beatActual.info;
        const { compassos } = sessio.config;
        if (pas < 0) {
            sessio.compasFinal = barsIntro;
            sessio.durada = barsIntro * barSeconds(bpm);
        } else {
            sessio.compasFinal += compassos;
        }
        while (beatActual.secondsToBar(sessio.compasFinal) < 0) sessio.compasFinal += compassos;
    }
    sessio.instantFinal = (inici !== undefined && ara - inici < 1000 ? inici : ara)
        + sessio.durada * 1000;
    tic();
}

function tic() {
    if (!sessio.enMarxa || sessio.restantsEnPausa !== null) return;

    // Amb beat mana el rellotge de l'audio, que es el que se sent. Si esta aturat (el
    // navegador no l'ha deixat sonar, o una trucada l'ha interromput), es segueix amb el del
    // sistema: les paraules no s'han d'encallar mai per culpa del beat.
    const falten = beatActual ? beatActual.secondsToBar(sessio.compasFinal) : null;
    if (falten !== null) sessio.instantFinal = Date.now() + falten * 1000;

    const restants = Math.max(0, (sessio.instantFinal - Date.now()) / 1000);
    pintarRellotges(restants);

    if (sessio.pas < 0) {
        const cops = beatActual ? COPS_DE_LA_INTRO : COMPTE_ENRERE;
        const compte = Math.min(cops, Math.max(1, Math.ceil((restants / sessio.durada) * cops)));
        if (compte !== sessio.compteVist) {
            sessio.compteVist = compte;
            pintarCompteEnrere(compte);
        }
    }

    // La primera no s'avisa: entra de cop amb el beat, despres del 4, 3, 2, 1.
    const seguent = sessio.pas + 1;
    if (sessio.pas >= 0 && !sessio.propera && restants > 0 && restants <= sessio.avanc
        && seguent < totalDeParaules(sessio.config)) {
        sessio.propera = sessio.paraules.next().value;
        pintarPropera(sessio.propera, seguent);
    }

    if (restants <= 0) avancar(sessio.instantFinal);
}

/** S'ha acabat el temps del pas, i toca la paraula seguent. `inici`, el de comencarPas. */
function avancar(inici) {
    const seguent = sessio.pas + 1;
    if (seguent >= totalDeParaules(sessio.config)) {
        acabarSessio(true);
        return;
    }
    comptarPas(0);

    const paraula = sessio.propera ?? sessio.paraules.next().value;
    sessio.propera = null;
    amagarPropera();
    sessio.sortides.push(paraula);
    pintarParaula(paraula, seguent);
    comencarPas(seguent, inici);
}

function pausar() {
    if (!sessio.enMarxa || sessio.restantsEnPausa !== null) return;
    sessio.restantsEnPausa = Math.max(0, sessio.instantFinal - Date.now());
    pintarPausa(true);
    if (beatActual) beatActual.pause();
}

function continuar() {
    if (!sessio.enMarxa || sessio.restantsEnPausa === null) return;
    sessio.instantFinal = Date.now() + sessio.restantsEnPausa;
    sessio.restantsEnPausa = null;
    pintarPausa(false);
    if (beatActual) beatActual.resume();
    tic();
}

function alternarPausa() {
    if (sessio.restantsEnPausa === null) pausar();
    else continuar();
}

/** El boto d'aturar: si encara no ha sortit cap paraula, no hi ha res a resumir. */
function aturar() {
    if (sessio.sortides.length === 0) {
        aturarSessio();
        mostrarPantalla('ajustos');
        return;
    }
    acabarSessio(false);
}

function acabarSessio(completa) {
    // La paraula que hi havia a la pantalla tambe compta per al temps del final.
    comptarPas(quedavaAlPas());
    aturarSessio();
    pintarFi(completa);
    mostrarPantalla('fi');
}

function aturarSessio() {
    clearInterval(sessio.temporitzador);
    sessio.temporitzador = null;
    sessio.enMarxa = false;
    sessio.restantsEnPausa = null;
    delete document.body.dataset.color;
    pintarPausa(false);
    deixarAnarPantalla();
    aturarBeat();
}

// ---------------------------------------------------------------------- Beat

function carregarMotorBeat() {
    if (!motorBeat) {
        motorBeat = import('./beat-engine.js?v=dev').catch((error) => {
            // Que el proxim intent ho torni a provar: pot ser un tall de xarxa.
            motorBeat = null;
            throw error;
        });
    }
    return motorBeat;
}

/**
 * S'ha de cridar dins del clic: un context creat o represa fora d'un gest de l'usuari
 * es queda mut. El tipus "playback" es perque el commutador de silenci de l'iPhone no
 * s'hi endugui el beat, cosa que la Web Audio fa per defecte.
 */
function despertarAudio() {
    try {
        if (!contextBeat) {
            const Context = window.AudioContext || window.webkitAudioContext;
            contextBeat = new Context({ latencyHint: 'playback' });
            if (navigator.audioSession) navigator.audioSession.type = 'playback';
        }
        contextBeat.resume().catch(() => {});
    } catch (error) {
        console.warn('No s\'ha pogut preparar l\'audio: la sessio anira sense beat', error);
    }
}

/**
 * Una llavor nova a cada sessio. Si peta, beatActual es queda a null i les paraules van
 * al mateix ritme, sense so.
 */
async function engegarBeat(triat) {
    ultimEstil = triat.style;
    if (!contextBeat) return;
    try {
        const { createBeat } = await carregarMotorBeat();
        const seed = Math.floor(Math.random() * 2 ** 32);
        console.debug(`Beat: ${triat.style}, ${triat.bpm} BPM, llavor ${seed}`);
        const beat = createBeat({ ...triat, seed, context: contextBeat });
        beatActual = beat;
        beat.start();
        // Els sons es fan mentre corre la sessio, i tambe poden petar.
        beat.ready.catch((error) => {
            console.warn('No s\'han pogut fer els sons del beat', error);
            beat.kill();
            if (beatActual === beat) beatActual = null;
        });
    } catch (error) {
        console.warn('No s\'ha pogut engegar el beat', error);
    }
}

/** Musicalment si encara sona; si la sessio estava en pausa, ja no sona i s'acaba. */
function aturarBeat() {
    if (!beatActual) return;
    beatActual.stop({ fade: true });
    beatActual = null;
}

// --------------------------------------------------------- Pantalla encesa

// Al mobil, la pantalla s'apagaria enmig de la sessio: ningu no la toca,
// perque qui improvisa te les mans ocupades. On el navegador no ho sap fer
// (o no ho deixa, amb la bateria baixa), no passa res: es continua igual.
let bloqueigPantalla = null;

// El navegador contesta tard: la peticio d'abans de la sessio que s'acaba no
// pot quedar-se amb el bloqueig. Cada peticio porta un numero i deixarAnar
// l'avanca, de manera que les que encara volten ho saben quan arriben.
let peticioBloqueig = 0;

async function mantenirPantallaEncesa() {
    if (!('wakeLock' in navigator)) return;
    const meva = ++peticioBloqueig;
    try {
        const bloqueig = await navigator.wakeLock.request('screen');
        if (meva !== peticioBloqueig || !sessio.enMarxa) {
            bloqueig.release().catch(() => {});
            return;
        }
        // Un d'anterior ja el deixa anar, si en quedava (en tornar a la
        // pestanya, el navegador ja havia treta el seu).
        deixarAnarPantalla();
        bloqueigPantalla = bloqueig;
    } catch (error) {
        bloqueigPantalla = null;
    }
}

function deixarAnarPantalla() {
    peticioBloqueig++;
    if (!bloqueigPantalla) return;
    bloqueigPantalla.release().catch(() => {});
    bloqueigPantalla = null;
}

// ------------------------------------------------------------------ Pintar

/** Torna a engegar l'animacio d'entrada, encara que la paraula ja la tingues. */
function destacar(element) {
    element.classList.remove('objectiu--nova');
    void element.offsetWidth;
    element.classList.add('objectiu--nova');
}

/** "3/12" amb un nombre de paraules, i "3" sense limit. */
function pintarComptador(quantes) {
    const total = totalDeParaules(sessio.config);
    el.fsComptador.textContent = total === Infinity ? String(quantes) : `${quantes}/${total}`;
}

/** El primer raper sempre es el rosa de la casa; els altres, a sorts. */
function repartirColors() {
    sessio.colors = [1, ...barrejar([2, 3, 4, 5, 6, 7, 8], llavorNova())];
}

/** La fila amb tots els rapers, en l'ordre en que els toca. Amb un de sol, no surt. */
function pintarRapers() {
    const { config } = sessio;
    el.fsTorns.hidden = config.rapers === 1;
    el.fsTorns.replaceChildren(...Array.from({ length: config.rapers }, (_, raper) => {
        const fila = document.createElement('li');
        fila.textContent = nomDeRaper(raper);
        fila.dataset.color = String(sessio.colors[raper]);
        return fila;
    }));
    el.fsPunts.hidden = config.rapers === 1 || config.perTorn === 1;
    el.fsPunts.replaceChildren(...Array.from(
        { length: config.perTorn }, () => document.createElement('span')));
}

/**
 * Destaca qui fa la paraula d'aquesta posicio, i pinta tota la pagina del seu
 * color. Amb un raper de sol no hi ha cap color a canviar.
 */
function pintarTorn(posicio) {
    const actiu = raperDe(posicio, sessio.config);
    if (sessio.config.rapers > 1) document.body.dataset.color = String(sessio.colors[actiu]);
    [...el.fsTorns.children].forEach((fila, raper) => {
        if (raper === actiu) fila.setAttribute('aria-current', 'true');
        else fila.removeAttribute('aria-current');
    });
}

/** Els punts plens son les paraules del torn que ja porta, comptant la d'ara; els buits, les que falten. */
function pintarPunts(portades) {
    [...el.fsPunts.children].forEach((punt, i) => {
        punt.classList.toggle('punt--ple', i < portades);
        punt.classList.toggle('punt--ara', i === portades - 1);
    });
    el.fsPunts.setAttribute('aria-label',
                            `${portades} de ${sessio.config.perTorn} paraules del torn`);
}

function pintarCompteEnrere(compte) {
    el.fsEtiqueta.textContent = "Prepara't";
    el.fsParaula.textContent = String(compte);
    el.fsParaula.style.setProperty('--lletres', '1');
    el.fsParaula.classList.add('objectiu--compte');
    el.fsRimes.hidden = true;
    pintarComptador(0);
    destacar(el.fsParaula);
}

/**
 * La paraula i, a sota, quantes n'hi rimen i amb quina terminacio, com a
 * pintarObjectiu de ui.js: «Hi ha 45 paraules que rimen amb \aðə\».
 */
function pintarParaula({ paraula, clau, rimes }, posicio) {
    const { config } = sessio;
    pintarTorn(posicio);
    pintarPunts((posicio % config.perTorn) + 1);
    el.fsEtiqueta.textContent = 'Rima amb';
    el.fsParaula.textContent = paraula;
    // Perque les llargues s'encongeixin en comptes de partir-se (vegeu
    // .objectiu--freestyle a freestyle.scss).
    el.fsParaula.style.setProperty('--lletres', String(paraula.length));
    el.fsParaula.classList.remove('objectiu--compte');
    destacar(el.fsParaula);

    const compte = document.createElement('strong');
    compte.textContent = rimes === 0 ? 'cap' : numero(rimes);
    // La transcripcio va a part perque no surti en negreta (vegeu .objectiu__terminacio
    // a freestyle.scss).
    const transcripcio = document.createElement('span');
    transcripcio.className = 'objectiu__terminacio';
    transcripcio.textContent = `\\${clau}\\`;
    const quantes = {
        0: 'paraula que rimi',
        1: 'paraula que rima',
    }[rimes] ?? 'paraules que rimen consonantment';
    el.fsRimes.replaceChildren(
        rimes === 0 ? 'No hi ha ' : 'Hi ha ', compte, ` ${quantes} amb `, transcripcio);
    el.fsRimes.hidden = false;

    // Per als lectors de pantalla, que anuncien nomes aixo: a qui li toca, la paraula i
    // quantes hi rimen. El 3, 2, 1 i el rellotge canvien cada segon i no s'han de llegir.
    const torn = config.rapers === 1 ? '' : `${nomDeRaper(raperDe(posicio, config))}. `;
    el.fsLocutor.textContent = `${torn}${paraula}: ${compte.textContent} ${quantes}`;
    pintarComptador(posicio + 1);
}

/**
 * Amb beat, la paraula que ve, en petit: «Després: glacera». Si passa el micro, diu de qui es i
 * es pinta del seu color.
 */
function pintarPropera({ paraula }, posicio) {
    const { config, colors } = sessio;
    const raper = raperDe(posicio, config);
    const passa = raper !== raperDe(posicio - 1, config);
    const rotul = passa ? `Després, ${nomDeRaper(raper)}` : 'Després';
    el.fsProperaRotul.textContent = rotul;
    el.fsProperaParaula.textContent = paraula;
    el.fsProperaParaula.style.setProperty('--lletres', String(paraula.length));
    if (passa) el.fsPropera.dataset.color = String(colors[raper]);
    else delete el.fsPropera.dataset.color;
    el.fsPropera.classList.add('propera--visible');
    el.fsLocutor.textContent = `${rotul}: ${paraula}`;
}

function amagarPropera() {
    el.fsPropera.classList.remove('propera--visible');
}

/**
 * Els dos rellotges. La caixa del mig (i la barra) diu quants segons falten
 * perque canvii la paraula, tambe durant el 3, 2, 1. La de la dreta, quanta
 * estona fa que improvises: sense les pauses ni el compte enrere. Va amb floor i no pas amb el ceil de
 * formatarTemps, que comptant endavant faria sortir l'1 de seguida.
 */
function pintarRellotges(restants) {
    const { pas, durada: duradaDelPas } = sessio;
    el.fsBarra.style.width = `${Math.max(0, Math.min(100, (restants / duradaDelPas) * 100))}%`;
    el.fsSeguent.textContent = formatarTemps(restants);

    const alerta = pas >= 0 && restants <= Math.min(3, duradaDelPas / 3);
    el.fsBarra.classList.toggle('barra-temps__interior--alerta', alerta);
    el.fsSeguent.classList.toggle('marcador__valor--alerta', alerta);

    const fet = pas < 0 ? 0 : sessio.fet / 1000 + (duradaDelPas - restants);
    el.fsTemps.textContent = formatarTemps(Math.floor(fet));
}

/**
 * Suma a sessio.fet el que ha durat la paraula que hi ha a la pantalla: tota,
 * si el temps s'ha acabat sol, i un tros si s'ha aturat la sessio. `quedava` son els ms que li faltaven; en pausa, els que s'hi van
 * desar.
 */
function comptarPas(quedava) {
    if (sessio.pas >= 0) sessio.fet += sessio.durada * 1000 - quedava;
}

function quedavaAlPas() {
    return sessio.restantsEnPausa !== null
        ? sessio.restantsEnPausa
        : Math.max(0, sessio.instantFinal - Date.now());
}

/**
 * En pausa no es veu la paraula: la pausa es per respirar, no per anar-hi pensant amb avantatge.
 */
function pintarPausa(enPausa) {
    // Sense aria-pressed: el text ja diu que fara el boto, i amb tots dos un
    // lector de pantalla llegiria "Continua, premut".
    el.fsPausa.textContent = enPausa ? 'Continua' : 'Pausa';
    el.fsPausaRotul.hidden = !enPausa;
    el.pantallaGenerador.classList.toggle('generador--pausa', enPausa);
}

/**
 * El ritme que has fet de debo. sessio.fet ja compta cada paraula pel que hi
 * has estat: l'ultima d'una sessio aturada, nomes el que va durar. Per tant la
 * mitjana es la de l'estona que has improvisat, i si la sessio ha arribat al
 * final surt exactament el ritme triat, que es el que es diu sense "de mitjana".
 */
function ritmeReal(quantes, config) {
    if (quantes === 0) return '';
    const mitjana = Math.round(sessio.fet / 1000 / quantes);
    return mitjana === Math.round(sessio.segons)
        ? `, una cada ${ritmeTriat(config)}`
        : `, de mitjana una cada ${mitjana} s`;
}

function pintarFi(completa) {
    const { sortides, config } = sessio;
    const quantes = sortides.length;

    el.fsFiTitol.textContent = completa ? "S'ha acabat!" : 'Sessió aturada';
    el.fsFiTotal.textContent = numero(quantes);
    el.fsFiText.textContent = `${quantes === 1 ? 'paraula' : 'paraules'} en `
        + `${durada(Math.round(sessio.fet / 1000))}${ritmeReal(quantes, config)}`;

    // Cada paraula, sencera, es un enllac al cercador amb totes les seves rimes, en una
    // pestanya nova perque no es perdi la llista (vegeu enllacDeRimes a ui.js). Sense
    // dialecte, que el cercador ja sap quin fa servir cadascu.
    el.fsFiLlista.replaceChildren(...sortides.map(({ paraula }) => {
        const fila = document.createElement('li');
        fila.append(ui.enllacDeRimes(paraula, { objectiu: paraula, dificultat: 'dificil' }));
        return fila;
    }));
}
