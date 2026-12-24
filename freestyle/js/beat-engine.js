// El motor dels beats: la barreja en viu, el planificador i el control de sessio.
//
//   const beat = createBeat({ style: 'boombap', bpm: 92, seed: 1234, context });
//   beat.start();  beat.pause();  beat.resume();  await beat.stop({ fade: true });
//
// `context` el crea la pagina dins del clic (vegeu despertarAudio a freestyle.js):
// fora d'un gest de l'usuari, el navegador el deixaria mut [11].
//
// QUE HI HA A CADA FITXER. beat-synth.js fa els sons, beat-compose.js decideix que
// sona, beat-styles.js son les dades, i aquest fitxer ho fa sonar a l'hora.
//
// COM SONA UNA NOTA. Tot, tambe el piano i les cordes, es renderitza a AudioBuffers
// una vegada per sessio, i una nota es una sola font i un guany. Es el que permet
// fer-ho anar en un mobil: el cost en viu no depen de com de ric sigui el so. L'unic
// instrument de debo en viu es la lead del G-funk, que ha de lliscar entre notes.
//
// LA MATEIXA RUTA PER A TOT. El motor accepta qualsevol BaseAudioContext, o sigui que
// `renderOffline` mesura el graf de veritat, amb els compressors i la reverb, i no
// pas una copia que podria no coincidir amb el que es sent.
//
// Les etiquetes [n] son les fonts de docs/beat-research.md.

import * as synth from './beat-synth.js?v=dev';
import { createComposer } from './beat-compose.js?v=dev';
import { STYLES } from './beat-styles.js?v=dev';

// Un temporitzador cada 25 ms i 100 ms d'anticipacio [11]. Si la sortida va amb molta
// latencia, s'anticipa mes (vegeu `lookahead`).
const TICK_MS = 25;
const LOOKAHEAD = 0.1;

// Amb quanta antelacio es compon el compas seguent. Ha de ser mes que el que una veu
// es pot avancar (microtiming negatiu), i prou curt per no acumular res.
const BAR_MARGIN = 0.5;

// Mes tard d'aixo, una nota ja no s'hi posa: sona pitjor un cop fora de lloc que un
// cop que falta. Nomes passa si el fil principal s'ha encallat.
const TOO_LATE = 0.05;

// Quants cops diferents de cada veu: els hats, que sonen a cada moment, son els que
// mes es delaten si son identics.
const VARIANTS = { hat: 4, snare: 3, clap: 3, kick: 2, crash: 1 };

// Quanta estona pot treballar el renderitzat abans de deixar respirar la pagina.
const SLICE_MS = 10;

const dbToGain = (db) => 10 ** (db / 20);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const velToGain = (vel) => vel ** 1.5;

/** Una corba de saturacio per al WaveShaper, unitaria per a senyals petits. */
function saturationCurve(drive, ceiling = 1) {
    const n = 2048;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const x = ((i / (n - 1)) * 2 - 1) * 2;   // L'entrada ve a mitja escala: de -2 a 2
        curve[i] = (ceiling * Math.tanh((x * drive) / ceiling)) / drive;
    }
    return curve;
}

function toBuffer(ctx, channels) {
    const llista = Array.isArray(channels) ? channels : [channels];
    const buffer = ctx.createBuffer(llista.length, llista[0].length, ctx.sampleRate);
    llista.forEach((dades, i) => buffer.copyToChannel(dades, i));
    return buffer;
}

/**
 * Deixa respirar la pagina. Amb un MessageChannel i no pas un setTimeout, que el
 * navegador alenteix fins a un cop per segon a les pestanyes amagades, i que encara
 * que no ho sigui no baixa de 4 ms.
 */
function yieldToPage() {
    return new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => {
            port1.close();
            resolve();
        };
        port2.postMessage(0);
    });
}

/** Petites diferencies entre variants: el que separa dos cops d'un sol cop repetit. */
function jitterParams(params, rng) {
    const out = { ...params };
    const una = (x, quant) => x * (1 + (rng() * 2 - 1) * quant);
    if (out.f0) out.f0 = una(out.f0, 0.008);
    if (out.decay) out.decay = una(out.decay, 0.05);
    if (out.noiseDecay) out.noiseDecay = una(out.noiseDecay, 0.07);
    if (out.tail) out.tail = una(out.tail, 0.08);
    if (out.modes && out.modes.length && out.modes[0].length === 3 && out.modes[0][0] > 20) {
        out.modes = out.modes.map(([f, l, t]) => [una(f, 0.01), l, t]);
    }
    return out;
}

// La veu que no ve de cap so: la lead amb portamento [18][19].
function createMonoLead(ctx, inst, destination, nodes) {
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = inst.wave || 'sawtooth';
    b.type = inst.wave || 'sawtooth';
    a.detune.value = inst.detuneCents ?? 1;
    b.detune.value = -(inst.detuneCents ?? 1);
    const filtre = ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = inst.cutoff || 3000;
    filtre.Q.value = 0.8;
    const amp = ctx.createGain();
    amp.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = inst.vibratoHz || 5.5;
    const vibrato = ctx.createGain();
    vibrato.gain.value = 0;
    lfo.connect(vibrato);
    vibrato.connect(a.detune);
    vibrato.connect(b.detune);
    a.connect(filtre);
    b.connect(filtre);
    filtre.connect(amp);
    amp.connect(destination);
    nodes.push(a, b, filtre, amp, lfo, vibrato);
    let started = false;
    let fi = -1;
    const glide = inst.glide ?? 0.07;
    const nivell = dbToGain(inst.gain ?? 0);

    return {
        note(t, midi, dur, vel) {
            if (!started) {
                a.start(t);
                b.start(t);
                lfo.start(t);
                started = true;
            }
            const f = synth.mtof(midi);
            // Encara sona l'anterior: es llisca, i no es torna a atacar [18].
            const lligada = t <= fi + 0.03;
            for (const osc of [a, b]) {
                if (lligada) osc.frequency.setTargetAtTime(f, t, glide / 3);
                else osc.frequency.setValueAtTime(f, t);
            }
            amp.gain.setTargetAtTime(velToGain(vel) * nivell, t, lligada ? 0.02 : 0.008);
            if (!lligada) vibrato.gain.setValueAtTime(0, t);
            vibrato.gain.setTargetAtTime(inst.vibratoCents ?? 16, t + 0.22, 0.12);
            amp.gain.setTargetAtTime(0, t + dur, 0.035);
            fi = t + dur;
        },
    };
}

/** El graf de barreja d'un beat. Torna els busos i tot el que cal desconnectar. */
function buildGraph(ctx, style, composer) {
    const { mix } = style;
    const nodes = [];
    const keep = (node) => {
        nodes.push(node);
        return node;
    };
    const gain = (db = 0) => {
        const g = keep(ctx.createGain());
        g.gain.value = dbToGain(db);
        return g;
    };

    // Master. El compressor del DynamicsCompressorNode aplica el seu propi guany, i per
    // aixo els nivells s'han de mesurar i no suposar [11]: vegeu `trim` als estils.
    const mixBus = gain();
    const rumble = keep(ctx.createBiquadFilter());
    rumble.type = 'highpass';
    rumble.frequency.value = 26;
    const bus = keep(ctx.createDynamicsCompressor());
    bus.threshold.value = -11;
    bus.knee.value = 8;
    bus.ratio.value = 3;
    bus.attack.value = 0.008;
    bus.release.value = 0.14;
    const trim = gain((mix.trim || 0) - 3.5);
    // El limitador de seguretat: tanh amb sostre, que no pot passar de -0,4 dBFS.
    const halfScale = gain(-6.02);
    const clip = keep(ctx.createWaveShaper());
    clip.curve = saturationCurve(1, 0.955);
    clip.oversample = '2x';
    const fade = gain();
    mixBus.connect(rumble);
    rumble.connect(bus);
    bus.connect(trim);
    trim.connect(halfScale);
    halfScale.connect(clip);
    clip.connect(fade);
    fade.connect(ctx.destination);

    // Bateria: compressor d'atac lent, que deixa passar el cop [14], i saturacio.
    const drumBus = gain();
    const drumComp = keep(ctx.createDynamicsCompressor());
    const d = mix.drums || {};
    drumComp.threshold.value = d.threshold ?? -15;
    drumComp.knee.value = 6;
    drumComp.ratio.value = d.ratio ?? 3;
    drumComp.attack.value = d.attack ?? 0.012;
    drumComp.release.value = d.release ?? 0.11;
    const drumIn = gain(-6.02);
    const drumDrive = keep(ctx.createWaveShaper());
    drumDrive.curve = saturationCurve(d.drive ?? 1.2);
    drumDrive.oversample = '2x';
    drumBus.connect(drumComp);
    drumComp.connect(drumIn);
    drumIn.connect(drumDrive);
    let drumOut = drumDrive;
    if (d.lowpass) {
        // Lo-fi: [24] baixa fins als 2 kHz. Tot el kit tan avall treu l'atac, i per aixo
        // aqui es mes amunt i el fosc se'l queden els teclats.
        const lp = keep(ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = d.lowpass;
        lp.Q.value = 0.6;
        drumOut.connect(lp);
        drumOut = lp;
    }
    drumOut.connect(mixBus);

    // Baix i musica passen per un guany que s'abaixa a cada bombo: el sidechain, pero
    // sense cap detector, perque ja se sap quan caura cada cop [41].
    const bassBus = gain();
    const bassDuck = gain();
    bassBus.connect(bassDuck);
    bassDuck.connect(mixBus);

    const musicBus = gain();
    const musicLift = gain();
    const musicDuck = gain();
    const musicLP = keep(ctx.createBiquadFilter());
    musicLP.type = 'lowpass';
    musicLP.frequency.value = 16000;
    musicLP.Q.value = 0.5;
    musicBus.connect(musicLift);
    musicLift.connect(musicDuck);

    const oscillators = [];
    let musicNode = musicDuck;

    if (mix.wow) {
        // Wow i flutter d'una cinta: una linia de retard que es mou [25]. Mou el to de
        // tot el bus amb un sol node, cosa que per nota costaria molt mes.
        const w = mix.wow;
        const delay = keep(ctx.createDelay(0.05));
        delay.delayTime.value = 0.012;
        const lfo = keep(ctx.createOscillator());
        lfo.frequency.value = w.rate;
        const depth = gain();
        depth.gain.value = w.depthMs / 1000;
        lfo.connect(depth);
        depth.connect(delay.delayTime);
        const flutter = keep(ctx.createOscillator());
        flutter.frequency.value = w.flutter;
        const flutterDepth = gain();
        flutterDepth.gain.value = w.flutterMs / 1000;
        flutter.connect(flutterDepth);
        flutterDepth.connect(delay.delayTime);
        oscillators.push(lfo, flutter);
        musicNode.connect(delay);
        musicNode = delay;
    }
    musicNode.connect(musicLP);
    musicNode = musicLP;

    if (mix.chorus && ctx.createStereoPanner) {
        const c = mix.chorus;
        const lfo = keep(ctx.createOscillator());
        lfo.frequency.value = c.rate;
        oscillators.push(lfo);
        const wet = gain();
        wet.gain.value = c.mix;
        for (const [pan, signe] of [[-1, 1], [1, -1]]) {
            const delay = keep(ctx.createDelay(0.05));
            delay.delayTime.value = 0.014;
            const depth = gain();
            depth.gain.value = (signe * c.depthMs) / 1000;
            const panner = keep(ctx.createStereoPanner());
            panner.pan.value = pan;
            lfo.connect(depth);
            depth.connect(delay.delayTime);
            musicNode.connect(delay);
            delay.connect(panner);
            panner.connect(wet);
        }
        wet.connect(mixBus);
    }
    musicNode.connect(mixBus);

    // Reverb i retard, com a retorns compartits.
    const reverbIn = gain();
    const reverb = keep(ctx.createConvolver());
    reverbIn.connect(reverb);
    reverb.connect(mixBus);

    const delayIn = gain();
    const dly = mix.delay || { steps: 3, feedback: 0.28, tone: 2600 };
    const temps = Math.min(1.8, dly.steps * composer.stepDur);
    const delayL = keep(ctx.createDelay(2));
    const delayR = keep(ctx.createDelay(2));
    delayL.delayTime.value = temps;
    delayR.delayTime.value = temps;
    const tone = keep(ctx.createBiquadFilter());
    tone.type = 'lowpass';
    tone.frequency.value = dly.tone;
    const feedback = gain();
    feedback.gain.value = dly.feedback;
    const merger = keep(ctx.createChannelMerger(2));
    // Ping-pong: cada repeticio canvia de banda.
    delayIn.connect(tone);
    tone.connect(delayL);
    delayL.connect(delayR);
    delayR.connect(feedback);
    feedback.connect(tone);
    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(mixBus);

    const groups = {};
    function group(name, destination) {
        const g = gain(mix.levels[name] ?? -12);
        let out = g;
        const pan = (mix.pans || {})[name];
        if (pan && ctx.createStereoPanner) {
            const panner = keep(ctx.createStereoPanner());
            panner.pan.value = pan;
            g.connect(panner);
            out = panner;
        }
        out.connect(destination);
        const send = (mix.reverbSends || {})[name];
        if (send !== undefined) {
            const s = gain(send);
            out.connect(s);
            s.connect(reverbIn);
        }
        const eco = (mix.delaySends || {})[name];
        if (eco !== undefined) {
            const s = gain(eco);
            out.connect(s);
            s.connect(delayIn);
        }
        groups[name] = g;
        return g;
    }

    for (const voice of Object.keys(style.kit)) {
        // Un plat dins del compressor de bateria el faria bombar a cada bombo.
        group(voice, voice === 'crash' ? mixBus : drumBus);
    }
    group('bass', bassBus);
    for (const part of ['chords', 'pad', 'lead', 'counter']) {
        if (style.parts[part]) group(part, musicBus);
    }
    group('fx', mixBus);
    if (mix.vinyl) group('vinyl', mixBus);

    return {
        nodes, groups, oscillators, fade, reverb, bassDuck, musicDuck, musicLift, musicLP,
    };
}

// Un sol beat viu a la pagina: comencar-ne un de nou mata l'anterior, passi el que
// passi, i aixi no hi pot haver mai dos beats sonant.
let current = null;

/**
 * @param {object} options
 * @param {string} options.style    clau de STYLES
 * @param {number} options.bpm
 * @param {number} options.seed     la mateixa llavor dona el mateix beat
 * @param {BaseAudioContext} options.context
 */
export function createBeat({ style: styleId, bpm, seed, context: ctx }) {
    const style = STYLES[styleId];
    if (!style) throw new Error(`Estil desconegut: ${styleId}`);
    const tempo = clamp(Number(bpm) || style.bpm.default, style.bpm.min, style.bpm.max);
    const llavor = (Number(seed) >>> 0) || 1;
    const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;

    if (!offline && current) current.kill();

    const composer = createComposer({ style, bpm: tempo, seed: llavor });
    const graph = buildGraph(ctx, style, composer);
    const { groups } = graph;
    const { mix, parts } = style;
    const sr = ctx.sampleRate;
    const rngFor = (nom) => synth.mulberry32(synth.deriveSeed(llavor, nom));
    const rngPlay = rngFor('reproduccio');

    // Si la sortida va amb molta latencia, una anticipacio massa curta faria arribar
    // tard les notes [11].
    const lookahead = Math.max(LOOKAHEAD, (ctx.baseLatency || 0) * 2 + 0.05);

    const sounds = { drums: {}, parts: {}, fx: {} };
    // El guany de l'opcio triada de cada part: les notes es normalitzen per pic, i dos
    // instruments amb el mateix pic no sonen igual de forts.
    const partGain = {};
    const monos = {};
    const live = new Set();

    let state = 'preparing';    // preparing, ready, running, paused, stopping, dead
    let wantsStart = false;
    let wantsPause = false;
    let timer = null;
    let nextBarTime = 0;
    let startTime = 0;          // quan sona el primer cop, en el rellotge del context
    let queue = [];
    let head = 0;
    let lastBar = null;
    let lastBass = null;
    let lastOpenHat = null;
    let vinylSource = null;
    let sweepAt = 16000;
    let endTimer = null;
    let endResolve = null;
    let ending = null;

    // --------------------------------------------------------------- Renderitzat

    function renderJobs() {
        const feines = [];

        for (const [voice, spec] of Object.entries(style.kit)) {
            const { synth: tipus, ...params } = spec;
            const fn = synth.DRUMS[tipus];
            const rng = rngFor(`kit:${voice}`);
            const n = VARIANTS[voice] ?? 2;
            const capes = voice === 'crash' ? [1] : [0.45, 1];
            sounds.drums[voice] = capes.map(() => []);
            capes.forEach((hard, capa) => {
                for (let i = 0; i < n; i++) {
                    feines.push(() => {
                        sounds.drums[voice][capa].push(toBuffer(ctx, fn(jitterParams(params, rng), sr, rng, hard)));
                    });
                }
            });
        }

        for (const [nom, part] of Object.entries(parts)) {
            const rng = rngFor(`part:${nom}`);
            const opcions = Array.isArray(part.inst) ? part.inst : [part.inst];
            const quin = opcions.length > 1 ? Math.floor(rng() * opcions.length) : 0;
            const inst = opcions[quin];
            partGain[nom] = dbToGain(inst.gain ?? 0);
            info.instruments[nom] = `${[inst.type, inst.model || inst.profile || inst.wave].filter(Boolean).join(':')} ${quin + 1}/${opcions.length}`;
            if (inst.type === 'mono') {
                feines.push(() => { monos[nom] = createMonoLead(ctx, inst, groups[nom], graph.nodes); });
                continue;
            }
            const notes = [];
            sounds.parts[nom] = notes;
            if (inst.type === 'pad') {
                for (const midi of part.base) {
                    feines.push(() => {
                        notes.push({ midi, buffer: toBuffer(ctx, synth.padLoop(inst, midi, sr, rng)), loop: true });
                    });
                }
                continue;
            }
            // Els sons mes purs aguanten mes bé el canvi de velocitat de reproduccio.
            const pas = inst.type === 'bass808' || inst.type === 'sub' ? 12 : 5;
            const [lo, hi] = part.range;
            for (let midi = lo + Math.floor(pas / 2); midi < hi + pas; midi += pas) {
                for (const hard of part.layers || [0.75]) {
                    feines.push(() => {
                        notes.push({ midi, hard, buffer: toBuffer(ctx, synth.renderNote(inst, midi, hard, sr, rng)) });
                    });
                }
            }
        }

        const rngFx = rngFor('fx');
        feines.push(() => {
            sounds.fx.riser = toBuffer(ctx, synth.riser({ seconds: composer.barDur }, sr, rngFx));
            sounds.fx.reverse = toBuffer(ctx, synth.reverseCymbal({ seconds: composer.barDur / 2 }, sr, rngFx));
            sounds.fx.impact = toBuffer(ctx, synth.impact({}, sr, rngFx));
        });
        feines.push(() => {
            graph.reverb.buffer = toBuffer(ctx, synth.impulseResponse(mix.reverb || {}, sr, rngFx));
        });
        if (mix.vinyl) {
            feines.push(() => { sounds.fx.vinyl = toBuffer(ctx, synth.vinylLoop(mix.vinyl, sr, rngFx)); });
        }
        return feines;
    }

    /** A trossets, perque el fil principal segueixi pintant el compte enrere. */
    async function prepare() {
        const inici = performance.now();
        let tros = inici;
        for (const feina of renderJobs()) {
            if (state === 'dead') return;
            feina();
            if (performance.now() - tros > SLICE_MS) {
                await yieldToPage();
                tros = performance.now();
            }
        }
        if (state === 'dead') return;
        info.renderMs = Math.round(performance.now() - inici);
        state = 'ready';
        if (wantsStart) begin();
    }

    // ---------------------------------------------------------------- Reproduccio

    function track(source, nodes) {
        live.add(source);
        source.onended = () => {
            live.delete(source);
            source.disconnect();
            for (const n of nodes) n.disconnect();
        };
    }

    function hit(voice, vel, t) {
        const capes = sounds.drums[voice];
        if (!capes) return;
        const capa = capes[vel >= 0.6 || capes.length === 1 ? capes.length - 1 : 0];
        const buffer = capa[Math.floor(rngPlay() * capa.length)];
        if (!buffer) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const g = ctx.createGain();
        g.gain.value = velToGain(vel);
        source.connect(g);
        g.connect(groups[voice]);
        track(source, [g]);
        source.start(t);

        // Un hat tancat talla l'obert, com a la maquina i com al peu del bateria.
        if (voice === 'hat' && lastOpenHat) {
            lastOpenHat.g.gain.setTargetAtTime(0, t, 0.008);
            lastOpenHat.source.stop(t + 0.06);
            lastOpenHat = null;
        }
        if (voice === 'ohat') lastOpenHat = { source, g };
        if (voice === 'kick') duck(t, vel);
    }

    /** El sidechain: el baix i la musica s'aparten i tornen [41]. */
    function duck(t, vel) {
        const { bass = -6, music = -2, hold = 0.03, release = 0.1 } = mix.duck || {};
        const fort = 0.5 + 0.5 * vel;
        for (const [param, db] of [[graph.bassDuck.gain, bass], [graph.musicDuck.gain, music]]) {
            param.setTargetAtTime(dbToGain(db * fort), t, 0.003);
            param.setTargetAtTime(1, t + hold, release / 3);
        }
    }

    /** La mostra mes propera a la nota i, si n'hi ha, a la forca demanada. */
    function closest(notes, midi, vel) {
        let millor = notes[0];
        let distancia = Infinity;
        for (const n of notes) {
            const d = Math.abs(n.midi - midi) + (n.hard === undefined ? 0 : Math.abs(n.hard - vel) * 2);
            if (d < distancia) {
                distancia = d;
                millor = n;
            }
        }
        return millor;
    }

    function note(e, t) {
        const part = parts[e.part];
        const mostres = sounds.parts[e.part];
        if (!mostres || !mostres.length) return null;
        const mostra = closest(mostres, e.midi, e.vel);
        const source = ctx.createBufferSource();
        source.buffer = mostra.buffer;
        source.playbackRate.value = 2 ** ((e.midi - mostra.midi) / 12);
        const g = ctx.createGain();
        const nivell = velToGain(e.vel) * (partGain[e.part] ?? 1);
        const release = part.release ?? 0.15;
        const fi = t + e.dur;
        if (mostra.loop) {
            // Un pad: en bucle, i des d'un punt a l'atzar perque dues notes no vagin en fase.
            source.loop = true;
            const atac = part.attack ?? 0.5;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(nivell, t + Math.min(atac, e.dur * 0.7));
            g.gain.setTargetAtTime(0, fi, release / 3);
            source.start(t, rngPlay() * mostra.buffer.duration);
        } else {
            g.gain.setValueAtTime(nivell, t);
            g.gain.setTargetAtTime(0, fi, release / 3);
            source.start(t);
        }
        source.stop(fi + release * 3 + 0.05);
        source.connect(g);
        g.connect(groups[e.part]);
        track(source, [g]);
        return { source, g, mostra };
    }

    function bassNote(e, t, barStart) {
        // Monofonic: una nota nova talla l'anterior, amb una rampa perque no peti.
        if (lastBass) {
            lastBass.g.gain.setTargetAtTime(0, t - 0.003, 0.004);
            lastBass.source.stop(t + 0.03);
            lastBass = null;
        }
        const nota = note(e, t);
        if (!nota) return;
        const glide = parts.bass.glide || 0.08;
        let rate = nota.source.playbackRate.value;
        for (const s of e.slides || []) {
            const quan = barStart + s.t;
            const nou = 2 ** ((s.midi - nota.mostra.midi) / 12);
            // Els dos punts d'ancoratge: si no, la rampa comencaria a la nota d'abans.
            nota.source.playbackRate.setValueAtTime(rate, Math.max(t, quan - glide));
            nota.source.playbackRate.exponentialRampToValueAtTime(nou, quan);
            rate = nou;
        }
        lastBass = nota;
    }

    function effect(e, t) {
        const buffer = sounds.fx[e.name];
        if (!buffer) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const g = ctx.createGain();
        source.connect(g);
        g.connect(groups.fx);
        track(source, [g]);
        source.start(t);
    }

    function sweep(e, t) {
        const f = graph.musicLP.frequency;
        // No es pot llegir de f.value: dona el valor d'ara, no pas el de la rampa que
        // ja hi ha planificada.
        f.setValueAtTime(e.dur === 0 ? e.to : sweepAt, t);
        if (e.dur > 0) f.exponentialRampToValueAtTime(e.to, t + e.dur);
        sweepAt = e.to;
    }

    function schedule({ time, e, barStart }) {
        const now = ctx.currentTime;
        if (!offline && time < now - TOO_LATE) return;
        const t = Math.max(time, now);
        switch (e.type) {
            case 'hit': hit(e.voice, e.vel, t); break;
            case 'note': note(e, t); break;
            case 'bass': bassNote(e, t, barStart); break;
            case 'lead': if (monos[e.part]) monos[e.part].note(t, e.midi, e.dur, e.vel); else note(e, t); break;
            case 'fx': effect(e, t); break;
            case 'sweep': sweep(e, t); break;
            case 'lift': graph.musicLift.gain.setTargetAtTime(dbToGain(e.db), t, 0.08); break;
            default: break;
        }
    }

    // ---------------------------------------------------------------- Planificador

    /** El patro de [11]: el rellotge es el de l'audio, i el temporitzador nomes desperta. */
    function scheduleUntil(horizon) {
        while (nextBarTime < horizon + BAR_MARGIN) {
            const bar = composer.next();
            lastBar = bar;
            const barStart = nextBarTime;
            for (const e of bar.events) queue.push({ time: barStart + e.t, e, barStart });
            nextBarTime += bar.duration;
            // Una veu que s'avanca del compas seguent pot passar davant d'una de l'anterior.
            queue = queue.slice(head).sort((a, b) => a.time - b.time);
            head = 0;
        }
        while (head < queue.length && queue[head].time < horizon) schedule(queue[head++]);
    }

    function tick() {
        scheduleUntil(ctx.currentTime + lookahead);
    }

    function startTimer() {
        if (timer === null) timer = setInterval(tick, TICK_MS);
    }

    function stopTimer() {
        clearInterval(timer);
        timer = null;
    }

    function begin() {
        state = 'running';
        // Que no quedi aturat: si l'ultim beat acabava just ara, ell l'hauria suspes.
        if (!offline && ctx.state !== 'running') ctx.resume().catch(() => {});
        nextBarTime = ctx.currentTime + 0.12;
        startTime = nextBarTime;
        if (sounds.fx.vinyl) {
            vinylSource = ctx.createBufferSource();
            vinylSource.buffer = sounds.fx.vinyl;
            vinylSource.loop = true;
            vinylSource.connect(groups.vinyl);
            vinylSource.start(nextBarTime);
        }
        for (const osc of graph.oscillators) osc.start(nextBarTime);
        if (offline) return;
        if (wantsPause) {
            // Pausat abans de comencar: el vinil tampoc no ha de sonar.
            state = 'paused';
            ctx.suspend().catch(() => {});
            return;
        }
        tick();
        startTimer();
    }

    // ------------------------------------------------------------------- Final

    /** Ho desconnecta tot. Es pot cridar sempre, tambe a mitja preparacio. */
    function dispose() {
        if (state === 'dead') return;
        state = 'dead';
        stopTimer();
        clearTimeout(endTimer);
        for (const source of live) {
            source.onended = null;
            try { source.stop(); } catch (error) { /* Encara no havia comencat */ }
            source.disconnect();
        }
        live.clear();
        if (vinylSource) {
            try { vinylSource.stop(); } catch (error) { /* Ja era aturat */ }
            vinylSource.disconnect();
        }
        for (const node of graph.nodes) {
            if (node.stop) {
                try { node.stop(); } catch (error) { /* No havia comencat */ }
            }
            node.disconnect();
        }
        queue = [];
        head = 0;
        sounds.drums = {};
        sounds.parts = {};
        sounds.fx = {};
        graph.reverb.buffer = null;
        if (current === beat) {
            current = null;
            // Sense cap beat, que l'aparell d'audio pugui descansar.
            if (!offline && ctx.state === 'running') ctx.suspend().catch(() => {});
        }
        if (endResolve) endResolve();
    }

    const info = {
        style: styleId, bpm: tempo, seed: llavor, lookahead, renderMs: null, instruments: {}, ...composer.info,
    };

    const beat = {
        info,

        /** Es resol quan els sons ja estan fets. */
        ready: null,

        /** Comenca tan aviat com els sons estiguin fets, sense fer esperar ningu. */
        start() {
            wantsStart = true;
            if (state === 'ready') begin();
        },

        pause() {
            wantsPause = true;
            if (state !== 'running') return;
            state = 'paused';
            stopTimer();
            // Atura el temps del context, o sigui que el que ja estava planificat sona
            // exactament on tocava en tornar [11].
            ctx.suspend().catch(() => {});
        },

        resume() {
            wantsPause = false;
            if (state !== 'paused') return;
            state = 'running';
            const repren = () => {
                if (state !== 'running') return;
                tick();
                startTimer();
            };
            ctx.resume().then(repren, repren);
        },

        /**
         * Quants segons falten perque se SENTI el primer cop del compas `n` (el 0 es el
         * primer de la intro, i l'1,5 es la meitat del segon). Mentre es fan els sons, com si comences ara mateix. Es null
         * si el rellotge de l'audio esta aturat i, per tant, no es pot saber.
         */
        secondsToBar(n) {
            if (state === 'preparing' || state === 'ready') return n * composer.barDur;
            if (state !== 'running' || ctx.state !== 'running') return null;
            return startTime + n * composer.barDur + (ctx.outputLatency || 0) - ctx.currentTime;
        },

        /**
         * Acaba el beat. Amb `fade`, musicalment: un ultim cop al temps seguent i la cua
         * que es va apagant. Sense, o si estava en pausa i per tant ja no sona, de cop.
         */
        stop({ fade = true } = {}) {
            if (state === 'dead') return Promise.resolve();
            if (ending) return ending;
            if (!fade || state !== 'running' || ctx.state !== 'running') {
                dispose();
                return Promise.resolve();
            }
            state = 'stopping';
            stopTimer();

            const now = ctx.currentTime;
            const temps = composer.stepDur * 4;
            const desDe = now + lookahead + 0.02;
            // El temps seguent de la graella, que es on un musico deixaria el darrer cop.
            const inici = nextBarTime - Math.ceil((nextBarTime - desDe) / temps) * temps;
            const cop = inici < desDe ? inici + temps : inici;
            for (const e of composer.finale()) schedule({ time: cop + e.t, e, barStart: cop });

            const cua = 2.4;
            graph.fade.gain.setValueAtTime(1, cop + 0.45);
            graph.fade.gain.setTargetAtTime(0, cop + 0.45, cua / 6);
            ending = new Promise((resolve) => {
                endResolve = resolve;
                endTimer = setTimeout(dispose, (cop - now + 0.45 + cua + 0.2) * 1000);
            });
            return ending;
        },

        /**
         * Mata el beat ara mateix, amb una rampa prou curta per no solapar-se amb el
         * seguent i prou llarga per no fer clic. Desconnectar de cop faria clic.
         */
        kill() {
            if (state === 'dead') return;
            state = 'stopping';
            stopTimer();
            clearTimeout(endTimer);
            graph.fade.gain.cancelScheduledValues(ctx.currentTime);
            graph.fade.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
            endTimer = setTimeout(dispose, 40);
        },

        /** Per a la pagina de proves. */
        debug() {
            return {
                state,
                liveSources: live.size,
                section: lastBar ? lastBar.section : null,
                bar: lastBar ? lastBar.bar : null,
                cycle: lastBar ? lastBar.cycle : null,
                queued: queue.length - head,
            };
        },

        /** Per renderitzar fora de linia: ho planifica tot de cop. */
        scheduleAll(seconds) {
            if (state !== 'running') begin();
            scheduleUntil(seconds);
        },
    };

    if (!offline) current = beat;
    beat.ready = prepare();
    return beat;
}

/**
 * El beat sencer, renderitzat pel graf de veritat. Per mesurar nivells i per comparar
 * estils: el que torna es exactament el que sonaria.
 */
export async function renderOffline({ style, bpm, seed, seconds = 30, sampleRate = 44100 }) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    const beat = createBeat({ style, bpm, seed, context: ctx });
    await beat.ready;
    beat.scheduleAll(seconds);
    const buffer = await ctx.startRendering();
    return { buffer, info: beat.info };
}
