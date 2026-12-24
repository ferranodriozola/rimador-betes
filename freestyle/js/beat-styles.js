// Els estils dels beats, com a dades. Afegir-ne o afinar-ne un vol dir tocar aquest
// fitxer i prou: els sons surten de beat-synth.js, la musica de beat-compose.js i la
// barreja de beat-engine.js, tots tres mirant aqui.
//
// D'ON SURT CADA NUMERO. Les etiquetes [n] son les fonts de docs/beat-research.md, i
// [J] vol dir que el numero el vaig triar jo perque cap font no en dona cap. Es el
// primer que cal tocar si un estil no sona be.
//
// EL `trim` de cada estil es el que els iguala de volum, cap a -14 LUFS. Surt de
// mesurar i no es pot deduir: si es toca la barreja, cal tornar a mesurar amb el boto de
// beat-test.html.
//
// ELS PATRONS son textos de 16 passos per compas (32 si son dos compassos):
//
//   bateria   . res     1-9 cop, amb la forca en desenes
//             d doble   q quatre   t tres   T tres repartits en dos passos
//   acords    x o 1-9 ataca, - allarga, . silenci
//   baix      r fonamental  o octava amunt  l octava avall  f quinta  s setena
//             t tercera  n fonamental de l'acord seguent  a nota d'aproximacio
//             - allarga, . silenci. En majuscula, llisca des de la nota d'abans.
//             Una linia pot ser { text, grooves: [0, 2] }: nomes sona amb aquests
//             grooves, perque va lligada als seus bombos. Un text sol, amb tots.
//   figura    (baix `follow`) la nota de cada bombo del compas, amb les lletres del
//             baix: ['r', 'f', 'O'] fa fonamental, quinta i octava lliscada.
//   arpegi    0-9 quina nota de l'acord, de greu a agut, . silenci, - allarga. Les
//             que passen del nombre de notes de l'acord van una octava amunt: amb
//             quatre dits, 4 es la primera nota a l'octava.
//
// L'ARRANJAMENT es tria una vegada per sessio (beat-compose.js):
//   arrangement.optional   la probabilitat que el lead, el pad o el contracant no
//                          sonin en tota la sessio. Mai tots dos, lead i contracant.
//   chords.arps, arpProb   si els acords no son `sustained`, la probabilitat de tocar-los
//                          arpegiats tota la sessio, i els arpegis. `vel` es la forca de
//                          les notes de l'arpegi (fora de temps, x0.8): una nota sola
//                          sona menys que un acord, i es mesura perque sonin igual.
//   counter                si te `rhythms` i `patterns`, la llavor tria si respon a la
//                          melodia (`answer`) o arpegia (`arp`). Si no, fa el seu `kind`.
//
// LES FAMILIES. A la pagina no es tria un estil, sino una familia (FAMILIES, al final
// del fitxer), i cada sessio en fa sonar un dels estils. Son una capa a part: el motor
// nomes sap d'estils, i cadascu conserva el seu so, el seu BPM i el seu `trim`. El `name`
// d'un estil va sempre al costat del de la familia, i nomes surt a beat-test.html.
//
// Els acords son 'grau:qualitat': 'bVI:maj7' es la maj7 sobre el sisè grau rebaixat.
//
// LES MELODIES les genera beat-compose.js a partir d'aquestes convencions: aqui no hi
// ha cap melodia, linia de baix ni patro copiat de cap canco.

const CRUSH_SP = { bits: 12, rate: 26040 };   // SP-1200 [13]
const CRUSH_MPC = { bits: 12, rate: 40000 };  // MPC60 [13]

export const STYLES = {
    // ----------------------------------------------------------------- Boom bap
    boombap: {
        name: 'Clàssic',
        // 88-93 als exemples de NI [14][21]; la majoria de guies, 85-100.
        bpm: { default: 92, min: 82, max: 104 },
        groove: {
            // 58 % es el punt classic, i [12] fa servir un swing diferent per veu [8].
            swing: { default: 0.58, hat: 0.6, ohat: 0.6 },
            // La palmada, uns ms tard [12].
            offsetMs: { clap: 6, snare: 3 },
            stepMs: { hat: 3, kick: 2 },
            jitterMs: 2,
            velJitter: 0.07,
        },
        harmony: {
            mode: 'minor',
            keys: [0, 2, 4, 5, 7, 9],
            progressions: [
                { chords: ['i:m7', 'bVI:maj7', 'iv:m7', 'V:7#9'], each: 1 },
                { chords: ['i:m9', 'iv:m9', 'bVII:9', 'bIII:maj7'], each: 1 },
                { chords: ['i:m7', 'bVII:7', 'bVI:maj7', 'V:7'], each: 1 },
                { chords: ['i:m9', 'i:m9', 'bVI:maj7', 'bII:maj7'], each: 1 },
            ],
        },
        kit: {
            // EQ de [12]: una mica a 60 Hz i un bon forat a 150 Hz.
            kick: {
                synth: 'kick', f0: 60, decay: 0.34, attack: 0.8, attackTau: 0.004, sigh: 0.05,
                modes: [[1.7, 0.35, 0.07], [2.7, 0.15, 0.035]], click: 0.14, beater: 0.45,
                beaterTone: 3800, drive: 1.8, eq: [['peak', 60, 1, 3], ['peak', 150, 1.2, -6]],
                crushed: CRUSH_SP,
            },
            snare: {
                synth: 'snare', modes: [[185, 1, 0.11], [335, 0.7, 0.07]], body: 0.75, noise: 0.9,
                noiseDecay: 0.19, noiseLP: 8500, noiseHP: 700, snap: 0.8, drive: 2,
                eq: [['peak', 2400, 1, 3]], crushed: CRUSH_SP,
            },
            hat: { synth: 'hat', decay: 0.05, hp: 6500, metal: 0.4, noise: 0.8, crushed: CRUSH_SP },
            ohat: { synth: 'hat', decay: 0.26, hp: 6000, metal: 0.45, noise: 0.8, crushed: CRUSH_SP },
            rim: { synth: 'rim', freqs: [1650, 470], t60: 0.05, crushed: CRUSH_SP },
            crash: { synth: 'cymbal', decay: 1.5, crushed: CRUSH_MPC },
        },
        // Bombos 1, 7 i 11 amb un de fluix al 3, caixa a 5 i 13, i un hat fantasma cap
        // al pas 8 [14].
        grooves: [
            {
                kick: ['9.5...9...9.....', '9.....9..6.9....'],
                snare: ['....9.......9...', '....9.......9..4'],
                hat: ['8.5.8.548.5.8.5.', '8.5.8.5.8.5.8.5.'],
                ohat: ['................', '..............7.'],
            },
            {
                kick: ['9.....7.5.9..7..', '9.5...8...9.....'],
                snare: ['....9..3....9...', '....9.......9.3.'],
                hat: ['8.5.8.5.8.548.5.', '8.5.8.548.5.8.5.'],
                ohat: ['................', '..............7.'],
            },
            {
                kick: ['9..6..9...9..5..', '9.....9.6...9...'],
                snare: ['....9.......9...', '....9..4....9...'],
                hat: ['7454745474547454', '7454745474547454'],
                ohat: ['......6.........', '..............7.'],
            },
        ],
        fills: [
            { from: 8, snare: '........9.7.9.79', kick: '9.......9.....6.', hat: '8.5.8.5.8.5.....' },
            { from: 12, snare: '............9797', kick: '9.....7...9.....' },
            { from: 12, snare: '............9.7.', rim: '..............79' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'piano', bright: 0.8, length: 2.2, eq: [['lp', 5200, 0.7], ['hp', 180, 0.7]], crushed: CRUSH_SP },
                    { type: 'epiano', length: 2.2, eq: [['lp', 6000, 0.7]], crushed: CRUSH_SP, gain: -6 },
                    { type: 'piano', bright: 0.45, length: 1.8, eq: [['lp', 3400, 0.7], ['hp', 220, 0.7]], crushed: CRUSH_SP, gain: -1 },
                    { type: 'organ', drawbars: [0, 0, 8, 8, 6, 0, 0, 0, 0], perc: 0.3, click: 0.25, length: 2.4, eq: [['lp', 4200, 0.7], ['hp', 160, 0.7]], crushed: CRUSH_SP, gain: -7.5 },
                ],
                range: [48, 84], layers: [0.45, 0.85], center: 62, size: 4, strum: 7, release: 0.18,
                rhythms: ['x-----..x-..x---', 'x---..x---......', 'x-----......x-..'],
                // Amunt, avall, trencat, Alberti i amunt-avall amb l'octava, a corxeres [J].
                arpProb: 0.3, vel: 0.95,
                arps: ['0-1-2-3---......', '3-2-1-0-----..2-', '0-2-1-3-0-2-1-3-', '0-2-1-2-0-2-1-2-', '0.1.2.3.4.3.2.1.'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'strings', bandwidth: 26, lowpass: 2600 },
                    { type: 'pad', profile: 'warm', bandwidth: 30, lowpass: 1800, gain: -1 },
                    { type: 'pad', profile: 'choir', bandwidth: 36, lowpass: 2400, gain: 2 },
                ],
                base: [55, 67], center: 60, size: 3, attack: 0.6, release: 0.8, vel: 0.75,
            },
            // Fonamental, setena i quinta [14]. Les lligades segueixen els bombos del
            // seu groove [J], i la de l'aproximacio cau als bombos 1, 7 i 11 de tots.
            bass: {
                inst: [
                    { type: 'upright', length: 1.5, thump: 0.32 },
                    { type: 'sub', length: 1.4, drive: 1.6, decay: 1.6, gain: -1.5 },
                    { type: 'subtractive', cutoff: 240, envAmount: 700, envTau: 0.08, res: 0.15, length: 1.3, sustain: 0.55, decay: 0.9, sub2: 0.6, gain: 2.5 },
                ],
                range: [28, 52], center: 36, kind: 'pattern', release: 0.08,
                patterns: [
                    'r---..r-..s-f-..', 'r--.....r-..s-f-', 'r-----r-....f-s-',
                    'r---..r-..f-..a-',
                    { text: 'r-r...s---f-....r-----r--f-r....', grooves: [0] },
                    { text: 'r-----f-r-s--r..r-r...r---s-f-..', grooves: [1] },
                    { text: 'r--r--f---s--r..r-----r-f---s-..', grooves: [2] },
                ],
            },
            lead: {
                inst: [
                    { type: 'subtractive', cutoff: 620, envAmount: 1900, envTau: 0.09, attack: 0.012, decay: 0.8, sustain: 0.5, length: 1, sub2: 0, detune: 0.006 },
                    { type: 'brass', cutoff: 380, envAmount: 3600, length: 1, eq: [['lp', 5200, 0.7]], crushed: CRUSH_SP, gain: -1 },
                    { type: 'flute', length: 1.6, breath: 0.14, eq: [['lp', 6000, 0.7]], crushed: CRUSH_SP, gain: -4.5 },
                ],
                range: [60, 84], center: 72, kind: 'motif', bars: 2, release: 0.12,
                rhythms: ['x--.x-..x-......x---..x-........', 'x-..x-..x---....x-..x-......x---'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'vibes' },
                    { type: 'bell', model: 'marimba', gain: 2.5 },
                ],
                range: [64, 88], center: 76, kind: 'answer', bars: 2, release: 0.5, vel: 0.7,
                rhythms: ['................x...x...x-..x---'],
                patterns: ['0...1...2...1...', '..2...1...0.....'],
            },
        },
        // Les parts que poden faltar, i amb quina probabilitat [J].
        arrangement: { dropProb: 0.3, fillProb: 0.85, optional: { lead: 0.35, pad: 0.4, counter: 0.3 } },
        mix: {
            levels: { kick: 0, snare: -1.5, hat: -13, ohat: -15, rim: -9, crash: -15, bass: -4, chords: -8, pad: -15, lead: -11, counter: -12, fx: -14, vinyl: -33 },
            pans: { hat: 0.12, ohat: 0.12, rim: -0.2, counter: 0.3, lead: -0.12 },
            reverb: { seconds: 0.9, damp: 4200, dampEnd: 1400, predelay: 0.014 },
            reverbSends: { snare: -19, rim: -16, chords: -18, lead: -14, counter: -11, pad: -14 },
            delay: { steps: 3, feedback: 0.28, tone: 2400 },
            delaySends: { counter: -15, lead: -20 },
            duck: { bass: -7, music: -3, hold: 0.03, release: 0.11 },
            drums: { drive: 1.35, threshold: -16, ratio: 3.5, attack: 0.012, release: 0.13 },
            vinyl: { hiss: 0.05, crackles: 6, pops: 0.6, rumble: 0.22 },
            trim: 1.05,
        },
    },

    // ----------------------------------------------------------------- Hardcore
    // L'estil pitjor documentat dels vuit: vegeu docs/beat-research.md.
    hardcore: {
        name: 'Hardcore',
        bpm: { default: 90, min: 80, max: 100 },
        groove: {
            // 54 % afluixa sense sonar a swing [8], que es el que demana un estil dur.
            swing: { default: 0.54 },
            offsetMs: { snare: 2 },
            stepMs: { hat: 2 },
            jitterMs: 1.5,
            velJitter: 0.05,
        },
        harmony: {
            mode: 'phrygian',
            keys: [1, 2, 4, 5, 9, 10],
            progressions: [
                { chords: ['i:m', 'i:m', 'bII:M', 'i:m'], each: 1 },
                { chords: ['i:m', 'bVI:M', 'bII:M', 'i:m'], each: 1 },
                { chords: ['i:m', 'i:m', 'bVI:M', 'V:5'], each: 1 },
            ],
        },
        kit: {
            kick: {
                synth: 'kick', f0: 56, decay: 0.4, attack: 1, attackTau: 0.0035, sigh: 0.05,
                modes: [[1.6, 0.3, 0.06]], click: 0.2, beater: 0.5, beaterTone: 3200, drive: 2.5,
                eq: [['peak', 55, 1, 3], ['peak', 160, 1.2, -5]], crushed: { bits: 12, rate: 22050 },
            },
            snare: {
                synth: 'snare', modes: [[200, 1, 0.12], [350, 0.75, 0.08]], body: 0.85, noise: 1,
                noiseDecay: 0.15, noiseLP: 7000, noiseHP: 800, snap: 1, drive: 2.8,
                eq: [['peak', 3000, 1, 4]], crushed: { bits: 12, rate: 22050 },
            },
            hat: { synth: 'hat', decay: 0.035, hp: 7000, metal: 0.55, noise: 0.5, crushed: CRUSH_SP },
            ohat: { synth: 'hat', decay: 0.2, hp: 6500, metal: 0.6, noise: 0.5, crushed: CRUSH_SP },
            crash: { synth: 'cymbal', decay: 1.1, crushed: CRUSH_SP },
        },
        grooves: [
            {
                kick: ['9.....9.9.......', '9.....9...9.....'],
                snare: ['....9.......9...', '....9.......9...'],
                hat: ['7.5.7.5.7.5.7.5.', '7.5.7.5.7.5.7.5.'],
            },
            {
                kick: ['9.....7.9..6....', '9..6..9.........'],
                snare: ['....9.......9...', '....9.......9..5'],
                hat: ['7.5.7.5.7.5.7.5.', '7.5.7.5.7.5.7.55'],
                ohat: ['................', '..............6.'],
            },
        ],
        fills: [
            { from: 12, snare: '............9.99', kick: '9.....9.9.......' },
            { from: 14, snare: '..............99' },
        ],
        parts: {
            // Pocs dits: una quinta o una tercera, greus i secs.
            chords: {
                inst: [
                    { type: 'piano', bright: 0.7, length: 2.6, eq: [['lp', 5200, 0.7], ['hp', 150, 0.7]], crushed: { bits: 12, rate: 22050 } },
                    { type: 'piano', bright: 0.45, length: 2.8, b: 0.0012, eq: [['lp', 3200, 0.7], ['hp', 150, 0.7]], crushed: { bits: 12, rate: 22050 }, gain: -0.5 },
                    { type: 'organ', drawbars: [8, 0, 8, 0, 0, 0, 0, 0, 0], click: 0.2, length: 2.8, eq: [['lp', 2600, 0.7], ['hp', 120, 0.7]], crushed: { bits: 12, rate: 22050 }, gain: -6 },
                ],
                range: [43, 76], layers: [0.5, 0.9], center: 57, size: 3, strum: 3, release: 0.25,
                rhythms: ['x-------........', 'x-----..x-......', '........x-------'],
                // El piano lent i esgarrifos [34][35], tocat nota a nota [J].
                arpProb: 0.3, vel: 0.85,
                arps: ['0---1---2-------', '2---1---0-------', '0--1--2--1--0---', '0-2-1-2-0-2-1-2-'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'strings', bandwidth: 22, lowpass: 1500 },
                    { type: 'pad', profile: 'choir', bandwidth: 40, lowpass: 1300, gain: 2 },
                ],
                base: [50, 62], center: 54, size: 2, attack: 1, release: 1.2, vel: 0.8,
            },
            bass: {
                inst: [
                    { type: 'sub', length: 2, drive: 2.2, decay: 2.2 },
                    { type: 'upright', length: 1.8, thump: 0.45, eq: [['lp', 600, 0.7]], gain: 3 },
                    { type: 'bass808', length: 2.2, drive: 2.8, decay: 2, drop: 0.06, gain: -0.5 },
                ],
                range: [29, 50], center: 38, kind: 'pattern', release: 0.06,
                // El sub segueix la fonamental; les noves hi afegeixen el mig to cap a
                // l'acord seguent (`a`, `n`) i els bombos de cada groove [J].
                patterns: [
                    'r-------....r---', 'r-----r-........', 'r-------r---....',
                    'r-------r-----a-', 'r-----f-....n---',
                    { text: 'r-----r-r-......r-----r---r-....', grooves: [0] },
                    { text: 'r-----r-r--f....r--r--r---------', grooves: [1] },
                ],
            },
            // El to dissonant de campana: mig to amunt i avall sobre un pedal.
            lead: {
                inst: [
                    { type: 'bell', model: 'bell', t60: 1.4 },
                    { type: 'piano', bright: 0.6, length: 2, eq: [['lp', 4200, 0.7]], crushed: CRUSH_SP, gain: -2 },
                    { type: 'bell', model: 'glock', t60: 1.8, gain: -2 },
                ],
                range: [58, 84], center: 69, kind: 'motif', bars: 2, release: 0.5, vel: 0.75,
                shapes: [[0, 1, 0, -2], [0, 1, 0, 1, -1], [4, 3, 0, 1]],
                rhythms: ['x---x---....x---........x---....', 'x-------x---....x---x---........'],
            },
            counter: {
                inst: [
                    { type: 'piano', bright: 0.4, length: 2, eq: [['lp', 3000, 0.7]], crushed: CRUSH_SP },
                    { type: 'bell', model: 'vibes', t60: 1.2, gain: 1 },
                ],
                range: [60, 84], center: 72, kind: 'answer', bars: 2, release: 0.3, vel: 0.65,
                shapes: [[1, 0], [0, 1, 0]],
                rhythms: ['........................x-..x---'],
                patterns: ['0...1...0.......', '2.......1...0...'],
            },
        },
        arrangement: { dropProb: 0.4, fillProb: 0.6, optional: { lead: 0.2, pad: 0.35, counter: 0.4 } },
        mix: {
            levels: { kick: 0, snare: -0.5, hat: -13, ohat: -15, crash: -16, bass: -7, chords: -3, pad: -12, lead: -10, counter: -11, fx: -14, vinyl: -34 },
            pans: { hat: 0.1, ohat: 0.1, counter: 0.28, lead: -0.18 },
            reverb: { seconds: 0.7, damp: 3400, dampEnd: 1100, predelay: 0.01 },
            reverbSends: { snare: -23, chords: -19, lead: -12, counter: -12, pad: -16 },
            delay: { steps: 6, feedback: 0.22, tone: 1800 },
            delaySends: { lead: -16 },
            duck: { bass: -8, music: -2, hold: 0.03, release: 0.1 },
            drums: { drive: 1.6, threshold: -15, ratio: 4, attack: 0.008, release: 0.12 },
            vinyl: { hiss: 0.04, crackles: 4, pops: 0.35, rumble: 0.2 },
            trim: 1.25,
        },
    },

    // ---------------------------------------------------------- Jazz rap / lo-fi
    lofi: {
        name: 'Jazz rap',
        // 60-80 a [24] (exemple 74), 70-90 a [25].
        bpm: { default: 76, min: 62, max: 90 },
        groove: {
            // Rectes i gronxats alhora [9]. El mapa `stepMs` es tria una vegada per
            // sessio i es repeteix igual a cada compas: les desviacions son deliberades
            // i es la repeticio el que les fa evidents [9], i a l'atzar no fan gaire
            // res [8]. Els ms son [J]: cap font no en dona.
            swing: { default: 0.6, hat: 0.53, ohat: 0.53, shaker: 0.53 },
            offsetMs: { hat: 12, ohat: 12, shaker: 10, snare: -7, rim: -7 },
            stepMs: { hat: 9, kick: 10, snare: 5, rim: 5 },
            jitterMs: 2,
            velJitter: 0.1,
        },
        harmony: {
            mode: 'major',
            keys: [0, 2, 3, 5, 7, 8, 10],
            // m7, maj7, m9 i m11 [26] sobre progressions de dos a quatre acords [24].
            progressions: [
                { chords: ['ii:m9', 'V:13', 'I:maj9', 'vi:m9'], each: 1 },
                { chords: ['I:maj7', 'iii:m7', 'IV:maj7', 'iv:m6'], each: 1 },
                { chords: ['vi:m9', 'ii:m9', 'V:9', 'I:maj9'], each: 1 },
                { chords: ['IV:maj9', 'iii:m7', 'ii:m11', 'I:maj7'], each: 1 },
            ],
        },
        kit: {
            kick: { synth: 'kick', f0: 58, decay: 0.3, attack: 0.6, attackTau: 0.004, click: 0.1, beater: 0.2, beaterTone: 1800, drive: 1.3, eq: [['lp', 2800, 0.7]] },
            snare: {
                synth: 'snare', modes: [[190, 1, 0.09], [330, 0.6, 0.06]], body: 0.7, noise: 0.7,
                noiseDecay: 0.14, noiseLP: 5000, noiseHP: 500, snap: 0.3, drive: 1.3,
                eq: [['lp', 8000, 0.7]], crushed: CRUSH_SP,
            },
            // Baqueta al cercle: [25] proposa sidestick en comptes de caixa.
            rim: { synth: 'rim', freqs: [1500, 430], t60: 0.06, tick: 0.3, eq: [['lp', 7000, 0.7]] },
            hat: { synth: 'hat', decay: 0.045, hp: 5200, metal: 0.2, noise: 0.9, eq: [['lp', 9500, 0.7]] },
            ohat: { synth: 'hat', decay: 0.18, hp: 4800, metal: 0.25, noise: 0.9, eq: [['lp', 9000, 0.7]] },
            shaker: { synth: 'shaker', hp: 3400, lp: 8000, decay: 0.08 },
            crash: { synth: 'cymbal', decay: 1.3, eq: [['lp', 7000, 0.7]] },
        },
        // Dos o tres elements [24], i un d'ells fora de la graella.
        grooves: [
            {
                kick: ['9.....6...7.....', '9..5......7.....'],
                snare: ['....8.......8...', '....8.......8...'],
                hat: ['6.4.6.4.6.4.6.4.', '6.4.6.4.6.4.6.4.'],
            },
            {
                kick: ['9.......6.7.....', '9.....5...7..4..'],
                rim: ['....8.......8...', '....8.......8..3'],
                hat: ['6.4.6.4.6.4.6.4.', '6.4.6.4.6.4.6.4.'],
            },
            {
                kick: ['9..4......7.....', '9.....6...7.....'],
                snare: ['....8.......8..3', '....8.......8...'],
                hat: ['6...6.4.6...6.4.', '6...6.4.6...6.4.'],
            },
        ],
        fills: [
            { from: 12, snare: '............7.5.', kick: '9.....6...7.....' },
            { from: 14, rim: '..............54' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'epiano', body: 0.95, length: 2.8, eq: [['lp', 4600, 0.7]] },
                    { type: 'piano', bright: 0.4, length: 2.6, eq: [['lp', 3600, 0.7], ['hp', 140, 0.7]], gain: 6 },
                    { type: 'epiano', tine: 18, body: 0.8, length: 3, eq: [['lp', 5200, 0.7]] },
                ],
                range: [48, 84], layers: [0.35, 0.7], center: 62, size: 4, rootless: true, strum: 12, release: 0.3,
                rhythms: ['x-------....x---', 'x---....x-------', 'x-----------....'],
                arpProb: 0.35, vel: 0.8,
                arps: ['0-1-2-3-----....', '0-2-1-3-....2-1-', '3-2-1-0-........', '0.1.2.3.4---....'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'warm', bandwidth: 30, lowpass: 1600 },
                    { type: 'pad', profile: 'strings', bandwidth: 24, lowpass: 1800, gain: 1.5 },
                ],
                base: [55, 67], center: 62, size: 3, attack: 0.9, release: 1.2, vel: 0.7,
            },
            // Baix filtrat per sota dels 150 Hz [24].
            bass: {
                inst: [
                    { type: 'upright', length: 1.6, thump: 0.2, eq: [['lp', 420, 0.7]] },
                    { type: 'sub', length: 1.6, drive: 1.1, decay: 1.8, eq: [['lp', 420, 0.7]] },
                ],
                range: [28, 50], center: 38, kind: 'pattern', release: 0.1,
                // Contrabaix espaiat: notes de l'acord i una d'aproximacio, amb aire [J].
                patterns: [
                    'r---....f-......', 'r-----..r-..f-s-', 'r---..o-..r-....',
                    'r-----..t-....a-', 'r---------f-....', 'r-------s-----..r-------f---a---',
                    { text: 'r-------f-r-....r-----t---f--a..', grooves: [1] },
                ],
            },
            lead: {
                inst: [
                    { type: 'bell', model: 'vibes', t60: 1.6 },
                    { type: 'flute', breath: 0.16, eq: [['lp', 5000, 0.7]], gain: -6 },
                    { type: 'bell', model: 'marimba', gain: 1 },
                ],
                range: [64, 88], center: 74, kind: 'motif', bars: 2, release: 0.5, vel: 0.65,
                rhythms: ['x-..x-......x---....x-..x-......', '..x-x-....x-....x---............'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'kalimba' },
                    { type: 'bell', model: 'musicbox', t60: 1.2, gain: -1.5 },
                    { type: 'bell', model: 'glock', t60: 1.4, gain: -1 },
                ],
                range: [64, 91], center: 79, kind: 'answer', bars: 2, release: 0.3, vel: 0.6,
                rhythms: ['................x..x..x.x---....'],
                patterns: ['0.1.2...0.1.2...', '2.1.0.....1.2...'],
            },
        },
        arrangement: { dropProb: 0.3, fillProb: 0.5, optional: { lead: 0.35, pad: 0.3, counter: 0.35 } },
        mix: {
            levels: { kick: -1, snare: -2.5, rim: -4.5, hat: -12, ohat: -14, shaker: -15, crash: -17, bass: -4.5, chords: -6, pad: -14, lead: -10, counter: -11, fx: -18, vinyl: -28 },
            pans: { hat: 0.15, ohat: 0.15, shaker: -0.25, counter: 0.3, lead: -0.2 },
            reverb: { seconds: 1, damp: 3000, dampEnd: 900, predelay: 0.012 },
            reverbSends: { snare: -19, rim: -14, chords: -15, lead: -11, counter: -9, pad: -12 },
            delay: { steps: 3, feedback: 0.34, tone: 1900 },
            delaySends: { counter: -13, lead: -15 },
            // Teclats en sidechain amb el bombo [24].
            duck: { bass: -5, music: -4.5, hold: 0.04, release: 0.17 },
            drums: { drive: 1.2, threshold: -18, ratio: 3, attack: 0.02, release: 0.16, lowpass: 7500 },
            // Wow: chorus lent i profund [25].
            chorus: { rate: 0.55, depthMs: 2.4, mix: 0.4 },
            wow: { rate: 0.42, depthMs: 1.4, flutter: 5.8, flutterMs: 0.07 },
            vinyl: { hiss: 0.07, crackles: 9, pops: 1.1, rumble: 0.3 },
            trim: 0.8,
        },
    },

    // --------------------------------------------------------------------- Trap
    trap: {
        name: 'Clàssic',
        // Exemple a 140 [20], que es el mateix que 70 a mitja velocitat [36].
        bpm: { default: 140, min: 120, max: 170 },
        groove: { swing: { default: 0.5 }, jitterMs: 1, velJitter: 0.05 },
        harmony: {
            mode: 'minor',
            keys: [0, 1, 2, 3, 5, 7, 8, 10],
            // Triades menors i tensio de mig to [36].
            progressions: [
                { chords: ['i:m', 'i:m', 'bVI:M', 'bVII:M'], each: 2 },
                { chords: ['i:m', 'bII:M', 'i:m', 'bVI:M'], each: 2 },
                { chords: ['i:m', 'iv:m', 'bVI:M', 'V:M'], each: 2 },
            ],
        },
        kit: {
            kick: { synth: 'kick', f0: 52, decay: 0.5, attack: 1.4, sigh: 0.08, click: 0.4, clickTone: 4500, drive: 1.7 },
            snare: {
                synth: 'snare', modes: [[238, 1, 0.1], [459, 0.7, 0.07]], body: 0.55, noise: 1,
                noiseDecay: 0.14, noiseLP: 11000, noiseHP: 1500, snap: 0.9, drive: 1.8,
            },
            clap: { synth: 'clap', tail: 0.07, freq: 1250, eq: [['peak', 3000, 1, 3]] },
            hat: { synth: 'hat', decay: 0.04, hp: 8000, metal: 1, noise: 0.12 },
            ohat: { synth: 'hat', decay: 0.26, hp: 7600, metal: 1, noise: 0.12 },
            perc: { synth: 'rim', freqs: [2100, 820], t60: 0.04, tick: 0.3 },
            crash: { synth: 'cymbal', decay: 1.8 },
        },
        // Clap al 3 en mitja velocitat [20]. Hats a 8enes amb rodolons de 32enes al
        // final [20] o semicorxeres amb rodolons [36]: els dos, pero els rodolons
        // reservats per als finals de frase [15].
        grooves: [
            {
                kick: ['9.............8.', '..9.......8.....'],
                clap: ['........9.......', '........9.......'],
                snare: ['........9.......', '........9.......'],
                hat: ['7.5.7.5.7.5.7.5.', '7.5.7.5.7.5.7dqd'],
            },
            {
                kick: ['9.....8...8.....', '9.......8.8...8.'],
                clap: ['........9.......', '........9.......'],
                snare: ['........9.......', '........9.......'],
                hat: ['7656765676567656', '76567656T.6.7dq.'],
                perc: ['......7.........', '.............7..'],
            },
            {
                kick: ['9..8......9.....', '..9...8...8.....'],
                clap: ['........9.......', '........9.......'],
                snare: ['........9.......', '........9.......'],
                hat: ['7.5.7d5.7.5.7.5.', '7.5.T.7.5.7.qd7.'],
                ohat: ['..............6.', '................'],
            },
        ],
        fills: [
            { from: 8, snare: '........9...9.d9', hat: '7.5.7.5.qqqqqqqq' },
            { from: 12, hat: '7.5.7.5.7.5.qqqq', kick: '9.............9.' },
            { from: 8, snare: '........9..7.7.9' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'pad', profile: 'choir', bandwidth: 42 },
                    { type: 'pad', profile: 'strings', bandwidth: 34, lowpass: 2400 },
                    { type: 'pad', profile: 'glass', bandwidth: 20, lowpass: 3400, gain: -1 },
                ],
                base: [55, 67], center: 60, size: 3, attack: 0.5, release: 1, vel: 0.8, sustained: true,
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'strings', bandwidth: 30, lowpass: 3200 },
                    { type: 'pad', profile: 'warm', bandwidth: 30, lowpass: 2600, gain: -1.5 },
                ],
                base: [55, 67], center: 67, size: 3, attack: 0.8, release: 1, vel: 0.65,
            },
            // Pas de glide: 80-150 ms natural [15]. Si no se solapen, no llisquen [15].
            bass: {
                inst: [
                    { type: 'bass808', length: 2.8, drive: 2.4, decay: 2.6 },
                    { type: 'bass808', length: 2.4, drive: 3.6, decay: 2 },
                    { type: 'bass808', length: 1.8, drive: 1.6, decay: 1.4, drop: 0.16, gain: 4.5 },
                ],
                range: [24, 48], center: 31, kind: 'follow', glide: 0.11, slide: 0.22, release: 0.05, maxSteps: 12,
                // Cada compas en fa servir dos o tres, de manera que les figures es
                // distingeixen pel segon cop. Sobre una triada, `s` es l'octava [J].
                figures: [
                    ['r', 'r', 'f', 'r', 'o', 'r', 's', 'r'],
                    ['r', 'o', 'r', 'O', 'r', 'r', 'f', 'R'],
                    ['r', 'f', 'O', 'r', 'r', 't', 'r', 'n'],
                    ['r', 't', 'r', 'f', 'r', 'o', 'f', 'n'],
                    ['r', 'a', 'r', 'o', 'R', 't', 'r', 'f'],
                ],
            },
            lead: {
                inst: [
                    { type: 'bell', model: 'musicbox' },
                    { type: 'flute', breath: 0.1, vibratoCents: 10, gain: -4 },
                    { type: 'bell', model: 'glock', gain: -1 },
                ],
                range: [64, 91], center: 76, kind: 'motif', bars: 2, release: 0.4, vel: 0.8,
                rhythms: ['x..x..x...x.x...x..x..x.........', 'x...x...x.x.....x...x...x.x.x...'],
            },
            counter: {
                inst: [
                    { type: 'pluck', damp: 0.55, decay: 0.994, length: 1.2, tone: 4200 },
                    { type: 'bell', model: 'marimba', gain: -1 },
                    { type: 'bell', model: 'kalimba', gain: -0.5 },
                ],
                range: [55, 84], center: 67, kind: 'arp', release: 0.2, vel: 0.65,
                patterns: ['0.1.2.1.0.1.2.1.', '0..1..2.0..1..2.', '0.2.1.2.0.2.1.2.'],
                rhythms: ['................x..x..x.x---....'],
            },
        },
        // La melodia no falta mai: aqui es la identitat del beat [36].
        arrangement: { dropProb: 0.5, fillProb: 0.9, optional: { lead: 0, pad: 0.4, counter: 0.4 } },
        // Aqui la melodia es la identitat del beat: no es guarda per a la tornada, i la
        // intro es ella sola abans que entri tot [36].
        sections: {
            intro: { drums: 'none', chords: true, lead: true },
            verse: { drums: 'full', bass: true, chords: true, lead: true },
            verse2: { drums: 'full', perc: true, bass: true, chords: true, lead: true },
            hook: { drums: 'full', perc: true, bass: true, chords: true, pad: true, lead: true, counter: true },
        },
        mix: {
            levels: { kick: -1, snare: -6, clap: -3, hat: -11, ohat: -13, perc: -12, crash: -15, bass: -3, chords: -6, pad: -13, lead: -6, counter: -9, fx: -12 },
            pans: { hat: 0.1, ohat: -0.14, perc: -0.3, lead: 0.1, counter: -0.22 },
            reverb: { seconds: 1.5, damp: 6000, dampEnd: 1700, predelay: 0.02 },
            reverbSends: { clap: -14, snare: -14, lead: -10, counter: -14, chords: -13, pad: -14 },
            delay: { steps: 3, feedback: 0.32, tone: 3200 },
            delaySends: { lead: -13, perc: -14 },
            duck: { bass: -3, music: -2.5, hold: 0.02, release: 0.09 },
            drums: { drive: 1.25, threshold: -14, ratio: 3, attack: 0.01, release: 0.09 },
            trim: -0.95,
        },
    },

    // -------------------------------------------------------------------- Drill
    drill: {
        name: 'Drill',
        // 140-150 [27], 138-145 [29].
        bpm: { default: 142, min: 136, max: 150 },
        groove: {
            swing: { default: 0.5 },
            // La palmada, una mica rere la caixa [27].
            offsetMs: { clap: 9 },
            jitterMs: 1,
            velJitter: 0.06,
        },
        harmony: {
            mode: 'phrygian',
            keys: [0, 2, 4, 5, 7, 9, 10],
            progressions: [
                { chords: ['i:m', 'bII:M', 'bVI:M', 'V:M'], each: 2 },
                { chords: ['i:m', 'bVI:M', 'bVII:M', 'i:m'], each: 2 },
                { chords: ['i:m', 'i:m', 'bII:M', 'iv:m'], each: 2 },
            ],
        },
        kit: {
            kick: { synth: 'kick', f0: 54, decay: 0.36, attack: 1.5, sigh: 0.05, click: 0.5, clickTone: 5000, drive: 1.7 },
            snare: {
                synth: 'snare', modes: [[250, 1, 0.09], [470, 0.7, 0.06]], body: 0.55, noise: 1,
                noiseDecay: 0.12, noiseLP: 12000, noiseHP: 1700, snap: 1, drive: 2,
                eq: [['peak', 4200, 1, 3]],
            },
            clap: { synth: 'clap', tail: 0.055, freq: 1350 },
            hat: { synth: 'hat', decay: 0.034, hp: 8400, metal: 1, noise: 0.15 },
            ohat: { synth: 'hat', decay: 0.2, hp: 8000, metal: 1, noise: 0.15 },
            perc: { synth: 'rim', freqs: [1900, 760], t60: 0.035, tick: 0.4 },
            crash: { synth: 'cymbal', decay: 1.6 },
        },
        // La caixa al 3, i al segon compas al 4: el segon cop desplacat es la firma
        // [27][28]. Bombos com a anacrusi [28]. Hats sincopats amb rafegues i forats,
        // no rodolons constants [29].
        grooves: [
            {
                kick: ['9.....7...8..7..', '..9...7..9......'],
                snare: ['........9.......', '............9...'],
                clap: ['........9.......', '............9...'],
                hat: ['7.6..5.7.6.T.6..', '7..6.5.7.6..7.T.'],
            },
            {
                kick: ['9.....8..7......', '9..7....8...7...'],
                snare: ['........9.......', '............9..5'],
                clap: ['........9.......', '............9...'],
                hat: ['7..5.67.5..6T.7.', '7.6.5..7.T.6.5..'],
                perc: ['...........6....', '.....6..........'],
            },
            {
                kick: ['9..7..7...8.....', '..9.....7..8....'],
                snare: ['........9.......', '............9...'],
                clap: ['........9.......', '............9...'],
                hat: ['7.6.T.7..6..7.5.', '7..6.5.T.6.7.5.d'],
                ohat: ['..............6.', '................'],
            },
        ],
        fills: [
            { from: 8, snare: '........9..7.7..', hat: '7.6.5.7.T.T.T.T.' },
            { from: 12, snare: '............9.d.', perc: '..............77' },
            { from: 12, hat: '7..6.5.7.6..TdTd' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'pad', profile: 'strings', bandwidth: 24, lowpass: 2600 },
                    { type: 'pad', profile: 'choir', bandwidth: 40, lowpass: 2000, gain: -1 },
                ],
                base: [52, 64], center: 58, size: 3, attack: 0.3, release: 0.6, vel: 0.85, sustained: true,
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'choir', bandwidth: 46 },
                    { type: 'pad', profile: 'glass', bandwidth: 22, lowpass: 3000 },
                ],
                base: [55, 67], center: 67, size: 2, attack: 0.7, release: 1, vel: 0.6,
            },
            // Glide selectiu: "el glide constant treu contrast" [28].
            bass: {
                inst: [
                    { type: 'bass808', length: 2.8, drive: 2.8, decay: 2.4 },
                    { type: 'bass808', length: 2.4, drive: 3.8, decay: 2.1 },
                    { type: 'bass808', length: 2.8, drive: 1.8, decay: 2.6, drop: 0.04, gain: 1.5 },
                ],
                range: [24, 48], center: 31, kind: 'follow', glide: 0.13, slide: 0.45, release: 0.05, maxSteps: 10,
                // Fonamental, tercera menor i quinta [28], i el mig to d'aproximacio [J].
                figures: [
                    ['r', 'f', 'r', 'n', 'r', 't', 'f', 'r'],
                    ['r', 'r', 't', 'f', 'r', 'n', 'r', 'r'],
                    ['r', 't', 'f', 'r', 'o', 'r', 'n', 'r'],
                    ['r', 'o', 'f', 'r', 't', 'r', 'f', 'n'],
                    ['r', 'a', 'f', 'r', 'T', 'r', 'n', 'r'],
                ],
            },
            // Motiu descendent de tres notes [27], fonamental, tercera i quinta i una
            // nota de tensio [28].
            lead: {
                inst: [
                    { type: 'piano', bright: 0.5, length: 2.2, b: 0.0007, eq: [['lp', 4800, 0.7]], crushed: { bits: 12, rate: 32000 } },
                    { type: 'piano', bright: 0.35, length: 2.4, b: 0.0014, eq: [['lp', 3200, 0.7]], crushed: { bits: 12, rate: 32000 } },
                    { type: 'bell', model: 'bell', t60: 1.4, gain: 1.5 },
                ],
                range: [58, 88], center: 72, kind: 'motif', bars: 2, release: 0.35, vel: 0.85,
                shapes: [[4, 2, 0], [4, 3, 1, 0], [2, 1, 0, 1]],
                rhythms: ['x-..x-..x-......x-..x-..x-..x-..', 'x--.x--.x---....x--.x--.x---....'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'bell', t60: 1.6 },
                    { type: 'bell', model: 'glock', t60: 2, gain: -1 },
                    { type: 'pluck', damp: 0.5, decay: 0.993, length: 0.8, tone: 3600, gain: -1 },
                ],
                range: [70, 96], center: 84, kind: 'answer', bars: 2, release: 0.4, vel: 0.6,
                shapes: [[0, 1, 0], [2, 1]],
                rhythms: ['........................x..x....'],
                patterns: ['0..1..2.........', '2..1..0.........'],
            },
        },
        // El motiu de piano tampoc: es el que el fa drill [27].
        arrangement: { dropProb: 0.55, fillProb: 0.8, optional: { lead: 0, pad: 0.4, counter: 0.35 } },
        sections: {
            intro: { drums: 'none', chords: true, lead: true },
            verse: { drums: 'full', bass: true, chords: true, lead: true },
            verse2: { drums: 'full', perc: true, bass: true, chords: true, lead: true, counter: true },
            hook: { drums: 'full', perc: true, bass: true, chords: true, pad: true, lead: true, counter: true },
        },
        mix: {
            levels: { kick: -1.5, snare: -3, clap: -6, hat: -11, ohat: -13, perc: -11, crash: -15, bass: -3.5, chords: -5, pad: -14, lead: -4, counter: -10, fx: -12 },
            pans: { hat: -0.1, ohat: 0.14, perc: 0.3, counter: 0.32, lead: -0.08 },
            reverb: { seconds: 1.7, damp: 5000, dampEnd: 1400, predelay: 0.024 },
            reverbSends: { snare: -16, clap: -13, lead: -11, counter: -8, chords: -12, pad: -11 },
            delay: { steps: 3, feedback: 0.3, tone: 2600 },
            delaySends: { lead: -16, counter: -11, perc: -15 },
            duck: { bass: -3, music: -2, hold: 0.02, release: 0.08 },
            drums: { drive: 1.3, threshold: -14, ratio: 3, attack: 0.008, release: 0.08 },
            trim: -1.45,
        },
    },

    // ------------------------------------------------------------------- G-funk
    gfunk: {
        name: 'G-funk',
        bpm: { default: 94, min: 88, max: 102 },   // 90-100 [18]
        groove: { swing: { default: 0.56 }, offsetMs: { clap: 5 }, stepMs: { hat: 2 }, jitterMs: 2, velJitter: 0.07 },
        harmony: {
            mode: 'dorian',
            keys: [0, 2, 4, 5, 7, 9],
            // Harmonia convencional [18]: vamps de dos acords i girs de ii-V.
            progressions: [
                { chords: ['i:m7', 'IV:9'], each: 2 },
                { chords: ['i:m9', 'IV:9', 'i:m9', 'bVII:9'], each: 1 },
                { chords: ['i:m7', 'bIII:maj7', 'bVII:9', 'IV:9'], each: 1 },
            ],
        },
        kit: {
            kick: { synth: 'kick', f0: 55, decay: 0.42, attack: 0.9, sigh: 0.06, click: 0.28, drive: 1.5 },
            // Molta caixa [18].
            snare: {
                synth: 'snare', modes: [[190, 1, 0.12], [340, 0.75, 0.08]], body: 0.7, noise: 1,
                noiseDecay: 0.2, noiseLP: 9500, noiseHP: 800, snap: 0.8, drive: 1.8,
            },
            clap: { synth: 'clap', tail: 0.1, freq: 1050 },
            hat: { synth: 'hat', decay: 0.05, hp: 7200, metal: 0.8, noise: 0.25 },
            ohat: { synth: 'hat', decay: 0.28, hp: 7000, metal: 0.8, noise: 0.25 },
            sleigh: { synth: 'sleigh' },   // Cascavells [18]
            shaker: { synth: 'shaker', decay: 0.06 },
            tom: { synth: 'tom', f0: 130, decay: 0.3 },
            crash: { synth: 'cymbal', decay: 1.5 },
        },
        grooves: [
            {
                kick: ['9..5..9...9.....', '9.....9..5..9...'],
                snare: ['....9.......9...', '....9.......9...'],
                clap: ['....9.......9...', '....9.......9...'],
                hat: ['7.5.7.5.7.5.7.55', '7.5.7.5.7.5.7.5.'],
                sleigh: ['..7...7...7...7.', '..7...7...7...7.'],
            },
            {
                kick: ['9.....9.5.9.....', '9..6..9.....9.5.'],
                snare: ['....9.......9...', '....9..4....9...'],
                clap: ['....9.......9...', '....9.......9...'],
                hat: ['7575757575757575', '7575757575757575'],
                ohat: ['..............6.', '................'],
                sleigh: ['..7...7...7...7.', '..7...7...7...7.'],
            },
        ],
        fills: [
            { from: 12, snare: '............9.79', kick: '9..5..9...9.....' },
            { from: 8, snare: '........9.......', tom: '..........9.7.5.' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'epiano', length: 2.4, eq: [['lp', 5000, 0.7]] },
                    { type: 'organ', drawbars: [8, 8, 8, 0, 0, 0, 0, 0, 0], perc: 0.4, click: 0.3, length: 2.4, eq: [['lp', 4800, 0.7], ['hp', 140, 0.7]], gain: 2 },
                    { type: 'epiano', tine: 18, body: 1.1, length: 2.4, eq: [['lp', 6200, 0.7]] },
                ],
                range: [48, 84], layers: [0.45, 0.8], center: 62, size: 4, strum: 5, release: 0.2,
                rhythms: ['....x-..x-.x-...', '....x---..x-....', 'x-......x-.x-...'],
                arpProb: 0.25, vel: 0.95,
                arps: ['....0-1-2-3-....', '0-2-1-3-....2-1-', '..0-1-2-....3-2-', '0.1.2.3.2.1.0...'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'choir', bandwidth: 34, lowpass: 2800 },
                    { type: 'pad', profile: 'strings', bandwidth: 28, lowpass: 3000 },
                ],
                base: [55, 67], center: 64, size: 3, attack: 0.8, release: 1, vel: 0.7,
            },
            bass: {
                inst: [
                    { type: 'subtractive', cutoff: 260, envAmount: 1300, envTau: 0.11, res: 0.2, length: 1.6, sustain: 0.75, decay: 1.2, sub2: 0.7 },
                    { type: 'subtractive', cutoff: 200, envAmount: 1100, envTau: 0.12, res: 0.35, length: 1.6, sustain: 0.7, decay: 1.2, sub2: 0.6, square: 1, gain: -0.5 },
                ],
                range: [26, 50], center: 36, kind: 'pattern', glide: 0.07, release: 0.06,
                // Baix greu [18] que llisca a l'octava i a la quinta [J].
                patterns: [
                    'r--.r-.R-.f-.o-.', 'r---..r-.F-.o-R-', 'r--.f-.r-.S-.R-.',
                    'r-.r-.O-.r-.F-s-', 'r---.T-.f--.R-..',
                    { text: 'r--r--o---F-....r-----R--f--O-..', grooves: [0] },
                    { text: 'r-----r-F-o-....r--r--S-....r-O-', grooves: [1] },
                ],
            },
            // La lead aguda amb portamento [18][19]: es l'unica veu sintetitzada en viu,
            // perque un sampler no pot lliscar d'una nota a l'altra sense tornar a atacar.
            lead: {
                inst: [
                    { type: 'mono', wave: 'sawtooth', detuneCents: 1, cutoff: 3200, glide: 0.07, vibratoHz: 5.6, vibratoCents: 18 },
                    { type: 'mono', wave: 'square', detuneCents: 2, cutoff: 2400, glide: 0.08, vibratoHz: 5.4, vibratoCents: 16, gain: -5 },
                    { type: 'mono', wave: 'triangle', detuneCents: 0.5, cutoff: 6000, glide: 0.07, vibratoHz: 5.8, vibratoCents: 24, gain: -0.5 },
                ],
                range: [72, 96], center: 84, kind: 'motif', bars: 2, mono: true, vel: 0.85,
                rhythms: ['x-------x---x---x-----------....', 'x---x---x-------....x---x-------'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'vibes', t60: 1.2 },
                    { type: 'flute', harmonics: [1, 0.04], breath: 0.06, chiff: 0.15, vibratoCents: 20, gain: -7.5 },
                    { type: 'bell', model: 'glock', t60: 1.4 },
                ],
                range: [64, 88], center: 76, kind: 'answer', bars: 2, release: 0.3, vel: 0.55,
                rhythms: ['........................x-x-x---'],
                patterns: ['0...2...1...3...', '....0.1.2.......'],
            },
        },
        // La lead amb portamento es el G-funk [18]: no falta mai.
        arrangement: { dropProb: 0.25, fillProb: 0.7, optional: { lead: 0, pad: 0.4, counter: 0.4 } },
        mix: {
            levels: { kick: -1, snare: -3, clap: -6, hat: -14, ohat: -15, sleigh: -17, shaker: -19, tom: -6, crash: -15, bass: -2, chords: -9, pad: -18, lead: -16, counter: -15, fx: -14 },
            pans: { hat: 0.14, ohat: 0.14, sleigh: -0.3, shaker: 0.3, tom: -0.15, counter: 0.3, lead: 0.05 },
            reverb: { seconds: 1.2, damp: 5200, dampEnd: 1500, predelay: 0.018 },
            reverbSends: { snare: -15, clap: -12, lead: -13, counter: -10, chords: -15, pad: -13 },
            delay: { steps: 3, feedback: 0.3, tone: 3000 },
            delaySends: { lead: -14, counter: -14 },
            duck: { bass: -5, music: -2, hold: 0.03, release: 0.1 },
            drums: { drive: 1.25, threshold: -15, ratio: 3, attack: 0.012, release: 0.11 },
            chorus: { rate: 0.8, depthMs: 1.4, mix: 0.3 },
            trim: -0.15,
        },
    },

    // ------------------------------------------------------------------- Dembow
    dembow: {
        name: 'Dembow',
        // Reggaeton 85-100, dembow dominica 115-130 [31]: per aixo el marge es tan ample.
        bpm: { default: 98, min: 86, max: 128 },
        groove: { swing: { default: 0.5 }, jitterMs: 1, velJitter: 0.05 },
        harmony: {
            mode: 'minor',
            keys: [0, 2, 4, 5, 7, 9, 10],
            // Maxim quatre acords, i aquestes tres [37].
            progressions: [
                { chords: ['bVI:M', 'iv:m', 'i:m', 'bVII:M'], each: 1 },
                { chords: ['bVI:M', 'i:m', 'bVII:M', 'bVII:M'], each: 1 },
                { chords: ['i:m', 'bVII:M'], each: 2 },
            ],
        },
        kit: {
            kick: { synth: 'kick', f0: 58, decay: 0.34, attack: 1.1, sigh: 0.05, click: 0.5, clickTone: 4200, drive: 1.8 },
            // Sec, cruixent i mostrejat [37].
            snare: {
                synth: 'snare', modes: [[220, 1, 0.08], [410, 0.75, 0.05]], body: 0.7, noise: 0.9,
                noiseDecay: 0.11, noiseLP: 9000, noiseHP: 1200, snap: 1, drive: 2.5,
                eq: [['peak', 2500, 1, 3]], crushed: { bits: 12, rate: 32000 },
            },
            hat: { synth: 'hat', decay: 0.04, hp: 7600, metal: 0.7, noise: 0.3 },
            ohat: { synth: 'hat', decay: 0.16, hp: 7200, metal: 0.7, noise: 0.3 },
            shaker: { synth: 'shaker', decay: 0.05, hp: 5000 },
            timbale: { synth: 'timbale', f0: 560 },    // Percussio llatina [37]
            conga: { synth: 'tom', f0: 215, decay: 0.2, drop: 0.25, dropTau: 0.012, slap: 0.5, modes: [[1.55, 0.4, 0.45]] },
            guiro: { synth: 'guiro' },
            crash: { synth: 'cymbal', decay: 1.3 },
        },
        // Bombo a cada temps i caixa als passos 4, 7, 12 i 15 [31]. [37] en suggereix
        // uns altres; aquest es el que dona el 3+3+2 de la tradicio [30].
        grooves: [
            {
                kick: ['9...9...9...9...', '9...9...9...9...'],
                snare: ['...8..9....8..9.', '...8..9....8..9.'],
                hat: ['..7...7...7...7.', '..7...7...7...7.'],
                shaker: ['6.4.6.4.6.4.6.4.', '6.4.6.4.6.4.6.4.'],
            },
            {
                kick: ['9...9...9...9...', '9...9...9...9.7.'],
                snare: ['...8..9....8..9.', '...8..9....8..9.'],
                hat: ['..7...7...7...7.', '..7...7...7...7.'],
                ohat: ['..............6.', '................'],
                conga: ['......6...6.....', '...6......6.6...'],
            },
            {
                kick: ['9...9...9...9...', '9...9...9.......'],
                snare: ['...8..9....8..9.', '...8..9....8.9.9'],
                hat: ['7.7.7.7.7.7.7.7.', '7.7.7.7.7.7.7.7.'],
                guiro: ['9.......9.......', '9.......9.......'],
            },
        ],
        fills: [
            { from: 8, timbale: '........9.7.9.79', kick: '9...9...9.......' },
            { from: 12, timbale: '............9797', snare: '...8..9....8....' },
        ],
        parts: {
            // El skank: acords a contratemps [37].
            chords: {
                inst: [
                    { type: 'pluck', damp: 0.45, decay: 0.993, pick: 0.2, length: 0.9, tone: 5200 },
                    { type: 'pluck', damp: 0.62, decay: 0.99, pick: 0.3, length: 0.6, tone: 3800, gain: -1.5 },
                    { type: 'subtractive', cutoff: 1400, envAmount: 2600, envTau: 0.05, attack: 0.002, decay: 0.3, sustain: 0.15, length: 0.6, sub2: 0, square: 1, detune: 0.004, gain: 2 },
                ],
                range: [52, 84], layers: [0.8], center: 64, size: 3, strum: 4, release: 0.1,
                rhythms: ['..x...x...x...x.', '...x..x....x..x.', '..x...x.x...x...'],
                // Arpegiats, pero als mateixos contratemps, per no perdre el skank [J].
                // Mes d'1: totes les notes cauen fora de temps (x0.8), i el sostre es 1.
                arpProb: 0.2, vel: 1.1,
                arps: ['..0...1...2...1.', '..2...1...0...1.', '...0..1....2..1.', '..0.1.2...0.1.2.'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'warm', bandwidth: 30, lowpass: 2200 },
                    { type: 'pad', profile: 'glass', bandwidth: 20, lowpass: 2800, gain: 1 },
                ],
                base: [55, 67], center: 62, size: 3, attack: 0.5, release: 0.7, vel: 0.75,
            },
            // Segueix el bombo, amb moviment, un 808 net i afinat [31].
            bass: {
                inst: [
                    { type: 'bass808', length: 2, drive: 1.5, decay: 2 },
                    { type: 'bass808', length: 1.6, drive: 2.2, decay: 1.4, drop: 0.14 },
                    { type: 'subtractive', cutoff: 260, envAmount: 900, envTau: 0.08, res: 0.2, length: 1.2, sustain: 0.6, decay: 0.9, sub2: 0.7, square: 1, gain: 3.5 },
                ],
                range: [26, 48], center: 33, kind: 'pattern', glide: 0.06, release: 0.04,
                // El 3+3+2 [30], sencer o doble, i el baix que va amb el bombo [31].
                patterns: [
                    'r-----r-----r---', 'r---..r-..f-r---', 'r-----f-----r-o-',
                    'r---r---r---r-o-', 'r--r--r-f--f--r-', 'r---r---t---f---r---r---f---n---',
                    'r-----r-f-----R-',
                ],
            },
            lead: {
                inst: [
                    { type: 'subtractive', cutoff: 1100, envAmount: 2600, envTau: 0.08, attack: 0.002, decay: 0.45, sustain: 0.2, length: 0.8, sub2: 0, square: 1, detune: 0.003 },
                    { type: 'bell', model: 'marimba', gain: -1.5 },
                    { type: 'flute', harmonics: [1, 0.04], breath: 0.06, chiff: 0.2, vibratoCents: 18, gain: -5 },
                ],
                range: [64, 88], center: 74, kind: 'motif', bars: 2, release: 0.12, vel: 0.8,
                rhythms: ['x..x..x.x..x..x.x..x..x...x.....', 'x.x...x.x...x...x..x..x.........'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'kalimba' },
                    { type: 'bell', model: 'musicbox', gain: -1 },
                    { type: 'bell', model: 'glock', t60: 1.4 },
                ],
                range: [64, 91], center: 79, kind: 'arp', release: 0.2, vel: 0.55,
                patterns: ['0..1..2.0..1..2.', '2..1..0.2..1..0.'],
                rhythms: ['........................x..x..x.'],
            },
        },
        arrangement: { dropProb: 0.45, fillProb: 0.85, optional: { lead: 0.3, pad: 0.4, counter: 0.35 } },
        mix: {
            levels: { kick: -1, snare: -4, hat: -12, ohat: -14, shaker: -16, timbale: -10, conga: -9, guiro: -14, crash: -16, bass: -4, chords: -4, pad: -13, lead: -9, counter: -12, fx: -13 },
            pans: { hat: 0.12, ohat: 0.12, shaker: -0.22, timbale: -0.26, conga: 0.28, guiro: 0.34, counter: 0.32, lead: -0.08 },
            reverb: { seconds: 0.9, damp: 5400, dampEnd: 1500, predelay: 0.012 },
            reverbSends: { snare: -19, timbale: -14, conga: -15, chords: -15, lead: -12, counter: -11, pad: -13 },
            delay: { steps: 3, feedback: 0.25, tone: 3000 },
            delaySends: { lead: -15, chords: -19 },
            duck: { bass: -6, music: -2.5, hold: 0.02, release: 0.09 },
            drums: { drive: 1.3, threshold: -15, ratio: 3.2, attack: 0.008, release: 0.09 },
            trim: 0.25,
        },
    },

    // --------------------------------------------------------------- Old school
    oldschool: {
        name: 'Old school',
        // Tutorial d'electro a 120 [33]. El marge i el patro son [J].
        bpm: { default: 104, min: 92, max: 120 },
        groove: { swing: { default: 0.52 }, jitterMs: 0.5, velJitter: 0.03 },
        harmony: {
            mode: 'minor',
            keys: [0, 2, 4, 5, 7, 9],
            progressions: [
                { chords: ['i:m', 'i:m', 'bVII:M', 'i:m'], each: 1 },
                { chords: ['i:m', 'bVI:M', 'bVII:M', 'i:m'], each: 1 },
                { chords: ['i:m', 'iv:m'], each: 2 },
            ],
        },
        kit: {
            // L'808 de les fonts, sense disfresses [1][5][23].
            kick: { synth: 'kick', f0: 50, decay: 0.8, attack: 1.2, sigh: 0.06, click: 0.28, drive: 1.3 },
            snare: {
                synth: 'snare', modes: [[238, 1, 0.11], [459, 0.7, 0.07]], body: 0.8, noise: 0.85,
                noiseDecay: 0.15, noiseLP: 12000, noiseHP: 1800, snap: 0.4, drive: 1.3,
            },
            clap: { synth: 'clap', tail: 0.09, freq: 1000 },
            hat: { synth: 'hat', decay: 0.045, hp: 7800, metal: 1, noise: 0.05 },
            ohat: { synth: 'hat', decay: 0.32, hp: 7400, metal: 1, noise: 0.05 },
            cowbell: { synth: 'cowbell' },
            crash: { synth: 'cymbal', decay: 1.4 },
        },
        grooves: [
            {
                kick: ['9.....9...9.....', '9.....9.9...9...'],
                snare: ['....9.......9...', '....9.......9...'],
                clap: ['....9.......9...', '....9.......9...'],
                hat: ['7.7.7.7.7.7.7.7.', '7.7.7.7.7.7.7.7.'],
                ohat: ['..............7.', '..............7.'],
                cowbell: ['..7.....7.7.....', '..7.....7.7...7.'],
            },
            {
                kick: ['9..9..9...9.....', '9.....9...9..9..'],
                snare: ['....9.......9...', '....9.......9.9.'],
                clap: ['....9.......9...', '....9.......9...'],
                hat: ['7777777777777777', '7777777777777777'],
                cowbell: ['7...7...7.7.7...', '7...7...7.7.7...'],
            },
        ],
        fills: [
            { from: 8, snare: '........9.9.9999', hat: '7.7.7.7.........' },
            { from: 12, clap: '............9.99' },
        ],
        parts: {
            chords: {
                inst: [
                    { type: 'subtractive', cutoff: 900, envAmount: 3400, envTau: 0.07, attack: 0.002, decay: 0.4, sustain: 0.28, length: 0.8, sub2: 0, detune: 0.005 },
                    { type: 'brass', cutoff: 600, envAmount: 4600, envTau: 0.15, length: 0.9, gain: -2.5 },
                    { type: 'subtractive', cutoff: 700, envAmount: 3000, envTau: 0.06, attack: 0.002, decay: 0.35, sustain: 0.2, length: 0.7, sub2: 0, square: 1, detune: 0.008, gain: 2.5 },
                ],
                range: [52, 84], layers: [0.85], center: 64, size: 3, strum: 2, release: 0.1,
                rhythms: ['x.....x...x.....', 'x.....x.........', '..........x...x.'],
                // Tres notes sobre quatre temps, i l'arpegiador a semicorxeres [J].
                arpProb: 0.35, vel: 0.8,
                arps: ['0.1.2.0.1.2.0.1.', '0...1...2...1...', '0.2.1.2.0.2.1.2.', '0.1.2.3.2.1.....', '0123012301230123'],
            },
            pad: {
                inst: [
                    { type: 'pad', profile: 'glass', bandwidth: 18, lowpass: 3000 },
                    { type: 'pad', profile: 'strings', bandwidth: 16, lowpass: 3600, gain: -1.5 },
                ],
                base: [55, 67], center: 64, size: 3, attack: 0.3, release: 0.5, vel: 0.65,
            },
            bass: {
                inst: [
                    { type: 'subtractive', cutoff: 200, envAmount: 900, envTau: 0.08, res: 0.42, length: 1.2, sustain: 0.6, decay: 0.8, sub2: 0.6, square: 1 },
                    { type: 'subtractive', cutoff: 240, envAmount: 1200, envTau: 0.09, res: 0.3, length: 1.2, sustain: 0.55, decay: 0.8, sub2: 0.5, gain: 3 },
                    { type: 'bass808', length: 1.6, drive: 1.6, decay: 1.4, gain: -4.5 },
                ],
                range: [28, 50], center: 36, kind: 'pattern', release: 0.04,
                // Octaves a corxeres, el baix de l'electro, i les lligades als bombos [J].
                patterns: [
                    'r...r.r.....f.r.', 'r.r...r...f.r...', 'r...r.r.o.r.f.r.',
                    'r.o.r.o.r.o.r.o.', 'r.o.r.o.f.o.r.o.',
                    { text: 'r.o...r.o.r.o...r.o...r.r.o.r.o.', grooves: [0] },
                    { text: 'r..r..r.o.r.o...r.o...r.o.r..r.o', grooves: [1] },
                ],
            },
            lead: {
                inst: [
                    { type: 'subtractive', cutoff: 1500, envAmount: 2400, envTau: 0.1, attack: 0.004, decay: 0.6, sustain: 0.45, length: 0.9, sub2: 0, square: 1, detune: 0.002 },
                    { type: 'subtractive', cutoff: 2000, envAmount: 2800, envTau: 0.12, attack: 0.004, decay: 0.7, sustain: 0.5, length: 0.9, sub2: 0, detune: 0.006 },
                    { type: 'brass', cutoff: 700, envAmount: 3800, length: 0.9, gain: -1 },
                ],
                range: [64, 88], center: 76, kind: 'motif', bars: 2, release: 0.1, vel: 0.8,
                rhythms: ['x-x-..x-x-..x-..x-x-..x-x-......', 'x...x...x.x.x...x...x...x.......'],
            },
            counter: {
                inst: [
                    { type: 'bell', model: 'musicbox', t60: 1 },
                    { type: 'bell', model: 'glock', t60: 1.4 },
                ],
                range: [64, 88], center: 79, kind: 'arp', release: 0.2, vel: 0.55,
                patterns: ['0.1.2.3.2.1.0.1.', '0...2...1...2...'],
                rhythms: ['................x.x.x...x---....'],
            },
        },
        arrangement: { dropProb: 0.35, fillProb: 0.8, optional: { lead: 0.3, pad: 0.4, counter: 0.35 } },
        mix: {
            levels: { kick: -0.5, snare: -5, clap: -5, hat: -13, ohat: -14, cowbell: -13, crash: -16, bass: -5, chords: -8, pad: -15, lead: -10, counter: -13, fx: -15 },
            pans: { hat: 0.1, ohat: 0.1, cowbell: -0.24, counter: 0.3, lead: 0.1 },
            reverb: { seconds: 0.8, damp: 6000, dampEnd: 2200, predelay: 0.01 },
            reverbSends: { clap: -15, snare: -18, cowbell: -16, chords: -15, lead: -14, counter: -11, pad: -15 },
            delay: { steps: 3, feedback: 0.26, tone: 3400 },
            delaySends: { lead: -16, cowbell: -20 },
            duck: { bass: -4, music: -1.5, hold: 0.02, release: 0.09 },
            drums: { drive: 1.15, threshold: -14, ratio: 2.6, attack: 0.012, release: 0.1 },
            trim: 1.05,
        },
    },
};

/**
 * El que es tria a la pagina, i en aquest ordre. Els estils d'una familia han de tenir
 * marges de BPM que se solapin: si hi hagues un forat, amb un BPM de dins no en podria
 * sonar cap. El BPM nomes es pot triar a beat-test.html: a la pagina sempre es aleatori.
 */
export const FAMILIES = {
    boombap: {
        name: 'Boom bap',
        styles: ['boombap', 'hardcore', 'lofi'],
    },
    trap: {
        name: 'Trap',
        styles: ['trap', 'drill'],
    },
    festa: {
        name: 'Festa',
        styles: ['gfunk', 'oldschool', 'dembow'],
    },
};

export const DEFAULT_FAMILY = 'boombap';

/** El marge de BPM d'una familia, que es el de tots els seus estils junts. */
export function familyBpm(family) {
    const marges = FAMILIES[family].styles.map((id) => STYLES[id].bpm);
    return {
        min: Math.min(...marges.map(({ min }) => min)),
        max: Math.max(...marges.map(({ max }) => max)),
    };
}

/** Quants segons dura un compas de 4/4. */
export function barSeconds(bpm) {
    return (4 * 60) / bpm;
}

/**
 * L'estil que sonara en una sessio i a quin BPM, tots dos a l'atzar. Amb un BPM triat
 * nomes hi entren els estils que hi arriben; amb null, en surt un de qualsevol del marge
 * de l'estil. `last` es l'estil de la sessio d'abans, que no es repeteix si se'n pot triar cap altre.
 */
export function pickStyle(family, bpm, last) {
    const possibles = FAMILIES[family].styles.filter((id) => (
        bpm === null || (bpm >= STYLES[id].bpm.min && bpm <= STYLES[id].bpm.max)));
    const altres = possibles.filter((id) => id !== last);
    const opcions = altres.length > 0 ? altres : possibles;
    const style = opcions[Math.floor(Math.random() * opcions.length)];
    const { min, max } = STYLES[style].bpm;
    return { style, bpm: bpm ?? min + Math.floor(Math.random() * (max - min + 1)) };
}
