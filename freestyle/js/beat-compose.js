// La composicio: d'un estil i una llavor en surt, compas a compas, la llista de
// notes i cops que ha de sonar. Aqui no hi ha res d'audio: beat-engine.js rep els
// esdeveniments i els converteix en so.
//
// LA MATEIXA LLAVOR DONA LA MATEIXA MUSICA, compas a compas, que es el que permet
// tornar a sentir un beat que sonava estrany. Cada proposit te el seu generador
// (vegeu `rngFor`): si la melodia i la bateria tiressin del mateix, afegir una nota
// canviaria tots els cops que venen despres.
//
// LA FORMA. Una intro curta i despues cicles de blocs de 8 compassos: dos versos, una
// tornada, dos versos, una tornada i un break. A cada bloc canvia una sola cosa i no
// es desfa, que es "mutation over generations" [38]: canviar un element cada 4 o 8
// compassos [28], sense tornar mai exactament al mateix lloc. Per aixo una sessio
// sense limit es pot aguantar uns quants minuts.
//
// Les etiquetes [n] son les fonts de docs/beat-research.md.

import { mulberry32, deriveSeed } from './beat-synth.js?v=dev';

const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
};

const DEGREES = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };

const QUALITIES = {
    M: [0, 4, 7],
    m: [0, 3, 7],
    5: [0, 7],
    7: [0, 4, 7, 10],
    m6: [0, 3, 7, 9],
    m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11],
    9: [0, 4, 7, 10, 14],
    m9: [0, 3, 7, 10, 14],
    maj9: [0, 4, 7, 11, 14],
    m11: [0, 3, 7, 10, 14, 17],
    13: [0, 4, 7, 10, 14, 21],
    '7#9': [0, 4, 7, 10, 15],
};

// Quines notes de l'acord es queden quan no hi caben totes: primer les que diuen de
// quin acord es tracta (tercera i setena) i la fonamental, i la quinta quasi l'ultima.
const PRIORITY = [1, 3, 0, 4, 2, 5];
const PRIORITY_ROOTLESS = [1, 3, 4, 2, 5, 0];

// Les seccions, si l'estil no diu res mes. La percussio arriba al segon vers i la
// melodia es guarda per a la tornada: el que rima ha de tenir lloc al vers.
const SECTIONS = {
    intro: { drums: 'none', chords: true },
    verse: { drums: 'full', bass: true, chords: true },
    verse2: { drums: 'full', perc: true, bass: true, chords: true, counter: true },
    hook: { drums: 'full', perc: true, bass: true, chords: true, pad: true, lead: true },
    hook2: { drums: 'full', perc: true, bass: true, chords: true, pad: true, lead: true, counter: true },
    break: { drums: 'thin', chords: true, pad: true },
};

// Quant puja la musica a la tornada. [J]
const HOOK_LIFT_DB = 3;

const PERC_VOICES = new Set(['perc', 'sleigh', 'shaker', 'cowbell', 'timbale', 'conga', 'guiro']);
const THIN_VOICES = new Set(['hat', 'ohat', 'shaker', 'rim']);

const mod = (n, m) => ((n % m) + m) % m;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function parseChord(token) {
    const [grau, qualitat] = token.split(':');
    const baixat = grau.startsWith('b');
    const root = DEGREES[grau.replace(/^b/, '').toLowerCase()] - (baixat ? 1 : 0);
    const tones = QUALITIES[qualitat];
    if (tones === undefined || Number.isNaN(root)) throw new Error(`Acord desconegut: ${token}`);
    return { root, tones, token };
}

const drumCache = new Map();

/** Un patro de bateria com a llista de { step, vel }. Vegeu el format a beat-styles.js. */
function parseDrums(text) {
    let fet = drumCache.get(text);
    if (fet) return fet;
    fet = [];
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '.') continue;
        if (c >= '1' && c <= '9') {
            fet.push({ step: i, vel: Number(c) / 9 });
            continue;
        }
        // Els rodolons pugen de forca: sonen a una ma que s'accelera.
        const roll = { d: [2, 0.5], q: [4, 0.25], t: [3, 1 / 3], T: [3, 2 / 3] }[c];
        if (!roll) throw new Error(`Patro de bateria: "${c}" a ${text}`);
        const [quants, pas] = roll;
        for (let k = 0; k < quants; k++) {
            fet.push({ step: i + k * pas, vel: 0.5 + (0.35 * k) / (quants - 1) });
        }
    }
    drumCache.set(text, fet);
    return fet;
}

/** Els patrons amb durada: { step, len, token, vel }, amb `-` allargant la nota. */
function parseHold(text) {
    const notes = [];
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '.') continue;
        if (c === '-') {
            if (notes.length) notes[notes.length - 1].len += 1;
            continue;
        }
        notes.push({ step: i, len: 1, token: c, vel: c >= '1' && c <= '9' ? Number(c) / 9 : 0.8 });
    }
    return notes;
}

/** El tros d'un patro de 16 o 32 passos que toca a aquest compas. */
function barSlice(text, bar) {
    if (text.length <= 16) return text;
    const compassos = Math.floor(text.length / 16);
    const i = mod(bar, compassos);
    return text.slice(i * 16, i * 16 + 16);
}

/**
 * @param {object} p
 * @param {object} p.style   un dels STYLES
 * @param {number} p.bpm
 * @param {number} p.seed
 * @returns {{ next: Function, finale: Function, info: object, stepDur: number }}
 */
export function createComposer({ style, bpm, seed }) {
    const rngFor = (nom) => mulberry32(deriveSeed(seed, nom));
    const pick = (rng, llista) => llista[Math.floor(rng() * llista.length)];

    const rngForm = rngFor('forma');
    const rngMut = rngFor('mutacio');
    const rngHum = rngFor('huma');
    const rngMel = rngFor('melodia');
    const rngFigura = rngFor('figura');

    const stepDur = 60 / bpm / 4;
    const barDur = stepDur * 16;
    const { groove, harmony, parts } = style;
    const arrangement = { fillProb: 0.8, dropProb: 0.3, ...style.arrangement };
    const scale = SCALES[harmony.mode];

    const rngKey = rngFor('tonalitat');
    // La tonica, de do3 a si3. Cada part la porta al seu registre amb `center`.
    const tonic = 48 + pick(rngKey, harmony.keys);

    // Dues progressions diferents, una per al vers i una per a la tornada; la tercera,
    // si n'hi ha, entra als cicles seguents perque hi hagi harmonia nova.
    const baralla = harmony.progressions.slice();
    for (let i = baralla.length - 1; i > 0; i--) {
        const j = Math.floor(rngKey() * (i + 1));
        [baralla[i], baralla[j]] = [baralla[j], baralla[i]];
    }
    const progressions = baralla.map((p) => ({ each: p.each, chords: p.chords.map(parseChord) }));

    // El mapa de microtiming: es tria una sola vegada i es repeteix a cada compas,
    // perque les desviacions d'en Dilla son fixes [9] i les aleatories no fan res [8].
    const rngMap = rngFor('microtiming');
    const stepMap = {};
    for (const [veu, ms] of Object.entries(groove.stepMs || {})) {
        stepMap[veu] = Array.from({ length: 16 }, () => (rngMap() * 2 - 1) * ms);
    }

    /** Segons des de l'inici del compas. Pot ser negatiu: una veu que s'avanca. */
    function timeOf(step, veu) {
        const swing = (groove.swing[veu] ?? groove.swing.default);
        const retard = 2 * swing - 1;   // Linn: 50 % recte, 66 % tresillo [8]
        const s = Math.floor(step);
        const a = s + (s % 2 === 1 ? retard : 0);
        const b = s + 1 + ((s + 1) % 2 === 1 ? retard : 0);
        const pos = a + (b - a) * (step - s);
        const ms = ((groove.offsetMs || {})[veu] || 0)
            + (stepMap[veu] ? stepMap[veu][mod(s, 16)] : 0)
            + (rngHum() * 2 - 1) * (groove.jitterMs || 0);
        return pos * stepDur + ms / 1000;
    }

    function humanVel(vel) {
        return clamp(vel * (1 + (rngHum() * 2 - 1) * (groove.velJitter || 0)), 0.05, 1);
    }

    // ---------------------------------------------------------- Forma i mutacions

    const barsIntro = clamp(Math.round(3 / barDur), 1, 2);

    function* formGenerator() {
        // Uns 3 segons, perque es el compte enrere: la primera paraula entra amb el primer
        // cop del vers (vegeu comencarPas a freestyle.js).
        for (let i = 0; i < barsIntro; i++) {
            yield { section: 'intro', i, n: barsIntro, cycle: 0, next: 'verse' };
        }
        for (let cycle = 0; ; cycle++) {
            const blocs = [['verse', 8], ['verse2', 8], ['hook', 8], ['verse', 8], ['verse2', 8], ['hook2', 8], ['break', 4]];
            for (let b = 0; b < blocs.length; b++) {
                const [section, n] = blocs[b];
                const next = blocs[b + 1] ? blocs[b + 1][0] : 'verse';
                for (let i = 0; i < n; i++) yield { section, i, n, cycle, next };
            }
        }
    }
    const form = formGenerator();

    // L'arranjament, per a tota la sessio: quines parts no sonen mai, si els acords es
    // toquen en bloc o arpegiats i si el contracant respon o arpegia. Amb el seu
    // generador, i sempre les mateixes cinc tirades.
    const rngArr = rngFor('arranjament');
    const sorteja = (p) => rngArr() < (p || 0);
    const opcionals = arrangement.optional || {};
    const fora = { lead: sorteja(opcionals.lead), pad: sorteja(opcionals.pad), counter: sorteja(opcionals.counter) };
    // La tornada ha de pujar: sense lead ni contracant no tindria res a sobre.
    if (fora.lead && fora.counter) fora.counter = false;
    const arpegia = sorteja(parts.chords.arpProb) && !parts.chords.sustained && len(parts.chords.arps) > 0;
    const counterArp = sorteja(0.5);
    const counterKind = parts.counter?.rhythms && parts.counter?.patterns
        ? (counterArp ? 'arp' : 'answer')
        : parts.counter?.kind;
    // Els ritmes d'acords que es fan servir: els de bloc o els arpegis.
    const compList = arpegia ? parts.chords.arps : parts.chords.rhythms;

    const sections = {};
    for (const [nom, sec] of Object.entries({ ...SECTIONS, ...(style.sections || {}) })) {
        sections[nom] = { ...sec };
        for (const part of ['lead', 'pad', 'counter']) if (fora[part]) sections[nom][part] = false;
        // Sense lead, el contracant entra a les tornades.
        if (fora.lead && nom.startsWith('hook')) sections[nom].counter = true;
    }

    // L'estat que muta. La llavor tria per on es comenca de cada llista, amb un
    // generador propi i sempre cinc tirades, perque una llista nova no mogui les altres.
    // Despres, cada bloc en canvia un sol element.
    const rngInici = rngFor('inici');
    const tria = (llista) => Math.floor(rngInici() * Math.max(1, len(llista)));
    const groove0 = tria(style.grooves);
    // El baix, d'entre els que encaixen amb el groove: primer el groove, despres ell.
    const baixos = (parts.bass.patterns || []).map((e, i) => i).filter((i) => fits(i, groove0));
    const inici = {
        groove: groove0,
        comp: tria(compList),
        bass: baixos[tria(baixos)] ?? 0,
        figure: tria(parts.bass.figures),
        arp: tria(parts.counter?.patterns),
    };
    const gen = {
        ...inici,
        shift: 0,
        progVerse: 0, progHook: progressions.length > 1 ? 1 : 0,
        motif: null, motifB: null, answer: null,
    };
    let lastMutation = '';
    let previousSection = '';

    function len(llista) {
        return llista ? llista.length : 0;
    }

    /** Si la linia de baix `i` encaixa amb el groove `g`. Un text encaixa amb tots. */
    function fits(i, g) {
        const e = parts.bass.patterns?.[i];
        return !e?.grooves || e.grooves.includes(g);
    }

    /** La primera linia de baix des de `i` que encaixa amb el groove `g`. */
    function bassFor(i, g) {
        const n = len(parts.bass.patterns);
        for (let k = 0; k < n; k++) if (fits(mod(i + k, n), g)) return mod(i + k, n);
        return i;
    }

    function mutate(cycle) {
        const opcions = [];
        if (len(style.grooves) > 1) opcions.push('groove');
        if (len(compList) > 1) opcions.push('comp');
        if (len(parts.bass.patterns) > 1) opcions.push('bass');
        if (parts.bass.figures) opcions.push('figure');
        // El que no sona no muta: seria un bloc sense cap canvi.
        if (parts.lead && !fora.lead) opcions.push('motif');
        if (counterKind === 'arp' && !fora.counter && len(parts.counter.patterns) > 1) opcions.push('arp');
        const possibles = opcions.filter((o) => o !== lastMutation);
        const quina = pick(rngMut, possibles.length ? possibles : opcions);
        lastMutation = quina;
        switch (quina) {
            case 'groove':
                gen.groove = (gen.groove + 1) % style.grooves.length;
                // Si el baix d'ara no hi encaixa, el seguent que si.
                gen.bass = bassFor(gen.bass, gen.groove);
                break;
            case 'comp': gen.comp = (gen.comp + 1) % compList.length; break;
            case 'bass': gen.bass = bassFor(gen.bass + 1, gen.groove); break;
            case 'figure': {
                // La figura seguent, o la mateixa desplacada. El pas surt de rngMut com
                // sempre, encara que no s'usi, perque no es desplacin les mutacions.
                const pas = 1 + Math.floor(rngMut() * 3);
                if (rngFigura() < 0.5) {
                    gen.figure = (gen.figure + 1) % parts.bass.figures.length;
                    gen.shift = 0;
                } else gen.shift += pas;
                break;
            }
            case 'arp': gen.arp = (gen.arp + 1) % parts.counter.patterns.length; break;
            // La variacio d'ara es el motiu de la generacio seguent: els canvis s'acumulen
            // i no es desfan [38].
            case 'motif':
                gen.motif = gen.motifB;
                gen.motifB = mutateMotif(gen.motif, rngMut);
                break;
            default: break;
        }
        // Passats dos cicles, harmonia nova: es el canvi mes gros que hi ha, i per aixo
        // no en surt cap abans.
        if (cycle >= 2 && progressions.length > 2) {
            gen.progVerse = (cycle - 1) % progressions.length;
            gen.progHook = cycle % progressions.length;
        }
    }

    // ---------------------------------------------------------------- Harmonia

    function chordAt(prog, bar, step) {
        const posicio = bar + step / 16;
        return prog.chords[mod(Math.floor(posicio / prog.each), prog.chords.length)];
    }

    /** La nota de `pc` mes propera a `centre`. */
    function nearest(pc, centre) {
        return centre + mod(pc - centre + 6, 12) - 6;
    }

    let prevVoicing = null;

    function voice(chord, part) {
        const size = part.size || 3;
        // Els pads no porten marge propi: tenen el seu registre al voltant de `center`.
        const [baix, dalt] = part.range || [part.center - 14, part.center + 14];
        const prioritat = part.rootless ? PRIORITY_ROOTLESS : PRIORITY;
        const triades = prioritat
            .filter((i) => i < chord.tones.length)
            .slice(0, size)
            .map((i) => chord.tones[i]);
        // Un acord amb menys notes que dits: es dobla la fonamental a l'octava.
        while (triades.length < size) triades.push(triades[triades.length % chord.tones.length] + 12);

        const centre = part.center;
        const ordenades = triades
            .map((t) => mod(tonic + chord.root + t, 12))
            .sort((a, b) => mod(a - centre, 12) - mod(b - centre, 12));
        let notes = ordenades.map((pc, i) => nearest(pc, centre - 4 + i * 4));
        notes = [...new Set(notes)].sort((a, b) => a - b);

        // Conduccio de veus: cada nota es queda a l'octava que es mou menys.
        if (prevVoicing && prevVoicing.length) {
            notes = notes.map((n) => {
                const alProp = prevVoicing.reduce((m, p) => (Math.abs(p - n) < Math.abs(m - n) ? p : m), prevVoicing[0]);
                if (n - alProp > 7 && n - 12 >= baix) return n - 12;
                if (alProp - n > 7 && n + 12 <= dalt) return n + 12;
                return n;
            });
            notes = [...new Set(notes)].sort((a, b) => a - b);
        }
        // Dos semitons avall del minim fan fang: millor una octava amunt.
        notes = notes.map((n) => (n < baix ? n + 12 : n > dalt ? n - 12 : n));
        prevVoicing = notes;
        return notes;
    }

    function fitRange(midi, part) {
        let m = midi;
        while (m < part.range[0]) m += 12;
        while (m > part.range[1]) m -= 12;
        return m;
    }

    // ---------------------------------------------------------------- Melodia

    /** Grau d'escala (pot ser negatiu o passar de l'octava) a nota, des de `base`. */
    function degreeToMidi(deg, base) {
        const octava = Math.floor(deg / scale.length);
        return base + scale[mod(deg, scale.length)] + octava * 12;
    }

    /**
     * Un motiu nou: el ritme surt de l'estil, i les notes d'una forma que hi ha a
     * l'estil o d'un passeig per l'escala. S'acaba sempre en una nota estable.
     */
    function makeMotif(part, rng) {
        const ritme = pick(rng, part.rhythms);
        const notes = parseHold(ritme);
        const forma = part.shapes ? pick(rng, part.shapes) : null;
        let grau = pick(rng, [0, 2, 4]);
        return notes.map((n, i) => {
            if (forma) grau = forma[i % forma.length];
            else if (i > 0) {
                const salt = pick(rng, [-2, -1, -1, 1, 1, 2, 2, 3, -3]);
                grau = clamp(grau + salt, -3, 9);
            }
            if (!forma && i === notes.length - 1) grau = [0, 2, 4, 7].reduce((m, g) => (Math.abs(g - grau) < Math.abs(m - grau) ? g : m), 0);
            return { ...n, deg: grau };
        });
    }

    /** Una generacio nova: un sol canvi, com a [38]. */
    function mutateMotif(motif, rng) {
        if (!motif || motif.length < 2) return motif;
        const nou = motif.map((n) => ({ ...n }));
        const i = 1 + Math.floor(rng() * (nou.length - 1));
        if (rng() < 0.6) nou[i].deg += pick(rng, [-2, -1, 1, 2]);
        else nou[i].vel *= 0.7;
        return nou;
    }

    function realizeMotif(motif, part, partName, bar, prog, events) {
        const compassos = part.bars || 2;
        const mirall = mod(bar, compassos);
        const base = nearest(tonic, part.center - 3);
        for (const n of motif) {
            if (Math.floor(n.step / 16) !== mirall) continue;
            const step = n.step % 16;
            const acord = chordAt(prog, bar, step);
            let midi = degreeToMidi(n.deg, base);
            // Els temps forts, sobre una nota de l'acord: es el que fa que una melodia
            // generada no soni a nota equivocada.
            if (step % 8 === 0 && !part.shapes) {
                const pcs = acord.tones.map((t) => mod(tonic + acord.root + t, 12));
                for (let d = 0; d <= 3; d++) {
                    if (pcs.includes(mod(midi + d, 12))) { midi += d; break; }
                    if (pcs.includes(mod(midi - d, 12))) { midi -= d; break; }
                }
            }
            midi = fitRange(midi, part);
            events.push({
                t: timeOf(step, partName),
                type: part.mono ? 'lead' : 'note',
                part: partName,
                midi,
                dur: n.len * stepDur,
                vel: humanVel((part.vel ?? 0.8) * n.vel),
            });
        }
    }

    // ---------------------------------------------------------------- Bateria

    function drums(pos, sec, events) {
        if (sec.drums === 'none') return { kicks: [], tall: 16 };
        const g = style.grooves[gen.groove];
        const parell = pos.i % 2;
        const ultim = pos.i === pos.n - 1;
        const capATornada = ultim && pos.next.startsWith('hook');

        let fill = null;
        let tall = 16;   // A partir d'aquest pas, cap bombo
        if (sec.drums === 'full') {
            if (capATornada && rngForm() < arrangement.dropProb) {
                // El silenci abans de la tornada. Treure el bombo diu mes que un redoble.
                tall = pick(rngForm, [8, 12]);
            } else if (ultim && rngForm() < arrangement.fillProb) {
                fill = pick(rngForm, style.fills);
            } else if (pos.i % 4 === 3 && rngForm() < 0.3) {
                fill = style.fills[style.fills.length - 1];
            }
        }
        // De tant en tant cau un compas sencer de bombos i baix, enmig d'un bloc.
        const compasBuit = sec.drums === 'full' && pos.i % 8 === 5 && rngForm() < arrangement.dropProb * 0.35;

        const kicks = [];
        const veus = new Set([...Object.keys(g), ...(fill ? Object.keys(fill) : [])]);
        veus.delete('from');
        for (const veu of veus) {
            if (!style.kit[veu]) continue;
            if (sec.drums === 'thin' && !THIN_VOICES.has(veu)) continue;
            if (PERC_VOICES.has(veu) && !sec.perc && sec.drums === 'full') continue;

            const patro = g[veu] ? g[veu][parell % g[veu].length] : '................';
            let cops = parseDrums(patro);
            if (fill) {
                cops = cops.filter((c) => c.step < fill.from);
                if (fill[veu]) cops = cops.concat(parseDrums(fill[veu]).filter((c) => c.step >= fill.from));
            }
            for (const c of cops) {
                if (veu === 'kick' && (c.step >= tall || compasBuit)) continue;
                if ((veu === 'snare' || veu === 'clap') && c.step > tall) continue;
                events.push({ t: timeOf(c.step, veu), type: 'hit', voice: veu, vel: humanVel(c.vel) });
                if (veu === 'kick') kicks.push(c.step);
            }
        }
        return { kicks: kicks.sort((a, b) => a - b), tall: compasBuit ? 0 : tall };
    }

    // ------------------------------------------------------------------- Baix

    function bassRoot(acord, part) {
        return nearest(tonic + acord.root, part.center);
    }

    function bassMidi(token, acord, seguent, part) {
        const root = bassRoot(acord, part);
        const t = acord.tones;
        switch (token.toLowerCase()) {
            case 'r': return root;
            case 'o': return root + 12;
            case 'l': return root - 12;
            case 'f': return root + (t.includes(6) ? 6 : 7);
            case 's': return root + (t.includes(11) ? 11 : t.includes(10) ? 10 : 12);
            case 't': return root + (t.includes(3) ? 3 : 4);
            case 'n': return bassRoot(seguent, part);
            case 'a': return bassRoot(seguent, part) - 1;
            default: return root;
        }
    }

    function bass(pos, prog, ritme, events) {
        const part = parts.bass;
        const notes = [];

        if (part.kind === 'follow') {
            // L'808 segueix els bombos [28], i la figura decideix quina nota fa cada cop.
            // Sense bombos, no hi ha baix: el silenci tambe es part del groove.
            const cops = ritme.kicks || [];
            cops.forEach((step, j) => {
                const seguentCop = cops[j + 1] ?? 16;
                const figura = part.figures[gen.figure];
                const token = figura[(gen.shift + j) % figura.length];
                const acord = chordAt(prog, pos.i, step);
                const seguent = chordAt(prog, pos.i + 1, 0);
                notes.push({ step, len: Math.min(seguentCop - step, part.maxSteps || 16), token, acord, seguent, vel: 0.9 });
            });
        } else {
            const entrada = part.patterns[gen.bass];
            const text = barSlice(entrada.text ?? entrada, pos.i);
            for (const n of parseHold(text)) {
                if (n.step >= (ritme.tall ?? 16)) continue;
                notes.push({
                    ...n,
                    acord: chordAt(prog, pos.i, n.step),
                    seguent: chordAt(prog, pos.i + 1, 0),
                    vel: n.step % 8 === 0 ? 0.92 : 0.78,
                });
            }
        }

        const glide = part.glide || 0;
        let actual = null;
        for (let j = 0; j < notes.length; j++) {
            const n = notes[j];
            const midi = fitRange(bassMidi(n.token, n.acord, n.seguent, part), part);
            const t = timeOf(n.step, 'bass');
            const dur = n.len * stepDur;
            // Una nota nomes llisca si encara sona l'anterior: si no se solapen, no hi
            // ha glide [15]. La majuscula ho demana, i `slide` en sorteja de mes [28].
            const demanat = n.token !== n.token.toLowerCase();
            const sorteig = part.slide && j > 0 && rngForm() < part.slide;
            if (actual && glide > 0 && (demanat || sorteig) && actual.lastMidi !== midi) {
                actual.slides.push({ t, midi });
                actual.dur = t + dur - actual.t;
                actual.lastMidi = midi;
                continue;
            }
            actual = { t, type: 'bass', part: 'bass', midi, dur, vel: humanVel(n.vel), slides: [], lastMidi: midi };
            events.push(actual);
        }
    }

    // --------------------------------------------------------------- Acompanyar

    function comp(pos, prog, events) {
        const part = parts.chords;
        const acordInici = chordAt(prog, pos.i, 0);
        if (part.sustained) {
            sustained('chords', part, pos, prog, events);
            return acordInici;
        }
        if (arpegia) {
            arp('chords', part, compList[gen.comp], part.size || 3, pos, prog, events);
            return acordInici;
        }
        const text = barSlice(part.rhythms[gen.comp], pos.i);
        for (const n of parseHold(text)) {
            const acord = chordAt(prog, pos.i, n.step);
            const notes = voice(acord, part);
            const t0 = timeOf(n.step, 'chords');
            notes.forEach((midi, i) => {
                events.push({
                    // De greu a agut, un dit darrere l'altre.
                    t: t0 + (i * (part.strum || 0)) / 1000,
                    type: 'note',
                    part: 'chords',
                    midi,
                    dur: n.len * stepDur,
                    vel: humanVel(n.vel * (i === notes.length - 1 ? 1 : 0.9)),
                });
            });
        }
        return acordInici;
    }

    function sustained(nom, part, pos, prog, events) {
        const cada = Math.max(1, prog.each);
        // Nomes s'ataca quan canvia l'acord, o de seguida que la part entra.
        if (pos.i % cada !== 0 && pos.i !== 0) return;
        const acord = chordAt(prog, pos.i, 0);
        const durada = Math.min(cada, pos.n - pos.i) * barDur;
        const guardat = prevVoicing;
        prevVoicing = null;
        const notes = voice(acord, part);
        prevVoicing = guardat;
        for (const midi of notes) {
            events.push({ t: 0, type: 'note', part: nom, midi, dur: durada, vel: humanVel(part.vel ?? 0.7) });
        }
    }

    /**
     * Un arpegi de qualsevol part. Cada xifra es una nota de l'acord, de greu a agut, i
     * les que passen dels `size` dits tornen a comencar una octava amunt. `-` allarga,
     * i la nota sona sempre un pas mes, que lliga amb la seguent.
     */
    function arp(nom, part, patro, size, pos, prog, events) {
        for (const n of parseHold(barSlice(patro, pos.i))) {
            const acord = chordAt(prog, pos.i, n.step);
            const guardat = prevVoicing;
            prevVoicing = null;
            const notes = voice(acord, { ...part, size });
            prevVoicing = guardat;
            const k = Number(n.token);
            events.push({
                t: timeOf(n.step, nom),
                type: 'note',
                part: nom,
                midi: notes[k % notes.length] + 12 * Math.floor(k / notes.length),
                dur: stepDur * (n.len + 1),
                vel: humanVel((part.vel ?? 0.6) * (n.step % 4 === 0 ? 1 : 0.8)),
            });
        }
    }

    // ------------------------------------------------------------------ Efectes

    function effects(pos, sec, events) {
        const canvi = pos.i === 0 && pos.section !== previousSection;
        const ultim = pos.i === pos.n - 1;

        if (pos.section === 'intro' && pos.i === 0) {
            events.push({ t: 0, type: 'sweep', to: 500, dur: 0 });
            events.push({ t: 0, type: 'sweep', to: 16000, dur: barDur * barsIntro, curve: 'exp' });
        }
        if (pos.section === 'intro' && ultim) {
            events.push({ t: barDur / 2, type: 'fx', name: 'reverse' });
        }
        if (canvi && sec.drums === 'full') {
            // El plat marca les arribades. A cada bloc de 8 sonaria a electronica, no pas
            // a hip hop.
            const arribada = pos.section.startsWith('hook') || previousSection === 'intro' || previousSection === 'break';
            if (arribada && style.kit.crash) events.push({ t: 0, type: 'hit', voice: 'crash', vel: 0.8 });
            if (previousSection === 'break') events.push({ t: 0, type: 'fx', name: 'impact' });
        }
        if (canvi && pos.section === 'break') {
            events.push({ t: 0, type: 'sweep', to: 900, dur: barDur, curve: 'exp' });
        }
        // La tornada ha de pujar. Les capes noves no ho garanteixen: si la mutacio ha
        // deixat un acompanyament mes buit, sense aixo sonava mes petita que el vers.
        if (canvi) events.push({ t: 0, type: 'lift', db: pos.section.startsWith('hook') ? HOOK_LIFT_DB : 0 });
        if (pos.section === 'break' && ultim) {
            events.push({ t: 0, type: 'sweep', to: 16000, dur: barDur, curve: 'exp' });
            events.push({ t: 0, type: 'fx', name: 'riser' });
        }
        if (ultim && pos.next.startsWith('hook') && rngForm() < 0.5) {
            events.push({ t: barDur / 2, type: 'fx', name: 'reverse' });
        }
    }

    // -------------------------------------------------------------- Compas a compas

    gen.motif = parts.lead ? makeMotif(parts.lead, rngMel) : null;
    gen.motifB = gen.motif ? mutateMotif(gen.motif, rngMel) : null;
    gen.answer = counterKind === 'answer' ? makeMotif(parts.counter, rngMel) : null;

    let index = 0;

    function next() {
        const pos = form.next().value;
        const sec = sections[pos.section];
        const inici = pos.i === 0;
        if (inici && pos.section !== 'intro' && !(pos.cycle === 0 && pos.section === 'verse' && previousSection === 'intro')) {
            mutate(pos.cycle);
        }

        const esTornada = pos.section.startsWith('hook');
        const prog = progressions[(esTornada ? gen.progHook : gen.progVerse) % progressions.length];
        const events = [];

        effects(pos, sec, events);
        const ritme = drums(pos, sec, events);
        if (sec.bass) bass(pos, prog, ritme, events);
        if (sec.chords) comp(pos, prog, events);
        if (sec.pad && parts.pad) sustained('pad', parts.pad, pos, prog, events);
        if (sec.lead && parts.lead) {
            // Mig bloc amb el motiu i mig amb la seva variacio: pregunta i resposta.
            const motiu = pos.i % 8 < 4 ? gen.motif : gen.motifB;
            realizeMotif(motiu, parts.lead, 'lead', pos.i, prog, events);
        }
        if (sec.counter && parts.counter) {
            if (counterKind === 'arp') arp('counter', parts.counter, parts.counter.patterns[gen.arp], 4, pos, prog, events);
            else if (gen.answer) realizeMotif(gen.answer, parts.counter, 'counter', pos.i, prog, events);
        }

        previousSection = pos.section;
        events.sort((a, b) => a.t - b.t);
        return {
            index: index++, section: pos.section, bar: pos.i, cycle: pos.cycle, events, duration: barDur,
            state: { groove: gen.groove, bass: gen.bass, figure: gen.figure, comp: gen.comp },
        };
    }

    /** El cop final: bombo, plat, i l'acord de la tonica deixat sonar. */
    function finale() {
        const events = [{ t: 0, type: 'hit', voice: 'kick', vel: 1 }];
        if (style.kit.crash) events.push({ t: 0, type: 'hit', voice: 'crash', vel: 0.9 });
        const tonica = { root: 0, tones: QUALITIES[harmony.mode === 'major' ? 'maj7' : 'm7'] };
        if (!parts.chords.sustained) {
            for (const midi of voice(tonica, parts.chords)) {
                events.push({ t: 0, type: 'note', part: 'chords', midi, dur: 2, vel: 0.8 });
            }
        }
        const baix = fitRange(bassRoot(tonica, parts.bass), parts.bass);
        events.push({ t: 0, type: 'bass', part: 'bass', midi: baix, dur: 2, vel: 0.95, slides: [] });
        return events;
    }

    const info = {
        tonic,
        mode: harmony.mode,
        progressions: progressions.map((p) => p.chords.map((c) => c.token).join(' ')),
        barsIntro,
        start: inici,
        arrangement: {
            off: Object.keys(fora).filter((k) => fora[k] && parts[k]),
            chords: parts.chords.sustained ? 'sustained' : arpegia ? 'arp' : 'block',
            counter: counterKind,
        },
    };

    return { next, finale, info, stepDur, barDur };
}
