// Les escenes del wrapped. Cada una és una funció pinta(c, t) que dibuixa el
// segon t damunt d'un canvas de 1080×1920. La mateixa funció fa la targeta de la
// pàgina, la imatge (l'últim fotograma) i el vídeo (tots els fotogrames).

const W = 1080, H = 1920, PI2 = Math.PI * 2;
const ROSA = '#ff91ff', CIAN = '#00ffff', GROC = '#f6ff00', VERMELL = '#d30505', CREMA = '#fffbd1',
      NIT = '#05062d', BLAU = '#0055ff', TARONJA = '#ff8c1a', NEGRE = '#000', BLANC = '#fff';
const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];

// ------------------------------------------------------------------ Eines
const num = n => Math.round(n).toLocaleString('ca-ES', { useGrouping: 'always' });
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const barreja = (a, b, x) => a + (b - a) * x;
/** 0 abans de "quan", 1 quan han passat "dura" segons, amb frenada. */
const va = (t, quan = 0, dura = .8) => 1 - (1 - lim((t - quan) / dura)) ** 3;
/** Com va(), però es passa una mica i torna: per a les coses que salten. */
const salta = (t, quan = 0, dura = .7) => {
    const x = lim((t - quan) / dura) - 1;
    return x === -1 ? 0 : 1 + 2.7 * x ** 3 + 1.7 * x ** 2;
};
/** Nombres a l'atzar, però sempre els mateixos: el vídeo ha de sortir igual cada cop. */
function atzar(llavor) {
    let a = llavor;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let x = Math.imul(a ^ (a >>> 15), 1 | a);
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}
const deMes = mes => (/^[ao]/.test(mes) ? 'd’' : 'de ') + mes;
function dataLlarga(iso) {
    const [, mes, dia] = iso.split('-').map(Number);
    return `${dia} ${deMes(MESOS[mes - 1])}`;
}

const FONT = { titol: 'Anton, Impact, sans-serif', text: 'Comic, sans-serif', led: '"Courier New", monospace', afi: 'Fonetica, sans-serif' };

/** Escriu una ratlla i, si no hi cap, l'encongeix fins a "max". Torna l'amplada. */
function txt(c, s, x, y, mida, o = {}) {
    const posa = m => { c.font = `${o.pes || (o.font && o.font !== 'text' ? 400 : 700)} ${m}px ${FONT[o.font || 'text']}`; };
    posa(mida);
    let ample = c.measureText(s).width;
    if (o.max && ample > o.max) { mida *= o.max / ample; posa(mida); ample = o.max; }
    c.textAlign = o.a || 'center';
    c.textBaseline = o.base || 'middle';
    if (o.vora) { c.lineJoin = 'round'; c.strokeStyle = o.vora; c.lineWidth = o.gruix || mida * .16; c.strokeText(s, x, y); }
    c.fillStyle = o.color || NEGRE;
    c.fillText(s, x, y);
    return ample;
}

/** Escriu un paràgraf partit en ratlles. Torna la y de sota. */
function paragraf(c, s, x, y, mida, max, o = {}) {
    c.font = `${o.pes || 700} ${mida}px ${FONT[o.font || 'text']}`;
    const ratlles = [''];
    for (const mot of s.split(' ')) {
        const prova = ratlles.at(-1) ? `${ratlles.at(-1)} ${mot}` : mot;
        if (c.measureText(prova).width > max && ratlles.at(-1)) ratlles.push(mot); else ratlles[ratlles.length - 1] = prova;
    }
    for (const ratlla of ratlles) { txt(c, ratlla, x, y, mida, o); y += mida * 1.25; }
    return y;
}

function cercle(c, x, y, r, color) { c.beginPath(); c.arc(x, y, Math.max(r, 0), 0, PI2); c.fillStyle = color; c.fill(); }

/** Una caixa amb relleu, com les de dades.html. */
function caixa(c, x, y, w, h, fons = CREMA, clar = '#ff5a4a', fosc = '#7d0303') {
    const g = 10;
    c.fillStyle = clar; c.fillRect(x - g, y - g, w + 2 * g, h + 2 * g);
    c.fillStyle = fosc;
    c.beginPath(); c.moveTo(x + w + g, y - g); c.lineTo(x + w + g, y + h + g); c.lineTo(x - g, y + h + g);
    c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y); c.fill();
    c.fillStyle = fons; c.fillRect(x, y, w, h);
}

/** El comptador negre amb xifres verdes. */
function comptador(c, y, h, xifra, sota, x = 90, w = 900) {
    caixa(c, x, y, w, h, NEGRE, '#d8d8d8', '#6b6b6b');
    txt(c, xifra, x + w / 2, y + h * .4, h * .5, { font: 'led', pes: 700, color: '#00ff00', max: w - 60 });
    txt(c, sota, x + w / 2, y + h * .8, h * .16, { color: CIAN, max: w - 60 });
}

const BOMBOLLES = (() => { const r = atzar(7); return Array.from({ length: 34 }, () => [r(), r(), r(), r()]); })();
function bombolles(c, t, y0, alt, color = 'rgba(255,255,255,.55)') {
    c.lineWidth = 3;
    for (const [x, y, mida, v] of BOMBOLLES) {
        const r = 8 + mida * 38, yy = y0 + alt - ((y * alt + t * (20 + v * 50)) % (alt + 2 * r)) + r;
        c.beginPath(); c.arc(x * W, yy, r, 0, PI2); c.strokeStyle = color; c.stroke();
        c.beginPath(); c.arc(x * W, yy, r * .65, 3.6, 4.6); c.stroke();
    }
}

/** El fons, el titular i el peu, que són iguals a totes. */
function marc(c, t, fons, titular, sota, { clar = false, bandes = true } = {}) {
    c.fillStyle = fons; c.fillRect(0, 0, W, H);
    if (bandes) {
        c.save(); c.beginPath(); c.rect(0, 110, W, 300); c.clip();
        c.fillStyle = VERMELL; c.fillRect(0, 110, W, 300);
        bombolles(c, t, 110, 300, 'rgba(255,255,255,.28)');
        c.restore();
    }
    const x = W / 2 + (1 - va(t, 0, .6)) * -W;
    const ratlles = titular.split('\n'), mida = ratlles.length > 1 ? 104 : 128;
    ratlles.forEach((r, i) => txt(c, r.toUpperCase(), x, 262 + (i - (ratlles.length - 1) / 2) * 122, mida, { font: 'titol', color: GROC, max: 960 }));
    if (sota) { c.globalAlpha = va(t, .4); paragraf(c, sota, W / 2, 470, 40, 920, { color: clar ? BLANC : NEGRE }); c.globalAlpha = 1; }
    txt(c, 'Rimador.cat', W / 2, 1806, 66, { font: 'titol', color: ROSA, vora: clar ? '#0077aa' : NEGRE, gruix: 14 });
    txt(c, 'Wrapped 2026', W / 2, 1868, 32, { color: clar ? BLANC : NEGRE });
}
function peix(c, x, y, mida, gir = 0) { c.save(); c.translate(x, y); c.rotate(gir); c.drawImage(PEIX, -mida / 2, -mida / 2, mida, mida); c.restore(); }

/** Un polígon suau que passa pels punts mitjans. */
function ona(c, punts) {
    c.moveTo(...punts[0]);
    for (let i = 1; i < punts.length - 1; i++) c.quadraticCurveTo(...punts[i], (punts[i][0] + punts[i + 1][0]) / 2, (punts[i][1] + punts[i + 1][1]) / 2);
    c.lineTo(...punts.at(-1));
}

// ---------------------------------------------------------- Targetes globals
function gXifres(c, t) {
    marc(c, t, ROSA, 'Gairebé cinc mesos\nde rimes', `Del 3 d’agost al ${dataLlarga(D.dies.at(-1))} del 2026`);
    [['cerques', D.cerques], ['paraules diferents', D.paraules], ['usuaris', D.usuaris]].forEach(([nom, n], i) => {
        const x = va(t, .5 + i * .5, 1.8);
        comptador(c, 600 + i * 300, 240, num(n * x), nom.toUpperCase());
    });
    peix(c, barreja(-200, 860, va(t, 1, 3)), 1610 + Math.sin(t * 3) * 12, 210, Math.sin(t * 3) * .08);
    txt(c, `${num(D.cerques / D.dies.length)} cerques cada dia`, 90, 1610, 52, { a: 'left', max: 620 });
}

function gParaula(c, t) {
    const [[primera]] = D.topParaules;
    marc(c, t, CIAN, `La paraula de l’any\nés ${primera}`, 'Quants usuaris diferents l’han cercada');
    const terra = 1230, escala = 560 / D.topParaules[0][1];
    [[1, 90, '#d4d4d4'], [0, 390, '#ffcc00'], [2, 690, '#cd7f32']].forEach(([i, x, color], k) => {
        const [mot, n] = D.topParaules[i], h = n * escala * va(t, .6 + [1, 0, 2][k] * .25, 1);
        c.fillStyle = color; c.fillRect(x, terra - h, 290, h);
        c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x, terra - h, 290, 12);
        txt(c, num(n * va(t, .6, 1.4)), x + 145, terra - 50, 70, { font: 'titol' });
        txt(c, mot, x + 145, terra - h - 46, 72, { max: 280 });
    });
    c.fillStyle = NEGRE; c.fillRect(60, terra, 960, 10);
    D.topParaules.slice(3).forEach(([mot, n], i) => {
        c.globalAlpha = va(t, 1.8 + i * .12);
        const col = i % 2, y = 1320 + Math.floor(i / 2) * 100;
        txt(c, `${i + 4}. ${mot}`, 110 + col * 460, y, 54, { a: 'left', max: 300 });
        txt(c, n, 480 + col * 460, y, 54, { a: 'right' });
        c.globalAlpha = 1;
    });
}

function gMoments(c, t) {
    marc(c, t, CREMA, 'L’any en vuit\nparaules', 'Quants usuaris les van cercar en la seva millor setmana');
    c.fillStyle = VERMELL; c.fillRect(W / 2 - 5, 600, 10, 1100 * va(t, .4, 3));
    const max = Math.max(...D.moments.map(m => m[2]));
    D.moments.forEach(([quan, mot, n], i) => {
        const p = salta(t, .6 + i * .35), y = 660 + i * 138, dreta = i % 2, x = W / 2 + (dreta ? 70 : -70), a = dreta ? 'left' : 'right';
        if (p <= 0) return;
        cercle(c, W / 2, y, (16 + 34 * Math.sqrt(n / max)) * p, VERMELL);
        txt(c, n, W / 2, y + 2, 34, { color: BLANC });
        c.globalAlpha = lim(p);
        txt(c, mot, x, y - 10, 58 + 40 * Math.sqrt(n / max), { a, max: 420 });
        txt(c, quan, x, y + 50, 32, { a, pes: 400 });
        c.globalAlpha = 1;
    });
}

function gRima(c, t) {
    const [primera] = D.rimes;
    marc(c, t, ROSA, 'La rima de l’any\nés la a tònica', `${num(D.rimesDiferents)} rimes consonants diferents, i aquestes són les més buscades`);
    const max = primera[1], llocs = [[320, 850, 0], [800, 800, 1], [810, 1190, 2], [330, 1280, 3], [660, 1520, 4], [230, 1590, 5]];
    for (const [x, y, i] of llocs) {
        const [rima, n, mots] = D.rimes[i], r = 235 * Math.sqrt(n / max) * .98 * salta(t, .6 + i * .22, .9);
        const yy = y + Math.sin(t * 1.4 + i) * 8;
        cercle(c, x, yy, r, i ? CREMA : GROC);
        c.lineWidth = 8; c.strokeStyle = VERMELL; c.stroke();
        if (r < 60) continue;
        txt(c, `/${rima}/`, x, yy - r * .38, r * .5, { font: 'afi', pes: 700 });
        txt(c, num(n), x, yy + r * .05, r * .28, { font: 'titol', color: VERMELL });
        txt(c, mots[0], x, yy + r * .36, r * .2, { max: r * 1.5 });
        txt(c, mots[1], x, yy + r * .6, r * .2, { max: r * 1.3 });
    }
}

function gRellotge(c, t) {
    marc(c, t, NIT, 'De dia se cerca,\nde nit es juga', 'Quina part de les cerques i de les partides es fa cada mitja hora', { clar: true });
    const cx = W / 2, cy = 1050, r0 = 130, r1 = 400, max = 7;
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.18)';
    for (const p of [2, 4, 6]) { c.beginPath(); c.arc(cx, cy, r0 + (r1 - r0) * p / max, 0, PI2); c.stroke(); }
    // Els percentatges, cap a les 4 de la matinada, que és on no passa cap línia.
    for (const p of [2, 4, 6]) { const r = r0 + (r1 - r0) * p / max; txt(c, `${p}%`, cx + r * Math.cos(.52), cy + r * -Math.sin(.52), 26, { color: 'rgba(255,255,255,.8)', vora: NIT, gruix: 10 }); }
    const angle = i => i / 48 * PI2 - Math.PI / 2, fins = va(t, .5, 2.6) * 48;
    for (const [dades, color] of [[D.horesPartides, ROSA], [D.horesCerques, CIAN]]) {
        c.beginPath();
        for (let i = 0; i <= Math.min(fins, 48); i++) {
            const r = r0 + (r1 - r0) * dades[i % 48] / max, a = angle(i + .5);
            c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = color; c.stroke();
        if (fins >= 47.9) { c.globalAlpha = .16; c.fillStyle = color; c.fill(); c.globalAlpha = 1; }
    }
    for (const h of [0, 3, 6, 9, 12, 15, 18, 21]) txt(c, `${h} h`, cx + Math.cos(angle(h * 2)) * 460, cy + Math.sin(angle(h * 2)) * 455, 40, { color: BLANC });
    const pic = d => { const i = d.indexOf(Math.max(...d)); return `${Math.floor(i / 2)}.${i % 2 ? '30' : '00'}`; };
    c.globalAlpha = va(t, 2.6);
    [[CIAN, `Cerques: el pic és a les ${pic(D.horesCerques)}`], [ROSA, `Partides: el pic és a les ${pic(D.horesPartides)}`]].forEach(([color, s], i) => {
        cercle(c, 180, 1600 + i * 64, 16, color); txt(c, s, 220, 1602 + i * 64, 42, { a: 'left', color: BLANC, max: 760 });
    });
    c.globalAlpha = 1;
    txt(c, 'Cerques des de l’11 de setembre: abans no se’n desava l’hora.', W / 2, 1722, 28, { color: 'rgba(255,255,255,.75)', pes: 400, max: 960 });
}

function gCalendari(c, t) {
    const max = Math.max(...D.perDia), record = D.perDia.indexOf(max);
    marc(c, t, CREMA, `${dataLlarga(D.dies[record])},\ndia rècord`, `${num(max)} cerques de ${D.usuarisDia[record]} usuaris`);
    const x0 = 210, y0 = 610, w = 108, h = 46, sumes = Array(7).fill(0), quants = Array(7).fill(0);
    ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'].forEach((d, i) => txt(c, d, x0 + i * w + w / 2, y0 - 34, 36));
    let mes = '';
    D.perDia.forEach((n, i) => {
        const fila = Math.floor(i / 7), col = i % 7, x = x0 + col * w, y = y0 + fila * h, p = va(t, .4 + i * .015, .4);
        sumes[col] += n; quants[col]++;
        c.globalAlpha = p;
        c.fillStyle = `color-mix(in oklab, ${VERMELL} ${Math.round(4 + 96 * n / max)}%, #fff)`;
        c.fillRect(x + 2, y + 2, w - 4, h - 4);
        const nom = MESOS[Number(D.dies[i].slice(5, 7)) - 1];
        if (nom !== mes && (col === 0 || i === 0)) { mes = nom; txt(c, nom, x0 - 14, y + h / 2, 32, { a: 'right', max: 180 }); }
        c.globalAlpha = 1;
    });
    const rx = x0 + (record % 7) * w, ry = y0 + Math.floor(record / 7) * h, p = salta(t, 2.7);
    if (p > 0) { c.lineWidth = 9; c.strokeStyle = NEGRE; const g = 6 * p; c.strokeRect(rx - g + 2, ry - g + 2, w + 2 * g - 4, h + 2 * g - 4); }
    const mitjanes = sumes.map((s, i) => s / quants[i]);
    c.globalAlpha = va(t, 3);
    txt(c, `Dimecres, ${num(mitjanes[2])} cerques de mitjana.`, W / 2, 1645, 46, { max: 940 });
    txt(c, `Dissabte, ${num(mitjanes[5])}.`, W / 2, 1705, 46);
    c.globalAlpha = 1;
}

function illa(c, x, y, mida, t, llavor) {
    c.save(); c.translate(x, y + Math.sin(t * 1.5 + llavor) * 6); c.scale(mida, mida);
    c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(0, 0, 150, 42, 0, Math.PI, 0); c.fill();
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.moveTo(60, -30); c.quadraticCurveTo(66, -90, 92, -130); c.stroke();
    c.strokeStyle = '#009100'; c.lineWidth = 12;
    for (const a of [-2.9, -2.2, -1, -.3, .4]) {
        const b = a + Math.sin(t * 2 + llavor) * .06;
        c.beginPath(); c.moveTo(92, -130); c.quadraticCurveTo(92 + Math.cos(b) * 45, -130 + Math.sin(b) * 45 - 14, 92 + Math.cos(b) * 78, -130 + Math.sin(b) * 60 + 18); c.stroke();
    }
    c.fillStyle = '#0077aa'; c.fillRect(-170, 0, 340, 14);
    c.restore();
}

function gNaufragues(c, t) {
    marc(c, t, '#8fe9ff', 'Nàufragues:\nno rimen amb res', 'Quants usuaris les han cercat. En el seu dialecte, no tenen cap rima consonant');
    c.fillStyle = '#00a3d9'; c.fillRect(0, 640, W, 1080);
    const llocs = [[300, 800, 1.15], [760, 920, 1.15], [300, 1090, 1], [770, 1200, .9], [310, 1350, .88], [760, 1450, .82], [320, 1590, .82]];
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 5;
    for (let i = 0; i < 26; i++) {
        const x = (i * 263 + t * 24) % (W + 100) - 50, y = 670 + (i * 151) % 1030;
        c.beginPath(); c.arc(x, y, 22, 3.6, 5.8); c.stroke();
    }
    D.naufragues.forEach(([mot, n], i) => {
        const [x, y, mida] = llocs[i], p = salta(t, .5 + i * .25);
        if (p <= 0) return;
        illa(c, x, y, mida * p, t, i);
        txt(c, mot, x - 20, y + 50 * mida, 62 * mida, { color: BLANC, vora: '#00577a', max: 400 });
        txt(c, n, x - 70 * mida, y - 66 * mida, 56 * mida, { font: 'titol', color: NEGRE });
    });
    peix(c, barreja(1300, 960, va(t, 2, 1.5)), 1640 + Math.sin(t * 3) * 10, 150, Math.sin(t * 2) * .1);
}

// El mapa: contorns esquemàtics en longitud i latitud, fets a mà.
const FRONTERA = [[.93, 41.02], [.95, 41.15], [1, 41.3], [1.15, 41.45], [1.2, 41.65], [1.35, 41.85], [1.5, 42.05], [1.6, 42.25], [1.72, 42.5]];
const PIRINEU = [[1.72, 42.5], [1.95, 42.4], [2.25, 42.43], [2.65, 42.34], [3, 42.47], [3.17, 42.43]];
const ZONES = {
    nw: [[...FRONTERA, [1.45, 42.6], [1.35, 42.72], [.7, 42.84], [.65, 42.6], [.5, 42.4], [.45, 42.15], [.32, 41.95], [.35, 41.75], [.2, 41.55], [.35, 41.38], [.22, 41.1], [.28, 40.9], [.17, 40.73], [.28, 40.65], [.52, 40.52], [.6, 40.62], [.87, 40.72], [.75, 40.85]]],
    ca: [[...FRONTERA, ...PIRINEU, [3.32, 42.32], [3.12, 42.22], [3.12, 42.1], [3.22, 41.97], [3.17, 41.85], [3.03, 41.77], [2.8, 41.68], [2.45, 41.53], [2.22, 41.38], [2.1, 41.28], [1.82, 41.23], [1.5, 41.18], [1.25, 41.1], [1.17, 41.06]]],
    va: [[[.52, 40.52], [.4, 40.36], [.2, 40.15], [.02, 39.97], [-.15, 39.75], [-.32, 39.5], [-.3, 39.3], [-.22, 39.1], [-.05, 38.92], [.15, 38.85], [.23, 38.73], [.08, 38.63], [-.1, 38.52], [-.38, 38.42], [-.5, 38.28], [-.52, 38.17], [-.65, 38.1], [-.85, 38.18], [-.95, 38.35], [-.95, 38.6], [-.8, 38.78], [-.75, 38.95], [-.72, 39.25], [-.62, 39.5], [-.5, 39.75], [-.4, 39.95], [-.28, 40.15], [-.25, 40.4], [-.25, 40.62], [0, 40.73], [.17, 40.73], [.28, 40.65]]],
    ba: [
        [[2.35, 39.58], [2.55, 39.75], [2.8, 39.87], [3.21, 39.96], [3.12, 39.82], [3.35, 39.78], [3.47, 39.71], [3.35, 39.55], [3.25, 39.37], [3.06, 39.27], [2.9, 39.36], [2.75, 39.47], [2.63, 39.55], [2.5, 39.47], [2.4, 39.5]],
        [[3.79, 39.98], [3.85, 40.06], [4.1, 40.08], [4.3, 39.95], [4.32, 39.87], [4.22, 39.81], [4, 39.91], [3.83, 39.92]],
        [[1.2, 38.88], [1.3, 39.04], [1.55, 39.12], [1.62, 39.03], [1.48, 38.9], [1.39, 38.83]],
        [[1.39, 38.73], [1.5, 38.71], [1.58, 38.67], [1.43, 38.65]],
    ],
};
const NORD = [...PIRINEU, [3.05, 42.55], [3.04, 42.8], [2.95, 42.88], [2.5, 42.84], [2.15, 42.66], [1.95, 42.6]];
const CODIS = ['ca', 'nw', 'va', 'ba'];
const NOMS = { ca: 'central', nw: 'nord-occidental', va: 'valencià', ba: 'balear' };
const COLOR = { ca: ROSA, nw: TARONJA, va: GROC, ba: CIAN };
const ETIQUETA = { ca: [2.15, 41.85], nw: [.74, 41.95], va: [-.42, 39.2], ba: [2.92, 39.62] };
const aPixels = ([lon, lat]) => [130 + (lon + 1) * .762 * 208, 590 + (42.9 - lat) * 208];
function poligon(c, punts) { c.beginPath(); punts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...aPixels(p))); c.closePath(); }
const totalMapa = CODIS.map((_, i) => D.mapa.reduce((s, dia) => s + dia[i], 0));

function dibuixaMapa(c, alfa) {
    poligon(c, NORD); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill();
    for (const codi of CODIS) for (const z of ZONES[codi]) {
        poligon(c, z); c.globalAlpha = alfa; c.fillStyle = COLOR[codi]; c.fill(); c.globalAlpha = 1;
        c.lineWidth = 4; c.strokeStyle = NIT; c.lineJoin = 'round'; c.stroke();
    }
}

function gDialectes(c, t) {
    marc(c, t, NIT, 'Quin dialecte\ntrieu?', 'Des del 9 de setembre, que és quan es va poder triar', { clar: true });
    c.save(); c.globalAlpha = va(t, .3); dibuixaMapa(c, va(t, .3)); c.restore();
    const suma = totalMapa.reduce((a, b) => a + b);
    CODIS.forEach((codi, i) => {
        const p = salta(t, .9 + i * .35), [x, y] = aPixels(ETIQUETA[codi]), part = totalMapa[i] / suma * 100;
        if (p <= 0) return;
        const s = part.toLocaleString('ca-ES', { maximumFractionDigits: part < 10 ? 1 : 0 }) + '%';
        txt(c, s, x, y, (44 + 7 * Math.sqrt(part)) * p, { font: 'titol', color: NEGRE, vora: BLANC, gruix: 12 });
    });
    c.globalAlpha = va(t, 2.2);
    CODIS.forEach((codi, i) => {
        const x = i % 2 ? 560 : 110, y = 1640 + Math.floor(i / 2) * 64;
        c.fillStyle = COLOR[codi]; c.fillRect(x, y - 18, 36, 36);
        txt(c, `${NOMS[codi]}: ${num(totalMapa[i])}`, x + 54, y + 2, 38, { a: 'left', color: BLANC, max: 400 });
    });
    c.globalAlpha = 1;
}

function gJoc(c, t) {
    const j = D.joc;
    marc(c, t, GROC, 'El joc,\nen xifres', `Des de l’11 de setembre hi han jugat ${j.jugadors} usuaris`);
    comptador(c, 580, 210, num(j.partides * va(t, .5, 1.6)), 'PARTIDES');
    comptador(c, 830, 210, num(j.rimes * va(t, .8, 1.8)), 'RIMES TROBADES');
    comptador(c, 1080, 210, num(j.hores * va(t, 1.1, 1.8)), 'HORES JUGADES');
    c.globalAlpha = va(t, 2);
    txt(c, 'Els més addictes', W / 2, 1360, 48, { font: 'titol' });
    j.addictes.forEach(([nom, n], i) => {
        txt(c, `${i + 1}. ${nom}`, 130, 1430 + i * 62, 46, { a: 'left', max: 500 });
        txt(c, `${num(n)} partides`, 950, 1430 + i * 62, 46, { a: 'right', max: 330 });
    });
    c.globalAlpha = va(t, 2.6);
    paragraf(c, `Rècord: ${j.record[0]}, ${j.record[1]} rimes de «${j.record[2]}» en ${j.record[3]} segons`, W / 2, 1636, 38, 900);
    c.globalAlpha = 1;
}

function gCuriosos(c, t) {
    const q = D.curiosos;
    marc(c, t, ROSA, 'S’acaba la partida\ni volen saber-ne més', 'Quants jugadors van cercar la paraula del dia el mateix dia que hi van jugar');
    caixa(c, 90, 620, 900, 760);
    const max = q.top[0][1];
    q.top.forEach(([mot, n, dia], i) => {
        const y = 690 + i * 118, p = va(t, .6 + i * .18, .9);
        c.fillStyle = VERMELL; c.beginPath(); c.roundRect(130, y + 26, 700 * n / max * p, 24, [0, 8, 8, 0]); c.fill();
        txt(c, mot, 130, y - 6, 48, { a: 'left', max: 480 });
        txt(c, dataLlarga(dia), 830, y - 4, 32, { a: 'right', pes: 400 });
        txt(c, Math.round(n * p), 150 + 700 * n / max * p, y + 40, 44, { a: 'left', font: 'titol' });
    });
    c.globalAlpha = va(t, 2);
    txt(c, `1 de cada ${Math.round(q.partides / q.total)}`, W / 2, 1510, 130, { font: 'titol', color: VERMELL });
    paragraf(c, `partides de la paraula del dia acaba amb una visita al cercador (${num(q.total)} de ${num(q.partides)})`, W / 2, 1600, 42, 880);
    c.globalAlpha = 1;
}

function gIceberg(c, t) {
    const i = D.iceberg, tros = i.cercades / i.total, vist = i.abast / i.parells;
    marc(c, t, '#bdf3ff', 'Només la punta\nde l’iceberg');
    const mar = 760;
    const fons = c.createLinearGradient(0, mar, 0, 1720);
    fons.addColorStop(0, '#0095d1'); fons.addColorStop(1, NIT);
    c.fillStyle = fons; c.fillRect(0, mar, W, H - mar);
    // El cos de sota fa 520.000 píxels; la punta és del tros que li toca: cercades / abast.
    const cos = [[250, mar], [830, mar], [930, 900], [860, 1120], [700, 1330], [560, 1470], [430, 1340], [240, 1150], [160, 900]];
    const area = Math.abs(cos.reduce((s, [x, y], k) => { const [a, b] = cos[(k + 1) % cos.length]; return s + x * b - a * y; }, 0)) / 2;
    const alt = Math.sqrt(area * tros / vist * 2 / 1.1), p = va(t, .5, 1.4);
    c.save(); c.translate(0, Math.sin(t * 1.3) * 7);
    c.beginPath(); cos.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x, mar + (y - mar) * p)); c.closePath();
    const gel = c.createLinearGradient(0, mar, 0, 1470); gel.addColorStop(0, '#d8fbff'); gel.addColorStop(1, '#5cc4ee');
    c.fillStyle = gel; c.fill();
    c.beginPath(); c.moveTo(540 - alt * .55, mar); c.lineTo(540 - alt * .1, mar - alt * va(t, .3)); c.lineTo(540 + alt * .55, mar); c.closePath();
    c.fillStyle = BLANC; c.fill(); c.lineWidth = 5; c.strokeStyle = '#0077aa'; c.stroke();
    c.restore();
    const pct = x => (x * 100).toLocaleString('ca-ES', { maximumFractionDigits: 1 }) + '%';
    c.globalAlpha = va(t, 1);
    txt(c, pct(tros), 300, 600, 110, { font: 'titol', color: VERMELL });
    paragraf(c, 'del diccionari central s’ha cercat', 300, 672, 32, 330);
    c.globalAlpha = va(t, 1.9);
    txt(c, pct(vist), 540, 960, 170, { font: 'titol', color: NIT });
    paragraf(c, 'ha pogut sortir com a rima d’alguna cerca', 540, 1090, 44, 520, { color: NIT });
    c.globalAlpha = 1;
    peix(c, barreja(1250, 890, va(t, 1.5, 2)), 1430 + Math.sin(t * 2.4) * 14, 170, Math.sin(t * 2) * .08);
    txt(c, `${num(i.cercades)} paraules cercades de ${num(i.total)}`, W / 2, 1650, 42, { color: BLANC, max: 940 });
    txt(c, 'Rimador.cat', W / 2, 1806, 66, { font: 'titol', color: ROSA, vora: '#0077aa', gruix: 14 });
    txt(c, 'Wrapped 2026', W / 2, 1868, 32, { color: BLANC });
}

// ------------------------------------------------------------------ Vídeos
const NOTES = [
    ['2026-08-09', '2026-08-17', '12 d’agost: eclipsi de sol'],
    ['2026-09-11', '2026-09-22', '11 de setembre: s’estrena el joc'],
    ['2026-10-14', '2026-10-22', 'S’acosten Halloween i la Castanyada'],
    ['2026-11-17', '2026-11-24', 'Setmana de crim, mort i futbol'],
    ['2026-12-01', '2026-12-31', 'I arriba Nadal'],
];
// La cursa avança a passos de tres dies: a cada pas, primer s'atura perquè es pugui
// llegir i després es mou. Amb un moviment continu les barres se solapaven.
const FILES = 9, PAS = 3, PAS_DURA = .85, PASSOS = Math.floor((D.cursa.dies.length - 1) / PAS);
// El dia de cada pas, comptat perquè l'últim caigui a l'últim dia.
const diaDelPas = k => k * PAS + (D.cursa.dies.length - 1) % PAS;
const CURSA_DURA = 1 + PASSOS * PAS_DURA + 3;
const cursaSeries = (() => {
    const series = D.cursa.series.map(s => ({ ...s, lloc: [] }));
    for (let k = 0; k <= PASSOS; k++) {
        const abans = s => s.lloc[k - 1] ?? FILES;
        // En cas d'empat es queda a sobre qui ja hi era: si no, ballarien sense motiu.
        const ordre = series.filter(s => s.v[diaDelPas(k)] > 0).sort((a, b) => b.v[diaDelPas(k)] - a.v[diaDelPas(k)] || abans(a) - abans(b) || b.t - a.t || a.p.localeCompare(b.p));
        for (const s of series) { const i = ordre.indexOf(s); s.lloc[k] = i < 0 || i > FILES ? FILES : i; }
    }
    return series;
})();
function valorA(llista, d, ample = 1) {
    let suma = 0, pes = 0;
    for (let i = Math.max(0, Math.ceil(d - ample)); i <= Math.min(llista.length - 1, Math.floor(d + ample)); i++) {
        const w = 1 - Math.abs(i - d) / (ample + .001);
        suma += llista[i] * w; pes += w;
    }
    return suma / pes;
}

function vCursa(c, t) {
    marc(c, t, NIT, 'Les paraules\nmés cercades', '', { clar: true });
    const n = D.cursa.dies.length, pas = lim((t - 1) / PAS_DURA, 0, PASSOS), k = Math.floor(pas), k2 = Math.min(k + 1, PASSOS);
    const f = lim((pas - k - .6) / .4), mou = f * f * (3 - 2 * f), d = barreja(diaDelPas(k), diaDelPas(k2), mou);
    const x0 = 360, ample = 560, y0 = 640, alt = 98, iso = D.cursa.dies[Math.round(d)];
    const valor = s => barreja(s.v[diaDelPas(k)], s.v[diaDelPas(k2)], mou);
    const max = Math.max(...cursaSeries.map(valor));
    txt(c, dataLlarga(iso), W / 2, 490, 76, { font: 'titol', color: BLANC });
    const nota = NOTES.find(([a, b]) => iso >= a && iso <= b);
    if (nota) txt(c, nota[2], W / 2, 566, 40, { color: GROC, max: 960 });
    // De baix a dalt, perquè qui guanya passi per davant.
    for (const s of [...cursaSeries].sort((a, b) => b.lloc[k2] - a.lloc[k2])) {
        const lloc = barreja(s.lloc[k], s.lloc[k2], mou);
        if (lloc >= FILES) continue;
        const v = valor(s), y = y0 + lloc * alt, w = Math.max(ample * v / max, 6);
        c.globalAlpha = lim(FILES - lloc) * va(t, 0, 1);
        c.fillStyle = s.joc ? CIAN : GROC;
        c.beginPath(); c.roundRect(x0, y, w, 62, [0, 10, 10, 0]); c.fill();
        txt(c, s.p, x0 - 20, y + 33, 46, { a: 'right', color: BLANC, max: 310, vora: NIT, gruix: 10 });
        txt(c, Math.round(v), x0 + w + 16, y + 34, 48, { a: 'left', font: 'titol', color: BLANC });
        c.globalAlpha = 1;
    }
    // El temps que ha passat
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(90, 1560, 900, 8);
    c.fillStyle = BLANC; c.fillRect(90, 1560, 900 * d / (n - 1), 8);
    cercle(c, 90 + 900 * d / (n - 1), 1564, 16, BLANC);
    D.cursa.dies.forEach((dia, i) => { if (dia.endsWith('-15')) txt(c, MESOS[Number(dia.slice(5, 7)) - 1], 90 + 900 * i / (n - 1), 1608, 30, { color: BLANC }); });
    [[CIAN, 'paraules que han sortit al joc', 110], [GROC, 'la resta', 740]].forEach(([color, s, x]) => { c.fillStyle = color; c.fillRect(x, 1650, 32, 32); txt(c, s, x + 48, 1668, 34, { a: 'left', color: BLANC }); });
    txt(c, 'El número diu quants usuaris l’han cercada en 7 dies.', W / 2, 1728, 30, { color: BLANC, pes: 400 });
}

const onades = D.onades.map(([p, v]) => { const m = Math.max(...v); return { p, m, pic: v.indexOf(m), v: v.map((_, i) => valorA(v, i, 3) / m) }; });
function vOnades(c, t) {
    marc(c, t, ROSA, 'Les onades\nde l’any', 'Usuaris en 7 dies. Cada onada té la seva escala: el número és el màxim');
    const x0 = 60, w = 960, y0 = 740, pas = 105, alt = 150, n = onades[0].v.length, fins = lim((t - .6) / 12) * (n - 1);
    onades.forEach((o, k) => {
        const base = y0 + k * pas, punts = [];
        for (let i = 0; i <= Math.floor(fins); i++) punts.push([x0 + w * i / (n - 1), base - alt * o.v[i] - Math.sin(i * .5 + t * 3 + k) * 2.5]);
        if (punts.length < 3) return;
        const [fi] = punts.at(-1);
        c.beginPath(); ona(c, punts); c.lineTo(fi, base + 40); c.lineTo(x0, base + 40); c.closePath();
        const g = c.createLinearGradient(0, base - alt, 0, base + 40); g.addColorStop(0, CIAN); g.addColorStop(1, '#0077aa');
        c.fillStyle = g; c.fill();
        c.beginPath(); ona(c, punts); c.lineWidth = 6; c.strokeStyle = NIT; c.stroke();
    });
    // Les etiquetes, totes a sobre: si no, les tapa l'onada del davant.
    onades.forEach((o, k) => {
        const base = y0 + k * pas, x = x0 + w * o.pic / (n - 1), p = salta(fins, o.pic, 6);
        if (p <= 0) return;
        c.globalAlpha = lim(p);
        const inici = o.pic < 8;
        txt(c, `${o.p} ${o.m}`, inici ? x + 150 : x - 62, base - 40, 52, { a: inici ? 'left' : 'right', vora: BLANC, gruix: 12, max: 420 });
        c.globalAlpha = 1;
    });
    c.fillStyle = NIT; c.fillRect(x0, 1660, w, 4);
    D.cursa.dies.forEach((dia, i) => { if (dia.endsWith('-15')) txt(c, MESOS[Number(dia.slice(5, 7)) - 1], x0 + w * i / (n - 1), 1696, 32); });
}

const GALAXIES = { a: [270, 690, 'gat'], i: [800, 670, 'camí'], 'ɛ': [235, 1120, 'cel'], 'ɔ': [670, 1070, 'cor'], u: [905, 1390, 'lluna'], e: [500, 1430, 'carrer'], o: [180, 1490, 'cançó'] };
const estels = (() => {
    const r = atzar(2026), grups = {};
    for (const [rima, mots, dia] of D.estels) (grups[rima[0]] ??= []).push([mots, dia]);
    return Object.entries(grups).flatMap(([vocal, llista]) => {
        const [cx, cy] = GALAXIES[vocal];
        // Les rimes amb més paraules, al mig; la resta, en espiral cap enfora.
        return llista.sort((a, b) => b[0] - a[0]).map(([mots, dia], i) => {
            const rad = 5 * Math.sqrt(i + 1), a = i * 2.39996 + r() * .5;
            return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, m: 1.8 + Math.log10(mots) * 1.5, dia: dia < 0 ? Infinity : dia + r() };
        });
    });
})();
function vCel(c, t) {
    marc(c, t, NIT, 'Cada rima cercada\nencén un estel', '', { clar: true });
    const d = lim((t - 1) / 17) * D.dies.length;
    let encesos = 0;
    c.fillStyle = 'rgba(160,170,255,.30)';
    for (const e of estels) if (e.dia > d) c.fillRect(e.x - 1.5, e.y - 1.5, 3, 3);
    for (const e of estels) {
        if (e.dia > d) continue;
        encesos++;
        const nou = 1 - lim((d - e.dia) / 5);
        if (nou > 0) cercle(c, e.x, e.y, e.m * (1 + nou * 5), `rgba(0,255,255,${nou * .5})`);
        cercle(c, e.x, e.y, e.m, nou > .3 ? BLANC : GROC);
    }
    for (const [vocal, [x, y, mot]] of Object.entries(GALAXIES)) txt(c, `/${vocal}/ ${mot}`, x, y + 5 * Math.sqrt(D.estels.filter(e => e[0][0] === vocal).length) + 26, 34, { font: 'afi', color: BLANC });
    txt(c, dataLlarga(D.dies[Math.min(Math.floor(d), D.dies.length - 1)]), W / 2, 452, 50, { color: BLANC });
    txt(c, `${num(encesos)} de ${num(D.estels.length)} rimes`, W / 2, 1666, 66, { font: 'titol', color: GROC });
    txt(c, 'Rimes consonants del central. Cada galàxia és una vocal tònica.', W / 2, 1730, 30, { color: BLANC, pes: 400, max: 960 });
}

const CEL = [[0, '#05062d', '#1a1c5e'], [6, '#1b2a6b', '#ff9a5c'], [8, '#58b8ff', '#ffe3a6'], [13, '#2fa3ff', '#bdeaff'], [18, '#4a6fd8', '#ffb08a'], [20.5, '#1c1f5c', '#d8568b'], [22, '#070838', '#20236b'], [24, '#05062d', '#1a1c5e']];
const hexa = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const mescla = (a, b, x) => { const [p, q] = [hexa(a), hexa(b)]; return `rgb(${p.map((v, i) => Math.round(barreja(v, q[i], x))).join()})`; };
function vDia(c, t) {
    const h = lim((t - 1) / 20) * 24, k = Math.max(0, CEL.findLastIndex(([hora]) => hora <= h)), a = CEL[k], b = CEL[Math.min(k + 1, CEL.length - 1)];
    const x = b[0] > a[0] ? (h - a[0]) / (b[0] - a[0]) : 0;
    marc(c, t, NIT, 'Un dia\nal Rimador', '', { clar: true });
    const g = c.createLinearGradient(0, 410, 0, 1740); g.addColorStop(0, mescla(a[1], b[1], x)); g.addColorStop(1, mescla(a[2], b[2], x));
    c.fillStyle = g; c.fillRect(0, 410, W, 1330);
    const fosca = lim(Math.abs(h - 13) / 2 - 3.2);
    const r = atzar(5);
    for (let i = 0; i < 90; i++) cercle(c, r() * W, 420 + r() * 620, 1 + r() * 3, `rgba(255,255,255,${fosca * (.5 + .5 * Math.sin(t * 3 + i))})`);
    const arc = (hora, color, mida) => { const f = (hora - 6) / 14; if (f > -.1 && f < 1.1) cercle(c, W * f, 1010 - Math.sin(f * Math.PI) * 390, mida, color); };
    arc(h, '#fff27a', 80); arc((h + 10) % 24, '#e9ecff', 58);
    const hores = Math.min(Math.floor(h), 23), i = Math.min(Math.floor(h * 2), 47);
    txt(c, `${String(hores).padStart(2, '0')}:${h >= 24 || i % 2 ? (h >= 24 ? '59' : '30') : '00'}`, W / 2, 820, 220, { font: 'led', color: '#00ff00', vora: NEGRE, gruix: 44 });
    const y0 = 1560, alt = 420, max = 7, x0 = 70, w = 940;
    c.fillStyle = 'rgba(5,6,45,.72)'; c.fillRect(0, y0 - alt - 40, W, alt + 220);
    for (const p of [0, 2, 4, 6]) { const y = y0 - alt * p / max; c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); if (p) txt(c, `${p}%`, x0 + w * 4 / 24, y, 26, { color: 'rgba(255,255,255,.8)', vora: '#20223f', gruix: 14 }); }
    for (const [dades, color] of [[D.horesPartides, ROSA], [D.horesCerques, CIAN]]) {
        const fi = lim(h * 2 - .5, 0, 47);
        c.beginPath();
        for (let j = 0; j <= Math.floor(fi); j++) c[j ? 'lineTo' : 'moveTo'](x0 + w * j / 47, y0 - alt * dades[j] / max);
        const j = Math.floor(fi), v = barreja(dades[j], dades[Math.min(j + 1, 47)], fi - j), px = x0 + w * fi / 47, py = y0 - alt * v / max;
        c.lineTo(px, py); c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = color; c.stroke();
        cercle(c, px, py, 16, color);
    }
    for (const hh of [0, 6, 12, 18, 24]) txt(c, `${hh} h`, x0 + w * hh / 24, y0 + 36, 32, { color: BLANC });
    [[CIAN, 'cerques', 300], [ROSA, 'partides', 640]].forEach(([color, s, px]) => { cercle(c, px, y0 + 100, 15, color); txt(c, s, px + 32, y0 + 102, 40, { a: 'left', color: BLANC }); });
    txt(c, 'Part del total que es fa a cada mitja hora', W / 2, y0 + 155, 28, { color: BLANC, pes: 400 });
}

const DIA_MAPA = D.dies.indexOf('2026-09-09'), MAPA_DURA = 26;
// On surt cada pols: un punt a l'atzar de dins de la zona, no pas d'on ve la cerca.
const polsos = (() => {
    const r = atzar(11), dins = (x, y, pol) => {
        let si = false;
        for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
            const [a, b] = pol[i], [e, f] = pol[j];
            if ((b > y) !== (f > y) && x < (e - a) * (y - b) / (f - b) + a) si = !si;
        }
        return si;
    };
    const punt = codi => {
        const z = codi === 'ba' ? ZONES.ba[[0, 0, 0, 0, 1, 2, 2, 3][Math.floor(r() * 8)]] : ZONES[codi][0];
        const xs = z.map(p => p[0]), ys = z.map(p => p[1]);
        for (;;) {
            const x = barreja(Math.min(...xs), Math.max(...xs), r()), y = barreja(Math.min(...ys), Math.max(...ys), r());
            if (dins(x, y, z)) return aPixels([x, y]);
        }
    };
    const tots = [];
    for (let d = DIA_MAPA; d < D.dies.length; d++) CODIS.forEach((codi, i) => { for (let k = 0; k < D.mapa[d][i]; k++) tots.push([d - DIA_MAPA + r(), ...punt(codi), codi]); });
    return tots.sort((a, b) => a[0] - b[0]);
})();
function vMapa(c, t) {
    marc(c, t, NIT, 'El mapa\nque batega', '', { clar: true });
    const n = D.dies.length - DIA_MAPA, d = lim((t - 1) / (MAPA_DURA - 4)) * n;
    dibuixaMapa(c, .3);
    const compte = { ca: 0, nw: 0, va: 0, ba: 0 }, dura = 3;
    for (const [quan, x, y, codi] of polsos) {
        if (quan > d) break;
        compte[codi]++;
        const vell = (d - quan) / dura;
        if (vell > 1) continue;
        const rar = codi === 'ca' ? 1 : 1.8;
        cercle(c, x, y, 5 * rar, COLOR[codi]);
        c.beginPath(); c.arc(x, y, (5 + 34 * vell) * rar, 0, PI2); c.globalAlpha = (1 - vell) * .6; c.lineWidth = 3; c.strokeStyle = COLOR[codi]; c.stroke(); c.globalAlpha = 1;
    }
    txt(c, dataLlarga(D.dies[Math.min(DIA_MAPA + Math.floor(d), D.dies.length - 1)]), W / 2, 480, 70, { font: 'titol', color: BLANC });
    CODIS.forEach((codi, i) => {
        const x = i % 2 ? 560 : 110, y = 1610 + Math.floor(i / 2) * 58;
        c.fillStyle = COLOR[codi]; c.fillRect(x, y - 18, 36, 36);
        txt(c, `${NOMS[codi]}: ${num(compte[codi])}`, x + 54, y + 2, 38, { a: 'left', color: BLANC, max: 400 });
    });
    txt(c, 'Cada pols és una cerca en aquell dialecte. El lloc exacte és a l’atzar.', W / 2, 1735, 28, { color: BLANC, pes: 400, max: 980 });
}

// ---------------------------------------------------------- Wrapped personal
let J = D.personal;   // el canvia ensenyaPersonal() quan arriba el resum de debò
function segell(c) {
    if (!J.exemple) return;
    c.save(); c.translate(905, 60); c.rotate(.05);
    c.fillStyle = NEGRE; c.fillRect(-150, -32, 300, 64);
    txt(c, 'Exemple inventat', 0, 2, 32, { color: GROC }); c.restore();
}
const buit = (c, s, color) => paragraf(c, s, W / 2, 950, 64, 820, { color });
const plural = (n, un, mes) => `${num(n)} ${n === 1 ? un : mes}`;

function pParaula(c, t) {
    const [[mot, n], ...resta] = J.top;
    marc(c, t, CIAN, 'La teva paraula', `Has fet ${plural(J.cerques, 'cerca', 'cerques')} en ${plural(J.dies, 'dia', 'dies')}: més que el ${J.mesQue}% dels usuaris`);
    segell(c);
    const p = salta(t, .7, .9);
    c.save(); c.translate(W / 2, 900); c.rotate(-.06 + Math.sin(t * 2) * .015); c.scale(p, p);
    txt(c, mot, 0, 0, 260, { color: ROSA, vora: NEGRE, gruix: 34, max: 900 }); c.restore();
    c.globalAlpha = va(t, 1.4);
    txt(c, `La vas cercar ${plural(n, 'dia', 'dies diferents')}`, W / 2, 1110, 54, { max: 940 });
    caixa(c, 140, 1230, 800, 110 * resta.length + 40);
    resta.forEach(([m, k], i) => { txt(c, m, 190, 1305 + i * 110, 60, { a: 'left', max: 480 }); txt(c, plural(k, 'dia', 'dies'), 890, 1305 + i * 110, 48, { a: 'right' }); });
    c.globalAlpha = 1;
}
function pRima(c, t) {
    const [rima, n, mots] = J.rima;
    marc(c, t, ROSA, 'La teva rima', n ? `N’has cercat ${plural(n, 'paraula diferent', 'paraules diferents')}` : '');
    segell(c);
    if (!n) return buit(c, 'Encara no has cercat cap rima consonant.');
    const p = salta(t, .5, .9);
    cercle(c, W / 2, 1090, 250 * p, GROC); c.lineWidth = 10; c.strokeStyle = VERMELL; c.stroke();
    if (p > .2) txt(c, `/${rima}/`, W / 2, 1090, 190 * p, { font: 'afi', pes: 700, max: 420 });
    mots.forEach((m, i) => {
        const a = i / mots.length * PI2 - Math.PI / 2 + t * .06, q = va(t, 1 + i * .15);
        c.globalAlpha = q;
        txt(c, m, W / 2 + Math.cos(a) * 340 * q, 1090 + Math.sin(a) * 440 * q, 64, { vora: BLANC, gruix: 14, max: 380 });
        c.globalAlpha = 1;
    });
}
function pHora(c, t) {
    const max = Math.max(...J.hores), hora = J.hores.indexOf(max), total = J.hores.reduce((a, b) => a + b);
    marc(c, t, NIT, 'La teva hora', '', { clar: true });
    segell(c);
    if (!total) return buit(c, 'Només has cercat abans de l’11 de setembre, i aleshores no se’n desava l’hora.', BLANC);
    txt(c, `${hora}–${hora + 1} h`, W / 2, 690, 260 * salta(t, .5, .8), { font: 'titol', color: CIAN, max: 940 });
    c.globalAlpha = va(t, 1.2);
    txt(c, `${num(max / total * 100)}% de les teves cerques`, W / 2, 880, 54, { color: BLANC, max: 940 });
    c.globalAlpha = 1;
    J.hores.forEach((n, h) => {
        const alt = 480 * n / max * va(t, .8 + h * .04, .8), x = 72 + h * 39;
        c.fillStyle = h === hora ? CIAN : '#6a6fb5';
        c.beginPath(); c.roundRect(x, 1540 - alt, 32, alt, [8, 8, 0, 0]); c.fill();
    });
    c.fillStyle = BLANC; c.fillRect(60, 1540, 960, 4);
    for (const h of [0, 6, 12, 18, 23]) txt(c, `${h} h`, 88 + h * 39, 1580, 36, { color: BLANC });
}
function pSoles(c, t) {
    const n = J.soles;
    marc(c, t, GROC, 'Només les has\ncercades tu', n ? 'Paraules que no ha buscat ningú més' : '');
    segell(c);
    if (!n) return buit(c, 'Totes les paraules que has cercat les ha buscat algú més.');
    txt(c, num(n * va(t, .5, 1)), W / 2, 740, 330, { font: 'titol', color: VERMELL });
    // Quantes, i prou: la pantalla la pot estar mirant algú altre.
    for (let i = 0; i < Math.min(n, 5); i++) {
        const q = salta(t, 1 + i * .2); if (q <= 0) continue;
        c.save(); c.translate(W / 2 + (i % 2 ? 40 : -40), 1000 + i * 112); c.rotate((i % 2 ? 1 : -1) * .025); c.scale(q, q);
        const w = 330 + (i * 97) % 210;
        caixa(c, -w / 2, -42, w, 84, i % 2 ? CIAN : ROSA, BLANC, '#777');
        txt(c, '?'.repeat(Math.round(w / 48)), 0, 2, 58); c.restore();
    }
    c.globalAlpha = va(t, 2.2);
    paragraf(c, 'Quines són? Queda entre tu i el Rimador.', W / 2, 1610, 48, 880);
    c.globalAlpha = 1;
}
function pJoc(c, t) {
    marc(c, t, CIAN, 'La teva millor\npartida', J.joc ? `N’has jugat ${num(J.joc.partides)}` : '');
    segell(c);
    if (!J.joc) return buit(c, 'Encara no has jugat mai. T’esperem a rimador.cat/joc');
    comptador(c, 610, 330, num(J.joc.punts * va(t, .5, 1.2)), `RIMES EN ${J.joc.segons} SEGONS`);
    txt(c, `amb «${J.joc.paraula}»`, W / 2, 1030, 64, { max: 900 });
    txt(c, `${num(J.joc.supera * va(t, 1.2, 1.4))}%`, W / 2, 1270, 260, { font: 'titol', color: VERMELL });
    paragraf(c, 'de les partides de la mateixa modalitat queden per sota', W / 2, 1450, 48, 820);
    c.fillStyle = BLANC; c.fillRect(120, 1590, 840, 44);
    c.fillStyle = VERMELL; c.fillRect(120, 1590, 840 * J.joc.supera / 100 * va(t, 1.2, 1.4), 44);
}
function pPerfil(c, t) {
    const [nom, frase] = J.perfil;
    marc(c, t, VERMELL, 'Com rimes tu?', '', { clar: true, bandes: false });
    segell(c);
    const p = va(t, .5, 1.1);
    c.save(); c.translate(W / 2, 1050); c.scale(Math.cos((1 - p) * Math.PI * 1.5) || .01, 1); c.rotate(Math.sin(t * 1.6) * .012);
    caixa(c, -410, -620, 820, 1230, CREMA, GROC, '#8f9400');
    c.fillStyle = CIAN; c.fillRect(-370, -580, 740, 500);
    c.save(); c.beginPath(); c.rect(-370, -580, 740, 500); c.clip(); c.translate(-W / 2, 0); bombolles(c, t, -580, 500, 'rgba(255,255,255,.8)'); c.restore();
    peix(c, 0, -330, 400, Math.sin(t * 2.5) * .06);
    txt(c, nom, 0, 0, 110, { font: 'titol', color: VERMELL, max: 740 });
    paragraf(c, frase, 0, 100, 44, 700);
    [['Cerques', num(J.cerques)], ['Paraules', num(J.paraules)], ['La teva paraula', J.top[0][0]], ['Només teves', num(J.soles)]].forEach(([k, v], i) => {
        const y = 270 + i * 84; c.fillStyle = i % 2 ? CREMA : '#ffe58a'; c.fillRect(-370, y - 40, 740, 80);
        txt(c, k, -340, y + 2, 44, { a: 'left', pes: 400 }); txt(c, v, 340, y + 2, 48, { a: 'right', max: 380 });
    });
    c.restore();
}

// ------------------------------------------------------------------ Pàgina
const ESCENES = {
    V1: [vCursa, CURSA_DURA, 'Cursa de paraules'], V2: [vOnades, 15, 'Onades (també de pòster)'], V3: [vCel, 21, 'Cel de rimes'],
    V4: [vDia, 23, 'Un dia al Rimador'], V5: [vMapa, MAPA_DURA, 'Mapa que batega'],
    G1: [gXifres, 6, 'Les xifres'], G2: [gParaula, 6, 'Paraula de l’any'], G3: [gMoments, 6, 'L’any en vuit paraules'], G4: [gRima, 6, 'Rima de l’any'],
    G5: [gRellotge, 6, 'Rellotge de 24 hores'], G6: [gCalendari, 6, 'Calendari de calor'], G7: [gNaufragues, 6, 'Nàufragues'], G8: [gDialectes, 6, 'Mapa de dialectes'],
    G9: [gJoc, 6, 'El joc'], G10: [gCuriosos, 6, 'Els curiosos'], G11: [gIceberg, 6, 'Iceberg'],
    P1: [pParaula, 5, 'La teva paraula'], P2: [pRima, 5, 'La teva rima'], P3: [pHora, 5, 'La teva hora'], P4: [pSoles, 5, 'Només les has cercades tu'],
    P5: [pJoc, 5, 'La teva millor partida'], P6: [pPerfil, 5, 'Com rimes tu'],
};

function llenç(escala) { const v = document.createElement('canvas'); v.width = W * escala; v.height = H * escala; const c = v.getContext('2d'); c.scale(escala, escala); return [v, c]; }

/** L'últim fotograma, en PNG. */
function imatge(codi) {
    const [pinta, dura] = ESCENES[codi], [v, c] = llenç(1);
    pinta(c, dura);
    return new Promise(fet => v.toBlob(fet, 'image/png'));
}

/** Tota l'escena, gravada en temps real. MP4 si el navegador en sap; si no, WebM. */
function video(codi, avis = () => {}) {
    const [pinta, dura] = ESCENES[codi], [v, c] = llenç(1), mena = ['video/mp4;codecs=avc1.640028', 'video/webm;codecs=vp9'].find(m => MediaRecorder.isTypeSupported(m));
    pinta(c, 0);
    const gravadora = new MediaRecorder(v.captureStream(30), { mimeType: mena, videoBitsPerSecond: 9e6 }), trossos = [];
    gravadora.ondataavailable = e => trossos.push(e.data);
    return new Promise((fet, malament) => {
        gravadora.onerror = e => malament(e.error);
        gravadora.onstop = () => fet(new Blob(trossos, { type: mena.split(';')[0] }));
        gravadora.start();
        const inici = performance.now();
        (function pas() {
            const t = (performance.now() - inici) / 1000;
            pinta(c, Math.min(t, dura)); avis(lim(t / dura));
            if (t < dura + 1) requestAnimationFrame(pas); else gravadora.stop();
        })();
    });
}
function baixa(blob, nom) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }

const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
function munta(codi) {
    const [pinta, dura, nom] = ESCENES[codi], figura = document.createElement('figure'), [v, c] = llenç(.6);
    v.setAttribute('role', 'img'); v.setAttribute('aria-label', nom);
    let inici = 0, peu = 0;
    const quadre = ara => { const t = Math.min((ara - inici) / 1000, dura); pinta(c, t); peu = t < dura ? requestAnimationFrame(quadre) : 0; };
    const comença = () => { cancelAnimationFrame(peu); if (quiet) return pinta(c, dura); inici = performance.now(); peu = requestAnimationFrame(quadre); };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) comença(); else cancelAnimationFrame(peu); }, { threshold: .35 }).observe(v);
    pinta(c, dura);
    const text = document.createElement('figcaption'), botons = document.createElement('div');
    text.innerHTML = PUBLIC ? `<b>${nom}</b>` : `<b>${codi}</b> · ${nom}`; botons.className = 'botons';
    const boto = (s, fes) => { const b = document.createElement('button'); b.textContent = s; b.onclick = () => fes(b); botons.append(b); };
    boto('Repeteix', () => { cancelAnimationFrame(peu); inici = performance.now(); peu = requestAnimationFrame(quadre); });
    boto('Imatge', async () => baixa(await imatge(codi), `rimador-wrapped-${codi}.png`));
    boto('Vídeo', async b => {
        b.disabled = true;
        try { const f = await video(codi, x => { b.textContent = `Gravant ${Math.round(x * 100)}%`; }); baixa(f, `rimador-wrapped-${codi}.${f.type.slice(6)}`); } catch (e) { alert(`No s’ha pogut gravar: ${e.message}`); }
        b.disabled = false; b.textContent = 'Vídeo';
    });
    text.append(botons); figura.append(v, text);
    document.getElementById(codi[0]).append(figura);
}

const aPunt = Promise.all([PEIX.decode(), ...['400 20px Anton', '400 20px Comic', '700 20px Comic', '400 20px Fonetica'].map(f => document.fonts.load(f, 'aɛɔəà'))]);

// Quines peces surten a la pàgina pública, i en quin ordre. El prototip les ensenya totes.
const PUBLIC = document.body.dataset.mena === 'public';
const PECES = PUBLIC
    ? ['V1', 'V2', 'V3', 'V4', 'V5', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11']
    : Object.keys(ESCENES).filter(codi => codi[0] !== 'P');
const PERSONALS = Object.keys(ESCENES).filter(codi => codi[0] === 'P');

function pintaPersonal(resum) {
    J = resum;
    document.getElementById('P').replaceChildren();
    PERSONALS.forEach(munta);
}

/**
 * Demana el resum d'aquest navegador a l'Apps Script de les cerques i en pinta les
 * targetes. L'identificador és el que ja fan servir el cercador i el joc (vegeu
 * getUsuariID a js/script.js); si no n'hi ha, no se'n crea cap.
 */
async function ensenyaPersonal(boto) {
    const avis = document.getElementById('avisPersonal');
    let usuari = null;
    try { usuari = localStorage.getItem('rimador_usuari_id'); } catch (e) { /* sense localStorage, com si no hi fos */ }
    if (!usuari) { avis.textContent = 'Aquest navegador no té cap cerca feta. Si has fet servir el Rimador des d’un altre aparell, obre-hi aquesta pàgina.'; return; }
    boto.disabled = true;
    avis.textContent = 'Buscant les teves cerques…';
    try {
        const r = await fetch('%URL%', { method: 'POST', body: new URLSearchParams({ tipus: 'wrapped', usuari }) });
        const resum = JSON.parse(await r.text());
        if (resum) {
            pintaPersonal(resum);
            avis.textContent = 'Aquest és el teu any.';
            document.getElementById('P').scrollIntoView({ behavior: quiet ? 'auto' : 'smooth' });
        } else {
            avis.textContent = `No trobem prou cerques d’aquest navegador: en calen %MINIM%, fetes fins al ${dataLlarga(D.dies.at(-1))}.`;
        }
    } catch (e) {
        avis.textContent = 'Ara mateix no podem llegir les teves cerques. Torna-ho a provar d’aquí a una estona.';
    }
    boto.disabled = false;
}

aPunt.then(() => {
    PECES.forEach(munta);
    if (J) {
        PERSONALS.forEach(munta);
        document.getElementById('avisPersonal').textContent = J.exemple
            ? 'Aquestes sis targetes són d’una persona inventada.' : 'Fet amb les cerques de debò d’un identificador. No publiqueu aquest fitxer.';
    }
    document.getElementById('meu').onclick = e => ensenyaPersonal(e.currentTarget);
    const passi = si => { document.body.classList.toggle('passi', si); scrollTo(0, 0); };
    document.getElementById('entra').onclick = () => passi(true);
    document.getElementById('surt').onclick = () => passi(false);
    addEventListener('keydown', e => { if (e.key === 'Escape') passi(false); });
});
