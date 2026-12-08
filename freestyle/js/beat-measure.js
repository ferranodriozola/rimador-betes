// Mesures de nivell d'un AudioBuffer, per a la pagina de proves. No forma part del que
// es baixa la pagina del Freestyle.
//
// Per que no n'hi ha prou amb l'RMS: compta igual un sub de 45 Hz que una veu, i un
// estil ple d'808 surt molt mes fort del que sona, sobretot a un mobil. La ponderacio
// K de BS.1770 [42] compensa aixo.
//
// L'integrat es el de BS.1770: blocs de 400 ms amb un 75 % d'encavalcament, porta
// absoluta de -70 i porta relativa de -10 LU. Els filtres son els publicats per a 48 kHz
// redissenyats per a la frequencia del buffer, per aixo es diu "aprox." a la pagina.

function kWeight(x, sr) {
    // Primera etapa: prestatge alt de +4 dB cap als 1,7 kHz. Segona: pas alt cap als 38 Hz.
    const f0 = 1681.974450955533;
    const G = 3.999843853973347;
    const Q = 0.7071752369554196;
    const K = Math.tan((Math.PI * f0) / sr);
    const Vh = 10 ** (G / 20);
    const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    const pb = [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0];
    const pa = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];

    const f1 = 38.13547087602444;
    const Q1 = 0.5003270373238773;
    const K1 = Math.tan((Math.PI * f1) / sr);
    const a01 = 1 + K1 / Q1 + K1 * K1;
    const rb = [1, -2, 1];
    const ra = [(2 * (K1 * K1 - 1)) / a01, (1 - K1 / Q1 + K1 * K1) / a01];

    const out = new Float64Array(x.length);
    let z1 = 0;
    let z2 = 0;
    let w1 = 0;
    let w2 = 0;
    for (let i = 0; i < x.length; i++) {
        const a = pb[0] * x[i] + z1;
        z1 = pb[1] * x[i] - pa[0] * a + z2;
        z2 = pb[2] * x[i] - pa[1] * a;
        const b = rb[0] * a + w1;
        w1 = rb[1] * a - ra[0] * b + w2;
        w2 = rb[2] * a - ra[1] * b;
        out[i] = b;
    }
    return out;
}

function integratedLoudness(channels, sr) {
    const pesats = channels.map((c) => kWeight(c, sr));
    const bloc = Math.floor(sr * 0.4);
    const pas = Math.floor(bloc / 4);
    const energies = [];
    for (let inici = 0; inici + bloc <= pesats[0].length; inici += pas) {
        let e = 0;
        for (const c of pesats) {
            let s = 0;
            for (let i = inici; i < inici + bloc; i++) s += c[i] * c[i];
            e += s / bloc;
        }
        energies.push(e);
    }
    const lufs = (e) => -0.691 + 10 * Math.log10(e);
    const mitjana = (llista) => llista.reduce((a, b) => a + b, 0) / (llista.length || 1);
    const absoluts = energies.filter((e) => lufs(e) > -70);
    const llindar = lufs(mitjana(absoluts)) - 10;
    return lufs(mitjana(absoluts.filter((e) => lufs(e) > llindar)));
}

/** { peakDb, rmsDb, lufs, crest } d'un AudioBuffer. */
export function measure(buffer) {
    const canals = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) canals.push(buffer.getChannelData(c));
    let peak = 0;
    let suma = 0;
    let n = 0;
    for (const c of canals) {
        for (let i = 0; i < c.length; i++) {
            const a = Math.abs(c[i]);
            if (a > peak) peak = a;
            suma += c[i] * c[i];
            n++;
        }
    }
    const rms = Math.sqrt(suma / n);
    const peakDb = 20 * Math.log10(peak || 1e-9);
    const rmsDb = 20 * Math.log10(rms || 1e-9);
    return { peakDb, rmsDb, lufs: integratedLoudness(canals, buffer.sampleRate), crest: peakDb - rmsDb };
}
