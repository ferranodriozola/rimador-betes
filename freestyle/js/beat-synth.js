// La sintesi dels beats: tots els sons, mostra a mostra, en JS pla.
//
// AQUI NO HI HA CAP NODE DE WEB AUDIO. Cada funcio torna Float32Array (o un parell,
// si es estereo), i beat-engine.js els copia a AudioBuffers una vegada per sessio.
// Per que no un OfflineAudioContext, que era el que deia l'encarrec: vegeu el
// final de docs/beat-research.md. La idea curta es que aixi tot es deterministic
// amb la llavor, que es poden fer coses que un graf de nodes no sap fer (bancs de
// ressonadors, Karplus-Strong, PADsynth) i que tambe s'hi pot provar amb Node.
//
// Les etiquetes [n] son les fonts de docs/beat-research.md.

const TAU = Math.PI * 2;

export const mtof = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------ Atzar amb llavor

/** Mulberry32: petit, rapid i prou bo per a musica. Torna [0, 1). */
export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Una llavor filla per a cada us. Si tot tragues del mateix generador, afegir un
 * so a un kit canviaria tota la musica que ve despres.
 */
export function deriveSeed(seed, label) {
    let h = (seed ^ 0x811c9dc5) >>> 0;
    for (let i = 0; i < label.length; i++) {
        h ^= label.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

// ------------------------------------------------------------------- Peces

const SIN_MIDA = 8192;
const SIN = new Float64Array(SIN_MIDA + 1);
for (let i = 0; i <= SIN_MIDA; i++) SIN[i] = Math.sin((i / SIN_MIDA) * TAU);

/** Sinus d'una fase en voltes, per taula: uns quants cops mes rapid que Math.sin. */
function sinCycles(fase) {
    const x = (fase - Math.floor(fase)) * SIN_MIDA;
    const i = x | 0;
    return SIN[i] + (SIN[i + 1] - SIN[i]) * (x - i);
}

/** Saturacio suau: la tanh de Pade, prou exacta per a |x| < 3 i tancada a +-1. */
function saturate(x) {
    if (x <= -3) return -1;
    if (x >= 3) return 1;
    const x2 = x * x;
    return (x * (27 + x2)) / (27 + 9 * x2);
}

/** Els coeficients de l'Audio EQ Cookbook (R. Bristow-Johnson). */
function biquadCoefs(type, freq, q, db, sr) {
    const w = (TAU * Math.min(freq, sr * 0.49)) / sr;
    const cw = Math.cos(w);
    const sw = Math.sin(w);
    const alpha = sw / (2 * q);
    const A = 10 ** (db / 40);
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
        case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
        case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
        case 'bp': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
        case 'peak': b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
        case 'lowshelf': {
            const s = 2 * Math.sqrt(A) * alpha;
            b0 = A * ((A + 1) - (A - 1) * cw + s); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - s);
            a0 = (A + 1) + (A - 1) * cw + s; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - s;
            break;
        }
        case 'highshelf': {
            const s = 2 * Math.sqrt(A) * alpha;
            b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
            a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s;
            break;
        }
        default: throw new Error(`Filtre desconegut: ${type}`);
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** Filtra `buf` al mateix lloc. */
function filter(buf, type, freq, q, sr, db = 0) {
    const [b0, b1, b2, a1, a2] = biquadCoefs(type, freq, q, db, sr);
    let z1 = 0;
    let z2 = 0;
    for (let i = 0; i < buf.length; i++) {
        const x = buf[i];
        const y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        buf[i] = y;
    }
    return buf;
}

/** Una llista d'EQ: [['peak', 60, 1, 3], ['lp', 8000, 0.7]]. */
function applyEq(buf, eq, sr) {
    for (const [type, freq, q = 0.707, db = 0] of eq || []) filter(buf, type, freq, q, sr, db);
    return buf;
}

/**
 * El gra dels samplers: menys bits i una mostra retinguda a una frequencia mes
 * baixa. L'SP-1200 anava a 12 bits i 26,04 kHz [13]. El pas baix final fa el paper
 * del filtre de sortida, sense el qual les imatges serien mes agressives.
 */
function crush(buf, { bits = 12, rate = 26040 }, sr) {
    const q = 2 ** (bits - 1);
    const pas = sr / rate;
    let acc = pas;
    let held = 0;
    for (let i = 0; i < buf.length; i++) {
        acc += 1;
        if (acc >= pas) {
            acc -= pas;
            held = Math.round(buf[i] * q) / q;
        }
        buf[i] = held;
    }
    return filter(buf, 'lp', rate * 0.45, 0.707, sr);
}

function normalize(buf, peak = 0.9) {
    let max = 0;
    for (let i = 0; i < buf.length; i++) {
        const a = Math.abs(buf[i]);
        if (a > max) max = a;
    }
    if (max > 1e-9) {
        const g = peak / max;
        for (let i = 0; i < buf.length; i++) buf[i] *= g;
    }
    return buf;
}

/** La cua i la punta sempre a zero: cap mostra no pot acabar amb un clic. */
function fadeEdges(buf, sr, outMs = 6, inMs = 0) {
    const out = Math.min(buf.length, Math.floor((sr * outMs) / 1000));
    for (let i = 0; i < out; i++) buf[buf.length - 1 - i] *= i / out;
    const inn = Math.min(buf.length, Math.floor((sr * inMs) / 1000));
    for (let i = 0; i < inn; i++) buf[i] *= i / inn;
    return buf;
}

function polyBlep(t, dt) {
    if (t < dt) {
        const x = t / dt;
        return x + x - x * x - 1;
    }
    if (t > 1 - dt) {
        const x = (t - 1) / dt;
        return x * x + x + x + 1;
    }
    return 0;
}

/**
 * Banc de ressonadors: la suma de sinusoides esmorteides [{ f, amp, t60, phase }].
 *
 * Es el cor del piano, les campanes i la percussio. Cada parcial es una rotacio
 * complexa, dues multiplicacions per mostra sense cap sinus, i s'atura sola quan
 * ja no se sent. Per aixo un piano de vint parcials es barat.
 */
function modalBank(len, sr, partials) {
    const out = new Float32Array(len);
    for (const { f, amp, t60, phase = 0 } of partials) {
        if (f >= sr * 0.47 || amp === 0) continue;
        const r = Math.exp(-6.9078 / (t60 * sr));
        const w = (TAU * f) / sr;
        const c = Math.cos(w) * r;
        const s = Math.sin(w) * r;
        let re = amp * Math.cos(phase);
        let im = amp * Math.sin(phase);
        const n = Math.min(len, Math.ceil(t60 * sr * 1.25));
        for (let i = 0; i < n; i++) {
            out[i] += im;
            const nre = c * re - s * im;
            im = s * re + c * im;
            re = nre;
        }
    }
    return out;
}

/** El soroll blanc amb la llavor de la sessio. */
function noiseBuffer(len, rng) {
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = rng() * 2 - 1;
    return out;
}

// ----------------------------------------------------------------- Bateries

/**
 * Bombo. Serveix per als tres models, i el que canvia es la recepta:
 *
 *  - 808 [1]: ressonador sense escombrada llarga. El cop surt d'`attack`, que puja
 *    la frequencia mes d'una octava uns 6 ms (massa curt per sentir-ho com a to,
 *    pero es el que el fa "punxent"), i la deriva lenta `sigh` es petita.
 *  - 909 [2]: `sweep`, una escombrada llarga de veritat, mes soroll i clic.
 *  - Acustic mostrejat: `modes` de la pell i `beater`, i l'EQ de [12].
 */
export function kick(p, sr, rng, hard = 1) {
    const {
        f0 = 52, decay = 0.6, attack = 1.2, attackTau = 0.0025, sigh = 0.06, sighTau = 0.07,
        sweep = 0, sweepTau = 0.02, click = 0.3, clickTone = 3500, beater = 0, beaterTone = 4000,
        drive = 1.4, modes = [], eq, crushed,
    } = p;
    const len = Math.ceil(sr * decay * 1.1) + 64;
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const kA = Math.exp(-dt / attackTau);
    const kS = Math.exp(-dt / sighTau);
    const kW = Math.exp(-dt / sweepTau);
    const kAmp = Math.exp((-6.9078 * dt) / decay);
    let eA = attack * (0.75 + 0.25 * hard);
    let eS = sigh;
    let eW = sweep;
    let amp = 1;
    let fase = 0;
    const partials = modes.map(([ratio, level, t60]) => ({
        ratio, level, k: Math.exp((-6.9078 * dt) / t60), a: level,
    }));
    for (let i = 0; i < len; i++) {
        const f = f0 * (1 + eA + eS + eW);
        fase += f * dt;
        let y = sinCycles(fase) * amp;
        for (const m of partials) {
            y += sinCycles(fase * m.ratio) * m.a;
            m.a *= m.k;
        }
        out[i] = y;
        eA *= kA;
        eS *= kS;
        eW *= kW;
        amp *= kAmp;
    }

    // El polsador: 1 ms de pols, passat pel pas baix del "tone" [1][2].
    if (click > 0) {
        const n = Math.ceil(sr * 0.001);
        const pols = new Float32Array(Math.ceil(sr * 0.012));
        for (let i = 0; i < n; i++) pols[i] = 0.5 - 0.5 * Math.cos((TAU * i) / n);
        filter(pols, 'lp', clickTone, 0.707, sr);
        const g = click * (0.5 + 0.5 * hard) * 6;
        for (let i = 0; i < pols.length; i++) out[i] += pols[i] * g;
    }
    if (beater > 0) {
        const n = Math.ceil(sr * 0.02);
        const so = noiseBuffer(n, rng);
        filter(so, 'lp', beaterTone * (0.6 + 0.4 * hard), 0.707, sr);
        const k = Math.exp(-dt / 0.0035);
        let e = beater;
        for (let i = 0; i < n; i++) {
            out[i] += so[i] * e;
            e *= k;
        }
    }

    const dg = saturate(drive);
    for (let i = 0; i < len; i++) out[i] = saturate(out[i] * drive) / dg;
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 8);
}

/**
 * Caixa: dos modes tonals i soroll [3][4][7].
 *
 * Els modes de la pell moren abans que la resta [3], i el pas baix del soroll puja
 * amb la forca del cop [3], que es el que fa que un cop fluix soni mes fosc i no
 * simplement mes baix.
 */
export function snare(p, sr, rng, hard = 1) {
    const {
        modes = [[180, 1, 0.1], [330, 0.7, 0.06]], drop = 0.25, dropTau = 0.008, body = 0.7,
        noise = 1, noiseDecay = 0.16, noiseLP = 9000, noiseHP = 900, snap = 0.7, snapTau = 0.006,
        drive = 1.5, eq, crushed,
    } = p;
    const llarg = Math.max(noiseDecay, ...modes.map((m) => m[2]));
    const len = Math.ceil(sr * llarg * 1.15) + 64;
    const dt = 1 / sr;

    const out = new Float32Array(len);
    for (const [f, level, t60] of modes) {
        const k = Math.exp((-6.9078 * dt) / t60);
        const kd = Math.exp(-dt / dropTau);
        let a = level * body;
        let d = drop;
        let fase = 0;
        for (let i = 0; i < len; i++) {
            fase += f * (1 + d) * dt;
            out[i] += sinCycles(fase) * a;
            a *= k;
            d *= kd;
        }
    }

    const so = noiseBuffer(len, rng);
    filter(so, 'lp', noiseLP * (0.5 + 0.5 * hard), 0.707, sr);
    filter(so, 'hp', noiseHP, 0.707, sr);
    const kN = Math.exp((-6.9078 * dt) / noiseDecay);
    const kP = Math.exp(-dt / snapTau);
    let eN = noise;
    let eP = snap * noise * hard;
    for (let i = 0; i < len; i++) {
        out[i] += so[i] * (eN + eP);
        eN *= kN;
        eP *= kP;
    }

    const dg = saturate(drive);
    for (let i = 0; i < len; i++) out[i] = saturate(out[i] * drive) / dg;
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 8);
}

/**
 * Palmada: soroll modulat per quatre polsos separats uns 11 ms [7], i una cua. El
 * petit desordre dels polsos es el que sona a mans diferents, i no a un eco.
 */
export function clap(p, sr, rng, hard = 1) {
    const { freq = 1100, q = 0.9, tail = 0.09, spacing = 0.011, bursts = 4, hp = 500, eq, crushed } = p;
    const len = Math.ceil(sr * (spacing * bursts + tail * 7)) + 64;
    const dt = 1 / sr;
    const so = noiseBuffer(len, rng);
    filter(so, 'bp', freq, q, sr);
    filter(so, 'hp', hp, 0.707, sr);
    const env = new Float32Array(len);
    for (let b = 0; b < bursts; b++) {
        const inici = Math.floor(sr * (b * spacing + (rng() - 0.5) * 0.003));
        const ultim = b === bursts - 1;
        const tau = ultim ? tail : 0.0032;
        const k = Math.exp(-dt / tau);
        let e = (ultim ? 1 : 0.8) * (0.85 + rng() * 0.3);
        for (let i = Math.max(0, inici); i < len && e > 1e-4; i++) {
            if (e > env[i]) env[i] = e;
            e *= k;
        }
    }
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = saturate(so[i] * env[i] * (1.4 + hard));
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 8);
}

// Els sis oscil·ladors de l'808 [5]. Els quatre primers son fixos, i els dos
// ultims, ajustats de fabrica, son la base del cowbell.
const OSC_808 = [205.3, 369.6, 304.4, 522.7, 800, 540];
const DUTY_808 = 0.4798;

/** La suma de quadrades que comparteixen hat, cymbal i cowbell. */
function squareBank(len, sr, freqs, rng, detune = 0) {
    const out = new Float32Array(len);
    for (const f0 of freqs) {
        const dtf = (f0 * (1 + (rng() - 0.5) * detune)) / sr;
        let ph = rng();
        for (let i = 0; i < len; i++) {
            ph += dtf;
            if (ph >= 1) ph -= 1;
            let y = ph < DUTY_808 ? 1 : -1;
            y += polyBlep(ph, dtf);
            y -= polyBlep((ph + 1 - DUTY_808) % 1, dtf);
            out[i] += y;
        }
    }
    for (let i = 0; i < len; i++) out[i] /= freqs.length;
    return out;
}

/**
 * Hi-hat. Els passos de banda a 3440 i 7100 Hz i el pas alt del final son els de
 * l'analisi del circuit [5]: amaguen les fonamentals i deixen els harmonics alts,
 * que es el que fa que soni a metall i no a acord. `noise` en barreja de blanc per
 * als hats acustics dels kits mostrejats.
 */
export function hat(p, sr, rng, hard = 1) {
    const { decay = 0.05, hp = 7500, metal = 0.8, noise = 0.3, attack = 0.0005, eq, crushed } = p;
    const len = Math.ceil(sr * decay * 1.15) + 64;
    const dt = 1 / sr;
    const banc = squareBank(len, sr, OSC_808, rng, 0.004);
    const a = Float32Array.from(banc);
    const b = banc;
    filter(a, 'bp', 3440, 1.2, sr);
    filter(b, 'bp', 7100, 1.2, sr);
    const so = noiseBuffer(len, rng);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = (a[i] * 0.6 + b[i]) * metal * 2.4 + so[i] * noise;
    filter(out, 'hp', hp * (1.12 - 0.12 * hard), 0.9, sr);
    filter(out, 'hp', hp * 0.8, 0.707, sr);

    const k = Math.exp((-6.9078 * dt) / decay);
    const nAtac = Math.max(1, Math.floor(sr * attack));
    let e = 1;
    for (let i = 0; i < len; i++) {
        out[i] *= e * Math.min(1, i / nAtac);
        e *= k;
    }
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 3);
}

/**
 * Plat. Tres bandes amb caigudes diferents, la mes alta la mes curta [5][6]. El
 * final passa pel pas alt de l'analisi, ressonant a uns 10,5 kHz [5].
 */
export function cymbal(p, sr, rng) {
    const { decay = 1.4, wash = 0.5, eq, crushed } = p;
    const len = Math.ceil(sr * decay * 1.05) + 64;
    const dt = 1 / sr;
    const banc = squareBank(len, sr, OSC_808, rng, 0.006);
    const baix = Float32Array.from(banc);
    const mig = Float32Array.from(banc);
    filter(baix, 'bp', 3440, 1.4, sr);
    filter(mig, 'bp', 7100, 1.4, sr);
    const alt = noiseBuffer(len, rng);
    for (let i = 0; i < len; i++) alt[i] = alt[i] * wash + banc[i];
    filter(alt, 'hp', 10500, 1.6, sr);
    const k1 = Math.exp((-6.9078 * dt) / decay);
    const k2 = Math.exp((-6.9078 * dt) / (decay * 0.5));
    const k3 = Math.exp((-6.9078 * dt) / (decay * 0.22));
    let e1 = 1;
    let e2 = 1;
    let e3 = 1;
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        out[i] = baix[i] * e1 * 0.9 + mig[i] * e2 * 1.1 + alt[i] * e3 * 1.3;
        e1 *= k1;
        e2 *= k2;
        e3 *= k3;
    }
    filter(out, 'hp', 700, 0.707, sr);
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 20, 0.3);
}

/** Cowbell: nomes els dos oscil·ladors ajustables de l'808 [5]. */
export function cowbell(p, sr, rng) {
    const { decay = 0.28, freq = 1250, eq } = p;
    const len = Math.ceil(sr * decay * 1.1) + 64;
    const dt = 1 / sr;
    const out = squareBank(len, sr, [800, 540], rng);
    filter(out, 'bp', freq, 1.1, sr);
    filter(out, 'hp', 420, 0.707, sr);
    const k1 = Math.exp(-dt / 0.012);
    const k2 = Math.exp((-6.9078 * dt) / decay);
    let e1 = 0.55;
    let e2 = 0.45;
    for (let i = 0; i < len; i++) {
        out[i] *= e1 + e2;
        e1 *= k1;
        e2 *= k2;
    }
    applyEq(out, eq, sr);
    return fadeEdges(normalize(out), sr, 6);
}

/** Baqueta al cercle: dos modes aguts i un toc de soroll. */
export function rim(p, sr, rng, hard = 1) {
    const { freqs = [1700, 480], t60 = 0.05, tick = 0.5, eq, crushed } = p;
    const len = Math.ceil(sr * t60 * 1.3) + 64;
    const out = modalBank(len, sr, [
        { f: freqs[0], amp: 1, t60, phase: Math.PI / 2 },
        { f: freqs[1], amp: 0.8, t60: t60 * 1.2, phase: Math.PI / 2 },
    ]);
    const so = noiseBuffer(Math.ceil(sr * 0.004), rng);
    filter(so, 'hp', 2500, 0.707, sr);
    for (let i = 0; i < so.length; i++) out[i] += so[i] * tick * hard * (1 - i / so.length);
    filter(out, 'hp', 300, 0.707, sr);
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 3);
}

/** Maraca: soroll aspre amb un atac lent, que es el que el separa del hat. */
export function shaker(p, sr, rng, hard = 1) {
    const { attack = 0.012, decay = 0.07, hp = 4200, lp = 11000 } = p;
    const len = Math.ceil(sr * (attack + decay * 1.1)) + 64;
    const dt = 1 / sr;
    const out = noiseBuffer(len, rng);
    filter(out, 'hp', hp, 0.8, sr);
    filter(out, 'lp', lp * (0.8 + 0.2 * hard), 0.707, sr);
    const nA = Math.floor(sr * attack);
    const k = Math.exp((-6.9078 * dt) / decay);
    let e = 1;
    for (let i = 0; i < len; i++) {
        if (i < nA) out[i] *= (i / nA) ** 2;
        else {
            out[i] *= e;
            e *= k;
        }
    }
    return fadeEdges(normalize(out), sr, 3);
}

/** Cascavells: una rafega de cops metal·lics, cadascun lleugerament diferent. */
export function sleigh(p, sr, rng, hard = 1) {
    const { bells = 5, spread = 0.05, t60 = 0.09 } = p;
    const len = Math.ceil(sr * (spread + t60 * 1.3)) + 64;
    const out = new Float32Array(len);
    for (let b = 0; b < bells; b++) {
        const inici = Math.floor(sr * spread * (b / bells) * (0.7 + rng() * 0.6));
        const f = 2900 + rng() * 2400;
        const parcials = [1, 1.51, 2.27, 3.03].map((r, i) => ({
            f: f * r * (1 + (rng() - 0.5) * 0.02), amp: 1 / (i + 1), t60: t60 * (1 - i * 0.18), phase: rng() * TAU,
        }));
        const so = modalBank(len - inici, sr, parcials);
        const g = (0.6 + rng() * 0.5) * (0.6 + 0.4 * hard);
        for (let i = 0; i < so.length; i++) out[i + inici] += so[i] * g;
    }
    filter(out, 'hp', 2200, 0.707, sr);
    return fadeEdges(normalize(out), sr, 3, 0.2);
}

/** Tom i conga: un mode que cau de to, i un toc a l'inici. */
export function tom(p, sr, rng, hard = 1) {
    const { f0 = 110, decay = 0.28, drop = 0.5, dropTau = 0.02, slap = 0.3, modes = [[1.59, 0.35, 0.5]], eq, crushed } = p;
    const len = Math.ceil(sr * decay * 1.1) + 64;
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const kd = Math.exp(-dt / dropTau);
    const k = Math.exp((-6.9078 * dt) / decay);
    let d = drop;
    let a = 1;
    let fase = 0;
    const secundaris = modes.map(([r, l, m]) => ({ r, a: l, k: Math.exp((-6.9078 * dt) / (decay * m)) }));
    for (let i = 0; i < len; i++) {
        fase += f0 * (1 + d) * dt;
        let y = sinCycles(fase) * a;
        for (const m of secundaris) {
            y += sinCycles(fase * m.r) * m.a;
            m.a *= m.k;
        }
        out[i] = y;
        a *= k;
        d *= kd;
    }
    const n = Math.ceil(sr * 0.012);
    const so = noiseBuffer(n, rng);
    filter(so, 'bp', 2200, 0.8, sr);
    for (let i = 0; i < n; i++) out[i] += so[i] * slap * hard * (1 - i / n) ** 2;
    for (let i = 0; i < len; i++) out[i] = saturate(out[i] * 1.3);
    applyEq(out, eq, sr);
    if (crushed) crush(out, crushed, sr);
    return fadeEdges(normalize(out), sr, 6);
}

/** Timbal: closca metal·lica, curta i brillant, amb un cop de baqueta. */
export function timbale(p, sr, rng, hard = 1) {
    const { f0 = 540, t60 = 0.22 } = p;
    const len = Math.ceil(sr * t60 * 1.2) + 64;
    const out = modalBank(len, sr, [
        { f: f0, amp: 1, t60, phase: Math.PI / 2 },
        { f: f0 * 2.14, amp: 0.55, t60: t60 * 0.7, phase: 1 },
        { f: f0 * 3.3, amp: 0.35, t60: t60 * 0.5, phase: 2 },
        { f: f0 * 4.9, amp: 0.2, t60: t60 * 0.3, phase: 3 },
    ]);
    const n = Math.ceil(sr * 0.005);
    const so = noiseBuffer(n, rng);
    filter(so, 'hp', 1800, 0.707, sr);
    for (let i = 0; i < n; i++) out[i] += so[i] * 0.9 * hard * (1 - i / n);
    return fadeEdges(normalize(out), sr, 4);
}

/** Guiro: un tren de tocs curts que s'acceleren una mica. */
export function guiro(p, sr, rng) {
    const { ticks = 11, dur = 0.13, freq = 2800 } = p;
    const len = Math.ceil(sr * (dur + 0.02));
    const out = new Float32Array(len);
    for (let t = 0; t < ticks; t++) {
        const inici = Math.floor(sr * dur * (t / ticks) ** 0.9);
        const n = Math.floor(sr * 0.006);
        const g = 0.5 + 0.5 * Math.sin((Math.PI * t) / ticks);
        for (let i = 0; i < n && inici + i < len; i++) out[inici + i] += (rng() * 2 - 1) * g * (1 - i / n);
    }
    filter(out, 'bp', freq, 1.3, sr);
    return fadeEdges(normalize(out), sr, 4);
}

/** Els drums que pot demanar un kit. */
export const DRUMS = { kick, snare, clap, hat, cymbal, cowbell, rim, shaker, sleigh, tom, timbale, guiro };

// ---------------------------------------------------------------- Instruments

/**
 * Piano electric FM a l'estil del DX7 [10]: un parell 1:1 per al cos i un parell
 * amb una relacio alta per a la barreta, tots dos amb l'index caient. La forca del
 * cop va a l'index, de manera que tocar fort no es nomes mes fort: es mes brillant.
 */
function epiano(p, midi, hard, sr) {
    const { tine = 14, body = 1, length = 2.4 } = p;
    const f = mtof(midi);
    const llarg = Math.max(0.9, length - (midi - 48) * 0.03);
    const len = Math.ceil(sr * llarg);
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const altura = Math.max(0.35, 1 - (midi - 60) / 48);
    let i1 = (0.35 + 1.1 * hard) * altura * body;
    let i2 = (0.45 + 1.5 * hard) * altura;
    const k1 = Math.exp(-dt / 0.42);
    const k2 = Math.exp(-dt / 0.035);
    let aC = 0.72;
    let aL = 0.28;
    const kC = Math.exp(-dt / (0.5 * altura + 0.18));
    const kL = Math.exp(-dt / (1.9 * altura + 0.3));
    const detune = 1.0014;
    const nAtac = Math.floor(sr * 0.0015);
    let f1 = 0;
    let f2 = 0;
    for (let i = 0; i < len; i++) {
        f1 += f * dt;
        f2 += f * detune * dt;
        const a = sinCycles(f1 + (i1 / TAU) * sinCycles(f1));
        const b = sinCycles(f2 + (i2 / TAU) * sinCycles(f2 * tine));
        const atac = i < nAtac ? i / nAtac : 1;
        out[i] = (a * 0.75 + b * 0.5) * (aC + aL) * atac;
        i1 *= k1;
        i2 *= k2;
        aC *= kC;
        aL *= kL;
    }
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

/**
 * Piano acustic: bancs de parcials estirats per la inharmonicitat
 * fn = n f0 sqrt(1 + B n^2) [17]. Cada parcial son dues cordes lleugerament
 * desafinades amb caigudes diferents, que donen alhora el batec i les dues
 * velocitats de caiguda d'un piano de veritat.
 */
function piano(p, midi, hard, sr, rng) {
    const { b = 0.0004, length = 2.6, bright = 1, partials = 16 } = p;
    const f0 = mtof(midi);
    const len = Math.ceil(sr * Math.max(0.9, length - (midi - 48) * 0.025));
    const llista = [];
    const nyq = sr * 0.45;
    const altura = Math.max(0.3, 1 - (midi - 48) / 60);
    for (let n = 1; n <= partials; n++) {
        const f = n * f0 * Math.sqrt(1 + b * n * n);
        if (f > nyq) break;
        // El martell: un cop fort excita mes parcials alts.
        const pes = (1 / n ** (1.6 - 0.75 * hard * bright)) * (0.75 + 0.5 * rng());
        const t60 = (3.4 * altura + 0.5) / (1 + n * 0.28);
        const ph = rng() * 0.6;
        llista.push({ f: f * 0.99985, amp: pes * 0.62, t60: t60 * 0.55, phase: ph });
        llista.push({ f: f * 1.00022, amp: pes * 0.38, t60: t60 * 1.5, phase: ph + 0.2 });
    }
    const out = modalBank(len, sr, llista);
    const nC = Math.floor(sr * 0.014);
    const cop = noiseBuffer(nC, rng);
    filter(cop, 'lp', 1400 + 2400 * hard, 0.707, sr);
    for (let i = 0; i < nC; i++) out[i] += cop[i] * 0.22 * hard * (1 - i / nC) ** 2;
    const nA = Math.floor(sr * 0.0022);
    for (let i = 0; i < nA; i++) out[i] *= i / nA;
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

// Parcials inharmonics [7]. Els de `bell` son els d'una barra lliure.
const CAMPANES = {
    bell: { ratios: [1, 2.756, 5.404, 8.933], amps: [1, 0.55, 0.3, 0.14], t60: 1.9, fall: 0.62 },
    musicbox: { ratios: [1, 2, 3.01, 4.16, 5.43], amps: [1, 0.3, 0.42, 0.16, 0.2], t60: 1.5, fall: 0.5 },
    vibes: { ratios: [1, 3.93, 9.56], amps: [1, 0.32, 0.1], t60: 2.1, fall: 0.42 },
    kalimba: { ratios: [1, 5.9, 11.2], amps: [1, 0.26, 0.07], t60: 0.8, fall: 0.34 },
    // Barra de fusta rebaixada: el primer sobreto a dues octaves i l'altre cap al 10e
    // harmonic [47]. La fusta s'apaga de pressa i els aguts encara mes [J].
    marimba: { ratios: [1, 4, 10], amps: [1, 0.22, 0.05], t60: 0.9, fall: 0.3 },
    // Barra d'acer sense rebaixar, o sigui la barra lliure de `bell` [48], amb menys
    // sobretons i mes llarga [J].
    glock: { ratios: [1, 2.756, 5.404, 8.933], amps: [1, 0.4, 0.22, 0.08], t60: 2.6, fall: 0.55 },
};

function bell(p, midi, hard, sr, rng) {
    const model = CAMPANES[p.model || 'bell'];
    const f0 = mtof(midi);
    const t60 = (p.t60 || model.t60) * Math.max(0.45, 1 - (midi - 72) / 60);
    const llista = model.ratios.map((r, i) => ({
        f: f0 * r,
        amp: model.amps[i] * (i === 0 ? 1 : 0.5 + 0.5 * hard),
        t60: t60 * model.fall ** i,
        phase: rng() * 0.3,
    }));
    const out = modalBank(Math.ceil(sr * t60 * 1.15), sr, llista);
    const nA = Math.floor(sr * 0.001);
    for (let i = 0; i < nA; i++) out[i] *= i / nA;
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 25);
}

/**
 * Corda pinçada: Karplus-Strong estes [17]. El to exacte surt d'un all-pass
 * fraccional, i el filtre de pua fa un buit als harmonics que la pua no excita.
 */
function pluck(p, midi, hard, sr, rng) {
    const { damp = 0.5, decay = 0.996, pick = 0.18, length = 1.6, tone = 6000 } = p;
    const f = mtof(midi);
    const periode = sr / f;
    // El pas baix de dos punts retarda (1 - damp) mostres, a tenir en compte.
    const N = Math.floor(periode - damp - 0.1);
    const frac = periode - damp - N;
    const C = (1 - frac) / (1 + frac);
    const linia = new Float64Array(N);
    const brut = noiseBuffer(N, rng);
    filter(brut, 'lp', tone * (0.45 + 0.55 * hard), 0.707, sr);
    const pp = Math.max(1, Math.floor(N * pick));
    for (let i = 0; i < N; i++) linia[i] = brut[i] - (i >= pp ? brut[i - pp] : 0);
    const len = Math.ceil(sr * length);
    const out = new Float32Array(len);
    let idx = 0;
    let previ = 0;
    let apX = 0;
    let apY = 0;
    const g = decay ** (220 / f);
    for (let i = 0; i < len; i++) {
        const x = linia[idx];
        const lp = ((1 - damp) * x + damp * previ) * g;
        previ = x;
        const y = C * lp + apX - C * apY;
        apX = lp;
        apY = y;
        linia[idx] = y;
        out[i] = x;
        idx = idx + 1 === N ? 0 : idx + 1;
    }
    filter(out, 'hp', 40, 0.707, sr);
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

/** Contrabaix: fonamental rodona, harmonics que marxen de pressa i un toc de dit. */
function upright(p, midi, hard, sr, rng) {
    const { length = 1.5, thump = 0.35 } = p;
    const f0 = mtof(midi);
    const llista = [];
    for (let n = 1; n <= 9; n++) {
        const t60 = length / (1 + (n - 1) * 0.75);
        llista.push({ f: f0 * n * (1 + 0.00035 * n * n), amp: (n === 1 ? 1 : 0.72 / n ** 1.2) * (n > 3 ? hard : 1), t60, phase: rng() * 0.4 });
    }
    const len = Math.ceil(sr * length);
    const out = modalBank(len, sr, llista);
    const n = Math.floor(sr * 0.03);
    const so = noiseBuffer(n, rng);
    filter(so, 'lp', 900, 0.707, sr);
    for (let i = 0; i < n; i++) out[i] += so[i] * thump * (1 - i / n) ** 2;
    const nA = Math.floor(sr * 0.004);
    for (let i = 0; i < nA; i++) out[i] *= i / nA;
    for (let i = 0; i < len; i++) out[i] = saturate(out[i] * 1.2);
    return fadeEdges(normalize(out, 0.85), sr, 25);
}

/**
 * Baix 808: un sinus llarg amb una mica de caiguda de to al principi i saturacio.
 * La saturacio no es decoracio: els harmonics que afegeix son el que el mobil pot
 * reproduir, perque l'altaveu d'un telefon no baixa fins a 50 Hz.
 */
function bass808(p, midi, hard, sr) {
    const { length = 2.6, drive = 2.2, drop = 0.1, dropTau = 0.02, decay = 2.4 } = p;
    const f = mtof(midi);
    const len = Math.ceil(sr * length);
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const k = Math.exp((-6.9078 * dt) / decay);
    const kd = Math.exp(-dt / dropTau);
    let a = 1;
    let d = drop;
    let fase = 0;
    const dg = saturate(drive);
    const nA = Math.floor(sr * 0.002);
    for (let i = 0; i < len; i++) {
        fase += f * (1 + d) * dt;
        // El segon harmonic parell dona cos sense embrutar el fonamental.
        const s = sinCycles(fase) + 0.18 * sinCycles(fase * 2 + 0.25);
        out[i] = (saturate(s * drive * a) / dg) * (i < nA ? i / nA : 1);
        a *= k;
        d *= kd;
    }
    return fadeEdges(normalize(out, 0.9), sr, 40);
}

/**
 * Sub net, per als estils on el baix no ha de cridar l'atencio: una mica de
 * saturacio i prou, i que es desfaci com una nota de contrabaix.
 */
function sub(p, midi, hard, sr) {
    return bass808({ length: 1.8, drive: 1.3, drop: 0.04, decay: 2.2, ...p }, midi, hard, sr);
}

/**
 * Subtractiu: dues dents de serra per un filtre de quatre pols tipus ladder, amb
 * la tanh al llaç de realimentacio. Serveix per al baix tipus Moog, els stabs i el
 * brass sintetic.
 */
function subtractive(p, midi, hard, sr) {
    const {
        length = 1.2, cutoff = 380, envAmount = 2400, envTau = 0.13, res = 0.25,
        attack = 0.003, detune = 0.004, sub2 = 0.5, sustain = 0.6, decay = 0.9, square = 0,
        envAttack = 0,
    } = p;
    const f = mtof(midi);
    const len = Math.ceil(sr * length);
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const d1 = f * (1 + detune) * dt;
    const d2 = f * (1 - detune) * dt;
    const d3 = (f / 2) * dt;
    const kE = Math.exp(-dt / envTau);
    const kA = Math.exp((-6.9078 * dt) / decay);
    let env = 1;
    // El que falta perque el filtre s'acabi d'obrir: amb `envAttack`, s'obre a poc a poc.
    let falta = envAttack > 0 ? 1 : 0;
    const kR = envAttack > 0 ? Math.exp(-dt / envAttack) : 0;
    let amp = 1;
    let p1 = 0;
    let p2 = 0.37;
    let p3 = 0;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    let g = 0;
    const amount = envAmount * (0.55 + 0.45 * hard);
    const nA = Math.max(1, Math.floor(sr * attack));
    for (let i = 0; i < len; i++) {
        if ((i & 15) === 0) {
            const fc = Math.min(sr * 0.42, cutoff + amount * env * (1 - falta));
            g = 1 - Math.exp((-TAU * fc) / sr);
        }
        p1 += d1;
        if (p1 >= 1) p1 -= 1;
        p2 += d2;
        if (p2 >= 1) p2 -= 1;
        p3 += d3;
        if (p3 >= 1) p3 -= 1;
        const a = 2 * p1 - 1 - polyBlep(p1, d1);
        const b = square > 0
            ? (p2 < 0.5 ? 1 : -1) + polyBlep(p2, d2) - polyBlep((p2 + 0.5) % 1, d2)
            : 2 * p2 - 1 - polyBlep(p2, d2);
        const c = (p3 < 0.5 ? 1 : -1) + polyBlep(p3, d3) - polyBlep((p3 + 0.5) % 1, d3);
        const x = saturate((a + b) * 0.45 + c * sub2 * 0.45 - res * 4 * s3);
        s0 += g * (x - s0);
        s1 += g * (s0 - s1);
        s2 += g * (s1 - s2);
        s3 += g * (s2 - s3);
        out[i] = s3 * (sustain + (1 - sustain) * amp) * (i < nA ? i / nA : 1);
        env *= kE;
        falta *= kR;
        amp *= kA;
    }
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

/**
 * Metall sintetic: l'stab subtractiu amb el filtre que s'obre una mica despres de
 * l'atac i es tanca amb la nota, i mes brillant com mes fort [46]. Es el que el fa
 * sonar bufat i no pas pinçat.
 */
function brass(p, midi, hard, sr) {
    return subtractive({
        cutoff: 420, envAmount: 4200, envTau: 0.22, envAttack: 0.035, attack: 0.02, res: 0.12,
        sub2: 0, detune: 0.006, sustain: 0.65, decay: 1.1, length: 1.1, ...p,
    }, midi, hard, sr);
}

// Els tirants de l'orgue, de 16' a 1', com a multiples de la nota (la de 8') [44].
const TIRANTS = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8];

/**
 * Orgue de rodes dentades: additiu, un sinus per tirant [44]. Cada pas del tirant
 * (0-8) son uns 3 dB [J]. El clic de la tecla son els contactes [44], uns pocs ms de
 * soroll, i la percussio opcional es un harmonic que s'apaga de pressa.
 */
function organ(p, midi, hard, sr, rng) {
    const { drawbars = [8, 8, 8, 0, 0, 0, 0, 0, 0], length = 2.4, click = 0.3, perc = 0, percHarmonic = 3 } = p;
    const f0 = mtof(midi);
    const llista = [];
    drawbars.forEach((nivell, i) => {
        if (nivell > 0) llista.push({ f: f0 * TIRANTS[i], amp: 10 ** (((nivell - 8) * 3) / 20), t60: 40, phase: rng() * TAU });
    });
    if (perc > 0) llista.push({ f: f0 * percHarmonic, amp: perc * (0.6 + 0.4 * hard), t60: 0.6, phase: 0 });
    const out = modalBank(Math.ceil(sr * length), sr, llista);
    const n = Math.ceil(sr * 0.004);
    const so = noiseBuffer(n, rng);
    filter(so, 'bp', 2500, 0.8, sr);
    for (let i = 0; i < n; i++) out[i] += so[i] * click * (1 - i / n);
    const nA = Math.floor(sr * 0.003);
    for (let i = 0; i < nA; i++) out[i] *= i / nA;
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

/**
 * Flauta i xiulet: un sinus amb pocs harmonics i l'ale, soroll amb el to de la nota i
 * mes fort a l'atac [45]. El vibrato entra tard i mou el to i el volum, que es el que
 * fa el bufador quan varia la pressio [45]. Tot dins del buffer, com la resta.
 */
function flute(p, midi, hard, sr, rng) {
    const {
        length = 1.8, harmonics = [1, 0.18, 0.06], breath = 0.12, chiff = 0.4, attack = 0.05,
        vibratoHz = 5.2, vibratoCents = 14, vibratoDelay = 0.25,
    } = p;
    const f = mtof(midi);
    const len = Math.ceil(sr * length);
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const ale = noiseBuffer(len, rng);
    filter(ale, 'bp', Math.min(f * 2, sr * 0.4), 1.2, sr);
    normalize(ale, 1);
    const nA = Math.max(1, Math.floor(sr * attack));
    const kC = Math.exp(-dt / 0.04);
    let c = chiff * hard;
    let fase = 0;
    for (let i = 0; i < len; i++) {
        const t = i * dt;
        const vib = Math.min(1, Math.max(0, (t - vibratoDelay) / 0.3)) * sinCycles(vibratoHz * t);
        fase += f * 2 ** ((vibratoCents * vib) / 1200) * dt;
        let y = 0;
        for (let h = 0; h < harmonics.length; h++) y += harmonics[h] * sinCycles(fase * (h + 1));
        const env = Math.min(1, i / nA) * (1 + 0.08 * vib);
        out[i] = (y + ale[i] * (breath + c)) * env;
        c *= kC;
    }
    return fadeEdges(normalize(out, 0.5 + 0.35 * hard), sr, 30);
}

export const INSTRUMENTS = { epiano, piano, bell, pluck, upright, bass808, sub, subtractive, brass, organ, flute };

/** Una nota d'un instrument. Son mono: l'amplada la dona el bus (cor, panoramic). */
export function renderNote(inst, midi, hard, sr, rng) {
    const fn = INSTRUMENTS[inst.type];
    if (!fn) throw new Error(`Instrument desconegut: ${inst.type}`);
    const out = fn(inst, midi, hard, sr, rng);
    // El que fa que un piano soni "mostrejat d'un disc" i no pas gravat ahir.
    applyEq(out, inst.eq, sr);
    if (inst.crushed) crush(out, inst.crushed, sr);
    return out;
}

// ---------------------------------------------------------------------- Pads

/** FFT complexa iterativa, al mateix lloc. `sign` = 1 per a la inversa. */
function fft(re, im, sign) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) {
            let t = re[i]; re[i] = re[j]; re[j] = t;
            t = im[i]; im[i] = im[j]; im[j] = t;
        }
    }
    for (let mida = 2; mida <= n; mida <<= 1) {
        const meitat = mida >> 1;
        const ang = (sign * TAU) / mida;
        const wr = Math.cos(ang);
        const wi = Math.sin(ang);
        for (let i = 0; i < n; i += mida) {
            let cr = 1;
            let ci = 0;
            for (let k = 0; k < meitat; k++) {
                const a = i + k;
                const b = a + meitat;
                const xr = re[b] * cr - im[b] * ci;
                const xi = re[b] * ci + im[b] * cr;
                re[b] = re[a] - xr;
                im[b] = im[a] - xi;
                re[a] += xr;
                im[a] += xi;
                const t = cr * wr - ci * wi;
                ci = cr * wi + ci * wr;
                cr = t;
            }
        }
    }
}

// Els formants d'una "a" oberta, per al perfil de cor.
const FORMANTS = [[720, 130, 1], [1180, 150, 0.55], [2650, 220, 0.3]];

function padHarmonic(perfil, h, f) {
    switch (perfil) {
        case 'choir': {
            let a = 0.02;
            for (const [fc, bw, g] of FORMANTS) a += g * Math.exp(-(((f - fc) / bw) ** 2));
            return a / h ** 0.35;
        }
        case 'warm': return 1 / h ** 2.1;
        case 'glass': return (h % 2 ? 1 : 0.3) / h ** 1.5;
        default: return 1 / h ** 1.05;
    }
}

/**
 * PADsynth [16]: a cada harmonic se li dona una amplada gaussiana que creix amb la
 * frequencia, es posen fases a l'atzar i es fa una sola FFT inversa. Surt un so
 * d'ensemble en un sol buffer, i com que es una IFFT d'un periode sencer, fa el
 * bucle perfecte sense cap encreuament.
 *
 * Dues fases diferents donen un parell estereo decorrelat, i amb el truc de la
 * part real i la part imaginaria surt de franc amb la mateixa transformada: es
 * posen L + iR a l'espectre i a la sortida ja hi ha tots dos canals.
 */
export function padLoop(p, midi, sr, rng) {
    const { profile = 'strings', bandwidth = 32, size = 65536, harmonics = 48, lowpass = 0 } = p;
    const n = size;
    const meitat = n / 2;
    const f0 = mtof(midi);
    const espectre = new Float64Array(meitat);
    for (let h = 1; h <= harmonics; h++) {
        const f = f0 * h;
        if (f > sr * 0.45) break;
        let a = padHarmonic(profile, h, f);
        if (lowpass) a /= 1 + (f / lowpass) ** 4;
        const bwHz = (2 ** (bandwidth / 1200) - 1) * f;
        const bwBins = Math.max(1, (bwHz / sr) * n);
        const centre = (f / sr) * n;
        const abast = Math.ceil(bwBins * 2.5);
        const inici = Math.max(1, Math.floor(centre - abast));
        const fi = Math.min(meitat - 1, Math.ceil(centre + abast));
        for (let k = inici; k <= fi; k++) {
            const x = (k - centre) / bwBins;
            espectre[k] += (a * Math.exp(-x * x)) / Math.sqrt(bwBins);
        }
    }
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let k = 1; k < meitat; k++) {
        const a = espectre[k];
        if (a === 0) continue;
        const pl = rng() * TAU;
        const pr = rng() * TAU;
        // X[k] = A e^(i pl) + i A e^(i pr), i el conjugat hermitic de cadascun a n-k.
        const lr = a * Math.cos(pl);
        const li = a * Math.sin(pl);
        const rr = a * Math.cos(pr);
        const ri = a * Math.sin(pr);
        re[k] = lr - ri;
        im[k] = li + rr;
        re[n - k] = lr + ri;
        im[n - k] = -li + rr;
    }
    fft(re, im, 1);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        L[i] = re[i];
        R[i] = im[i];
    }
    let max = 0;
    for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(L[i]), Math.abs(R[i]));
    const g = 0.7 / (max || 1);
    for (let i = 0; i < n; i++) {
        L[i] *= g;
        R[i] *= g;
    }
    return [L, R];
}

// --------------------------------------------------------------------- Espai

/**
 * Resposta impulsional per al ConvolverNode: soroll que cau, mes fosc com mes va
 * [11]. Els dos canals son sorolls diferents, que es d'on surt l'amplada. Les
 * primeres reflexions van a part perque una sala petita es reconeix per elles.
 */
export function impulseResponse(p, sr, rng) {
    const { seconds = 1.1, damp = 5000, dampEnd = 1400, predelay = 0.012, early = 0.5 } = p;
    const len = Math.ceil(sr * (seconds + predelay));
    const canals = [new Float32Array(len), new Float32Array(len)];
    const inici = Math.floor(sr * predelay);
    for (const canal of canals) {
        let lp = 0;
        const k = Math.exp(-6.9078 / (seconds * sr));
        let e = 1;
        for (let i = inici; i < len; i++) {
            const t = (i - inici) / (len - inici);
            const fc = damp + (dampEnd - damp) * Math.min(1, t * 2.2);
            const g = 1 - Math.exp((-TAU * fc) / sr);
            lp += g * ((rng() * 2 - 1) - lp);
            canal[i] = lp * e;
            e *= k;
        }
        for (let r = 0; r < 7; r++) {
            const pos = inici + Math.floor(sr * (0.004 + rng() * 0.05));
            if (pos < len) canal[pos] += (rng() > 0.5 ? 1 : -1) * early * (1 - r / 9);
        }
        // Atac rapid, no instantani: sense aixo la reverb afegeix un clic a cada cop.
        const nA = Math.floor(sr * 0.002);
        for (let i = 0; i < nA; i++) canal[inici + i] *= i / nA;
        filter(canal, 'hp', 180, 0.707, sr);
        fadeEdges(canal, sr, 30);
    }
    return canals;
}

/**
 * El llit de vinil: siulet, un bony de baixos i els petits cruixits. Es fa en bucle
 * per a tota la sessio, i la durada no coincideix amb cap compas perquè els
 * cruixits no caiguin sempre al mateix lloc de la musica.
 */
export function vinylLoop(p, sr, rng) {
    const { seconds = 7.3, hiss = 0.05, crackles = 7, pops = 0.9, rumble = 0.25 } = p;
    const len = Math.ceil(sr * seconds);
    const canals = [];
    for (let c = 0; c < 2; c++) {
        const out = noiseBuffer(len, rng);
        filter(out, 'hp', 2200, 0.707, sr);
        filter(out, 'lp', 9000, 0.707, sr);
        for (let i = 0; i < len; i++) out[i] *= hiss;
        const baix = noiseBuffer(len, rng);
        filter(baix, 'lp', 70, 0.707, sr);
        for (let i = 0; i < len; i++) out[i] += baix[i] * rumble;
        const total = Math.floor(seconds * crackles);
        for (let k = 0; k < total; k++) {
            const pos = Math.floor(rng() * (len - 400));
            const g = 0.12 + rng() ** 3 * 0.5;
            const n = 20 + Math.floor(rng() * 90);
            for (let i = 0; i < n; i++) out[pos + i] += (rng() * 2 - 1) * g * (1 - i / n) ** 2;
        }
        const grossos = Math.floor(seconds * pops);
        for (let k = 0; k < grossos; k++) {
            const pos = Math.floor(rng() * (len - 2000));
            const g = 0.5 + rng() * 0.5;
            const n = 300 + Math.floor(rng() * 700);
            const f = 900 + rng() * 2000;
            for (let i = 0; i < n; i++) out[pos + i] += Math.sin((TAU * f * i) / sr) * g * (1 - i / n) ** 3;
        }
        canals.push(out);
    }
    // El bucle: una mica d'encreuament per no tenir un salt a cada volta.
    const x = Math.floor(sr * 0.05);
    for (const out of canals) {
        for (let i = 0; i < x; i++) {
            const t = i / x;
            out[i] = out[i] * t + out[len - x + i] * (1 - t);
        }
    }
    return canals;
}

/** Una pujada de soroll filtrat per entrar en una seccio. */
export function riser(p, sr, rng) {
    const { seconds = 2, from = 500, to = 9000, q = 3 } = p;
    const len = Math.ceil(sr * seconds);
    const out = noiseBuffer(len, rng);
    // Filtre d'estat variable: un biquad no aguanta una escombrada tan llarga.
    let lp = 0;
    let bp = 0;
    const dump = 1 / q;
    for (let i = 0; i < len; i++) {
        const t = i / len;
        const fc = from * (to / from) ** t;
        const g = 2 * Math.sin((Math.PI * Math.min(fc, sr * 0.16)) / sr);
        const hp = out[i] - lp - dump * bp;
        bp += g * hp;
        lp += g * bp;
        out[i] = bp * t ** 1.6;
    }
    return fadeEdges(normalize(out, 0.8), sr, 15);
}

/** El plat de dalt a baix, per arribar a un cop. */
export function reverseCymbal(p, sr, rng) {
    const seconds = p.seconds || 1;
    const c = cymbal({ decay: seconds * 1.05, wash: 0.8 }, sr, rng);
    const len = Math.min(c.length, Math.ceil(sr * seconds));
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = c[len - 1 - i];
    return fadeEdges(normalize(out, 0.8), sr, 4, 40);
}

/** El cop de sub que marca l'entrada d'una seccio. */
export function impact(p, sr, rng) {
    const { from = 110, to = 38, seconds = 1.2 } = p;
    const len = Math.ceil(sr * seconds);
    const out = new Float32Array(len);
    const dt = 1 / sr;
    const k = Math.exp((-6.9078 * dt) / seconds);
    let a = 1;
    let fase = 0;
    for (let i = 0; i < len; i++) {
        const f = to + (from - to) * Math.exp(-(i * dt) / 0.06);
        fase += f * dt;
        out[i] = saturate(sinCycles(fase) * a * 1.6);
        a *= k;
    }
    const n = Math.ceil(sr * 0.25);
    const so = noiseBuffer(n, rng);
    filter(so, 'lp', 2400, 0.707, sr);
    for (let i = 0; i < n; i++) out[i] += so[i] * 0.3 * (1 - i / n) ** 3;
    return fadeEdges(normalize(out, 0.85), sr, 20);
}
