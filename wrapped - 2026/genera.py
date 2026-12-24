"""Fa les pàgines del Rimador Wrapped 2026, amb totes les dades a dins.

    python3 "wrapped - 2026/genera.py"
        prototip.html i ../wrapped_2026.html (la pàgina pública)
    python3 "wrapped - 2026/genera.py" --resums
        i a més resums.csv, el que s'importa a la pestanya "Wrapped" del full
    python3 "wrapped - 2026/genera.py" --usuari usr_xxxxxxxx_xxxxx
        només personal.html, amb les cerques de debò d'aquell identificador

Llegeix els dos CSV d'aquesta carpeta (fora del git: duen el que ha cercat cada
usuari) i els ajunta amb plantilla.html i escenes.js. Les dues pàgines de sobre
només duen recomptes: cap identificador ni cap cerca d'una persona concreta. El
wrapped personal del prototip es fa amb unes cerques INVENTADES. El resums.csv i
el personal.html són privats, i per això són al .gitignore.

QUAN TINGUEU LES DADES TANCADES: canvieu els dos CSV, FINAL i TOTALS.
"""
import argparse, base64, collections, csv, json, math, os, re, sys
from datetime import date, datetime, timedelta

AQUI = os.path.dirname(os.path.abspath(__file__))
ARREL = os.path.dirname(AQUI)
sys.path.insert(0, os.path.join(ARREL, 'llistes'))
import fonts as diccionari  # noqa: E402

INICI, FINAL = date(2026, 8, 3), date(2026, 12, 23)
# Cerques, paraules i usuaris que publicava dades.html amb dades fins a FINAL. Si no
# quadren, aquí s'està comptant d'una altra manera.
TOTALS = (27186, 9085, 3306)
# Amb menys cerques no hi ha prou cosa per ensenyar.
MINIM_CERQUES = 10
# Els identificadors del format antic ("usuari_12345") només tenen cinc xifres i
# s'endevinarien provant: es queden sense resum. L'Apps Script també els rebutja.
IDENTIFICADOR = re.compile(r'usr_[a-z0-9]{8}_[a-z0-9]{4,5}')
DIES = [INICI + timedelta(i) for i in range((FINAL - INICI).days + 1)]
DIALECTES = ['ca', 'nw', 'va', 'ba']
CLAU = ['Usuari', 'Paraula', 'Tipus de rima', 'Num. síl·', 'Comença per',
        'Incloure NP', 'Incloure pl.', 'Dialecte']


def hora(text):
    return datetime.strptime(text, '%d/%m/%Y %H:%M:%S')


def preparar_cerques(files):
    """Els mateixos filtres que stats/stats.py: fora marcadors i consultes
    repetides el mateix dia. L'hora només es dona per bona si la fila duu "Hora
    arribada": les d'abans de l'11 de setembre no tenen l'hora del navegador."""
    vistes, bones = set(), []
    for fila in files:
        if re.fullmatch(r'\{[^{}]*\}', fila['Paraula']):
            continue
        quan = hora(fila['Data'])
        clau = (quan.date(), *(fila[c] for c in CLAU))
        if clau in vistes or not INICI <= quan.date() <= FINAL:
            continue
        vistes.add(clau)
        # Una cerca no pot arribar abans de fer-se: si passa, el rellotge del
        # navegador va malament i mana el de Google.
        arribada = fila['Hora arribada'] and hora(fila['Hora arribada'])
        bones.append({
            'quan': quan, 'dia': quan.date(), 'usuari': fila['Usuari'],
            'paraula': fila['Paraula'], 'rima': '' if fila['Rima'] == '***' else fila['Rima'],
            'consonant': fila['Tipus de rima'] == 'r.consonant', 'dialecte': fila['Dialecte'],
            'hora': None if not arribada else arribada if (quan - arribada).total_seconds() > 300 else quan,
        })
    return bones


def preparar_partides(files):
    """Els mateixos filtres que joc/eines/compilar_classificacio.py."""
    bones = []
    for f in files:
        punts, segons, dia = int(f['Punts']), int(f['Segons']), date.fromisoformat(f['DataPartida'])
        if punts <= segons * 1.5 and f['Sobrenom'].strip() and dia <= FINAL:
            bones.append({'quan': hora(f['Data']), 'dia': dia, 'usuari': f['Usuari'], 'punts': punts,
                          'segons': segons, 'sobrenom': f['Sobrenom'].strip(), 'mode': f['Mode'],
                          'dificultat': f['Dificultat'], 'paraula': f['Paraula'].lower()})
    return bones


def usuaris_per(files, clau):
    grups = collections.defaultdict(set)
    for f in files:
        grups[f[clau]].add(f['usuari'])
    return grups


def top(grups, n):
    return [[k, len(v)] for k, v in sorted(grups.items(), key=lambda g: (-len(g[1]), g[0]))[:n]]


def per_mitja_hora(moments):
    recompte = collections.Counter(m.hour * 2 + m.minute // 30 for m in moments)
    total = sum(recompte.values()) or 1
    return [round(recompte[i] / total * 100, 2) for i in range(48)]


def dades_globals(cerques, partides, naufragues):
    trobades = [c for c in cerques if c['rima']]
    usuaris_paraula = usuaris_per(trobades, 'paraula')
    per_dia = collections.Counter(c['dia'] for c in cerques)
    usuaris_dia = usuaris_per(cerques, 'dia')

    # Paraules del dia del joc: la pantalla de final enllaça al cercador amb la
    # paraula ja cercada, o sigui que surten als tops per això.
    del_dia = {(p['dia'], p['paraula']) for p in partides if p['mode'] == 'diaria'}
    dies_joc = collections.defaultdict(set)
    for dia, paraula in del_dia:
        dies_joc[paraula].add(dia)

    # Cursa: usuaris diferents de cada paraula en els 7 dies que acaben cada dia.
    ui = [d for d in DIES[6:]]
    finestra = collections.defaultdict(lambda: collections.defaultdict(set))
    for c in trobades:
        i = (c['dia'] - INICI).days
        for j in range(max(i, 6), min(i + 7, len(DIES))):
            finestra[j - 6][c['paraula']].add(c['usuari'])
    recompte = [{p: len(u) for p, u in finestra[j].items()} for j in range(len(ui))]
    total = {p: len(u) for p, u in usuaris_paraula.items()}
    surten = set()
    for r in recompte:
        surten.update(sorted(r, key=lambda p: (-r[p], -total[p], p))[:9])
    cursa = {
        'dies': [d.isoformat() for d in ui],
        'series': [{'p': p, 't': total[p], 'joc': p in dies_joc, 'v': [r.get(p, 0) for r in recompte]}
                   for p in sorted(surten)],
    }
    def serie(p):
        return [r.get(p, 0) for r in recompte]

    # Rimes consonants, comptades com el top del web: usuari + paraula + dialecte.
    rimes, exemples, vistes = collections.Counter(), collections.defaultdict(collections.Counter), set()
    for c in trobades:
        clau = (c['paraula'], c['usuari'], c['dialecte'])
        if c['consonant'] and clau not in vistes:
            vistes.add(clau)
            rimes[c['rima']] += 1
            exemples[c['rima']][c['paraula']] += 1

    # Nàufragues: les cerques sense dialecte són del central, l'únic que hi havia.
    sense_rima = [c for c in cerques if c['consonant'] and c['paraula'] in naufragues[c['dialecte'] or 'ca']]

    # Curiosos: qui busca la paraula del dia el mateix dia que hi ha jugat.
    acaba = {}
    for p in partides:
        if p['mode'] == 'diaria':
            clau = (p['dia'], p['paraula'], p['usuari'])
            acaba[clau] = min(p['quan'], acaba.get(clau, p['quan']))
    curiosos, abans = collections.defaultdict(set), 0
    for c in cerques:
        clau = (c['dia'], c['paraula'], c['usuari'])
        if clau in acaba:
            curiosos[clau[:2]].add(c['usuari'])
            # La puntuació triga uns segons a arribar: 15 de marge.
            abans += (acaba[clau] - c['quan']).total_seconds() > 15

    # Cobertura del diccionari central (mateix càlcul que stats/stats.py).
    centrals = [c for c in cerques if c['dialecte'] in ('', 'ca')]
    cercades = {c['paraula'] for c in centrals}
    primer = {}
    for c in centrals:
        if c['consonant']:
            primer[c['paraula']] = min(c['dia'], primer.get(c['paraula'], c['dia']))
    paraules, de_la_rima, encesa = set(), collections.defaultdict(set), {}
    for _, (paraula, rima) in diccionari.files_del_dialecte('ca', (0, 3)):
        paraules.add(paraula.lower())
        if rima:
            de_la_rima[rima].add(paraula)
            dia = primer.get(paraula.lower())
            if dia:
                encesa[rima] = min(dia, encesa.get(rima, dia))
    abast = sum(len(de_la_rima[r]) for r in encesa)
    total_parells = sum(len(v) for v in de_la_rima.values())
    estels = [[r, len(v), (encesa[r] - INICI).days if r in encesa else -1]
              for r, v in sorted(de_la_rima.items()) if len(v) >= 2]

    # Mapa: només les files que duen dialecte.
    mapa = [[0] * 4 for _ in DIES]
    for c in cerques:
        if c['dialecte']:
            mapa[(c['dia'] - INICI).days][DIALECTES.index(c['dialecte'])] += 1

    jugador = collections.Counter(p['sobrenom'] for p in partides)
    millor = max(partides, key=lambda p: p['punts'])
    millor_dia = max((p for p in partides if p['mode'] == 'diaria' and p['dificultat'] == 'dificil'), key=lambda p: p['punts'])
    dia_joc = collections.Counter(p['dia'] for p in partides).most_common(1)[0]

    return {
        'dies': [d.isoformat() for d in DIES],
        'cerques': len(cerques), 'usuaris': len({c['usuari'] for c in cerques}),
        'paraules': len(usuaris_paraula), 'unSolUsuari': sum(len(u) == 1 for u in usuaris_paraula.values()),
        'topParaules': top(usuaris_paraula, 10),
        'cursa': cursa,
        # Triades a mà mirant la paraula més característica de cada setmana.
        'moments': [[quan, p, max(serie(p)[a:b])] for quan, p, a, b in (
            ('agost', 'eclipsi', 0, 23), ('mitjan octubre', 'halloween', 60, 80), ('mitjan octubre', 'castanyada', 60, 80),
            ('finals d’octubre', 'maduixa', 78, 92), ('novembre', 'futbol', 95, 112), ('novembre', 'crim', 95, 112),
            ('desembre', 'nadal', 112, 137), ('desembre', 'neu', 112, 137))],
        'onades': [[p, serie(p)] for p in ('eclipsi', 'halloween', 'castanyada', 'maduixa', 'futbol', 'crim', 'fred', 'nadal', 'neu')],
        'rimes': [[r, n, [p for p, _ in exemples[r].most_common(4)]] for r, n in rimes.most_common(8)],
        'rimesDiferents': len(rimes),
        'horesCerques': per_mitja_hora([c['hora'] for c in cerques if c['hora']]),
        'horesPartides': per_mitja_hora([p['quan'] for p in partides if p['quan'].date() == p['dia']]),
        'perDia': [per_dia[d] for d in DIES], 'usuarisDia': [len(usuaris_dia[d]) for d in DIES],
        'naufragues': top(usuaris_per(sense_rima, 'paraula'), 7),
        'mapa': mapa,
        'joc': {
            'partides': len(partides), 'rimes': sum(p['punts'] for p in partides),
            'hores': round(sum(p['segons'] for p in partides) / 3600), 'jugadors': len({p['usuari'] for p in partides}),
            'record': [millor['sobrenom'], millor['punts'], millor['paraula'], millor['segons']],
            'recordDia': [millor_dia['sobrenom'], millor_dia['punts'], millor_dia['paraula']],
            'addictes': jugador.most_common(3), 'dia': [dia_joc[0].isoformat(), dia_joc[1]],
        },
        'curiosos': {
            'top': [[p, len(u), d.isoformat()] for (d, p), u in
                    sorted(curiosos.items(), key=lambda g: (-len(g[1]), g[0][0]))[:6]],
            'total': sum(len(u) for u in curiosos.values()), 'abans': abans,
            'partides': len(acaba),
        },
        'iceberg': {'cercades': len(cercades & paraules), 'total': len(paraules),
                    'abast': abast, 'parells': total_parells},
        'estels': estels,
    }


PERFILS = {
    'naufragues': ['Caçanàufragues', 'Busques rima on no n’hi ha.'],
    'curios': ['Cuc de la curiositat', 'Acabes la partida i corres a mirar què t’has deixat.'],
    'assonant': ['Ànima assonant', 'Amb les vocals ja en tens prou.'],
    'nit': ['Poeta de nit', 'Rimes quan tothom dorm.'],
    'mati': ['Rima amb cafè', 'Abans de les nou ja has trobat la rima.'],
    'raresa': ['Arqueologia de mots', 'Busques paraules que ningú més no busca.'],
    'classic': ['Rima clàssica', 'Amor, cor, vida: els clàssics no fallen.'],
}


def perfil(xifres):
    """El primer que es compleix, del més rar al més comú."""
    for nom, passa in (
        ('naufragues', xifres['naufragues'] >= 2), ('curios', xifres['curiositats'] >= 4),
        ('assonant', xifres['assonant'] >= .4), ('nit', xifres['nit'] >= .4),
        ('mati', xifres['mati'] >= .4), ('raresa', xifres['rares'] >= .3),
    ):
        if passa:
            return nom
    return 'classic'


def resum_personal(meves, partides, usuaris_paraula, naufragues, per_usuari, totes_partides):
    jo = meves[0]['usuari']
    trobades = [c for c in meves if c['rima']]
    dies_paraula = collections.defaultdict(set)
    for c in trobades:
        dies_paraula[c['paraula']].add(c['dia'])
    rimes = collections.defaultdict(set)
    for c in trobades:
        if c['consonant']:
            rimes[c['rima']].add(c['paraula'])
    hores = [c['hora'].hour for c in meves if c['hora']]
    soles = [p for p in dies_paraula if not usuaris_paraula.get(p, set()) - {jo}]
    jugades = {(p['dia'], p['paraula']) for p in partides if p['mode'] == 'diaria'}
    n = len(hores) or 1
    xifres = {
        'naufragues': len({c['paraula'] for c in meves if c['consonant'] and c['paraula'] in naufragues[c['dialecte'] or 'ca']}),
        'curiositats': len({(c['dia'], c['paraula']) for c in meves} & jugades),
        'assonant': sum(not c['consonant'] for c in meves) / len(meves),
        'nit': sum(h >= 22 or h < 5 for h in hores) / n, 'mati': sum(5 <= h < 9 for h in hores) / n,
        'rares': len(soles) / max(len(dies_paraula), 1),
    }
    joc = None
    if partides:
        p = max(partides, key=lambda p: p['punts'] / p['segons'])
        iguals = [q['punts'] for q in totes_partides if (q['mode'], q['dificultat'], q['segons']) == (p['mode'], p['dificultat'], p['segons'])]
        joc = {'partides': len(partides), 'punts': p['punts'], 'paraula': p['paraula'], 'segons': p['segons'],
               'supera': round(sum(x < p['punts'] for x in iguals) / len(iguals) * 100)}
    rima = max(rimes, key=lambda r: len(rimes[r])) if rimes else ''
    return {
        'cerques': len(meves), 'paraules': len(dies_paraula), 'dies': len({c['dia'] for c in meves}),
        'mesQue': int(sum(v < len(meves) for v in per_usuari.values()) / len(per_usuari) * 100),
        'top': [[p, len(d)] for p, d in sorted(dies_paraula.items(), key=lambda g: (-len(g[1]), g[0]))[:5]],
        'rima': [rima, len(rimes.get(rima, ())), sorted(rimes.get(rima, ()))[:6]],
        'hores': [hores.count(h) for h in range(24)],
        # Quantes, i no pas quines: és el més personal de tot.
        'soles': len(soles),
        'joc': joc, 'perfil': PERFILS[perfil(xifres)], 'clauPerfil': perfil(xifres),
    }


def exemple_inventat():
    """Una persona que no existeix, per ensenyar com queda el wrapped personal."""
    mots = ('lluna una fortuna cuna duna engruna lacuna tribuna bruna pruna oportuna cor amor dolor tardor claror '
            'nit neguit crit petit llengua música sobre estel cel mel arrel mar cantar somiar caminar vent argent '
            'moment garbinada estelada matinada rosada besada tramuntana campana setmana magrana llunàtica '
            'galzeran esparreguera escarabat bòlit papallona xiuxiueig capvespre enyorança recança').split()
    rima_de = {}
    for _, (paraula, rima) in diccionari.files_del_dialecte('ca', (0, 3)):
        if paraula in mots:
            rima_de.setdefault(paraula, rima)
    cerques = []
    for i, mot in enumerate(mots + ['lluna'] * 5 + ['cor'] * 2 + ['nit'] * 3 + ['estel']):
        quan = datetime(2026, 9, 14, (22, 23, 0, 23, 18, 1, 22, 10)[i % 8], i * 7 % 60) + timedelta(i * 5 % 34 * 2)
        cerques.append({'quan': quan, 'dia': quan.date(), 'usuari': 'exemple', 'paraula': mot, 'dialecte': 'ca',
                        'rima': rima_de.get(mot, ''), 'consonant': i % 6 != 0, 'hora': quan})
    partides = [{'quan': datetime(2026, 10, 1, 23), 'dia': date(2026, 10, 1 + i % 28), 'usuari': 'exemple', 'segons': 60,
                 'punts': 3 + i * 5 % 12, 'sobrenom': 'exemple', 'mode': 'illimitat', 'dificultat': 'dificil',
                 'paraula': mots[i]} for i in range(24)]
    return cerques, partides


def base64_de(*cami):
    with open(os.path.join(ARREL, *cami), 'rb') as f:
        return base64.b64encode(f.read()).decode()


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--usuari')
    args.add_argument('--resums', action='store_true')
    args = args.parse_args()
    usuari = args.usuari

    def llegir(nom):
        with open(os.path.join(AQUI, nom), encoding='utf-8', newline='') as f:
            return list(csv.DictReader(f))

    cerques = preparar_cerques(llegir('Cerques - Rimes.csv'))
    partides = preparar_partides(llegir('leaderboard joc - Partides.csv'))
    naufragues = {}
    for codi in DIALECTES:
        with open(os.path.join(ARREL, 'llistes', f'paraules_naufragues_{codi}.json'), encoding='utf-8') as f:
            naufragues[codi] = {x['paraula'].lower() for x in json.load(f)}

    dades = dades_globals(cerques, partides, naufragues)
    assert (dades['cerques'], dades['paraules'], dades['usuaris']) == TOTALS, 'no quadra amb TOTALS'

    usuaris_paraula = usuaris_per([c for c in cerques if c['rima']], 'paraula')
    per_usuari = collections.Counter(c['usuari'] for c in cerques)
    if usuari:
        meves, jugades = [c for c in cerques if c['usuari'] == usuari], [p for p in partides if p['usuari'] == usuari]
        if not any(c['rima'] for c in meves):
            sys.exit(f'{usuari} no té cap cerca que trobés rima: no hi ha res per ensenyar')
    else:
        meves, jugades = exemple_inventat()
    dades['personal'] = resum_personal(meves, jugades, usuaris_paraula, naufragues, per_usuari, partides)
    dades['personal']['exemple'] = not usuari

    if usuari:
        escriure(os.path.join(AQUI, 'personal.html'), dades, 'intern')
        return
    escriure(os.path.join(AQUI, 'prototip.html'), dades, 'intern')
    # La pàgina pública no duu l'exemple inventat: el personal es demana amb el botó.
    escriure(os.path.join(ARREL, 'wrapped_2026.html'), {**dades, 'personal': None}, 'public')

    if args.resums:
        de_cadascu, seves = collections.defaultdict(list), collections.defaultdict(list)
        for c in cerques:
            de_cadascu[c['usuari']].append(c)
        for p in partides:
            seves[p['usuari']].append(p)
        fets = 0
        with open(os.path.join(AQUI, 'resums.csv'), 'w', encoding='utf-8', newline='') as f:
            full = csv.writer(f)
            full.writerow(['Usuari', 'Resum'])
            for u, meves in de_cadascu.items():
                if len(meves) >= MINIM_CERQUES and IDENTIFICADOR.fullmatch(u) and any(c['rima'] for c in meves):
                    resum = resum_personal(meves, seves[u], usuaris_paraula, naufragues, per_usuari, partides)
                    full.writerow([u, json.dumps(resum, ensure_ascii=False, separators=(',', ':'))])
                    fets += 1
        print(f'resums.csv: {fets} resums')


def escriure(cami, dades, mena):
    with open(os.path.join(AQUI, 'plantilla.html'), encoding='utf-8') as f:
        html = f.read()
    with open(os.path.join(AQUI, 'escenes.js'), encoding='utf-8') as f:
        html = html.replace('/*ESCENES*/', f.read())
    # L'adreça de l'Apps Script de les cerques, la mateixa que fa servir el web.
    with open(os.path.join(ARREL, 'js', 'script.js'), encoding='utf-8') as f:
        url = re.search(r'URL_GOOGLE_SCRIPT = "([^"]+)"', f.read()).group(1)
    for marca, valor in {
        '/*DADES*/null': json.dumps(dades, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'),
        '%MENA%': mena,
        '%URL%': url,
        '%MINIM%': str(MINIM_CERQUES),
        '%ANTON%': base64_de('joc', 'fonts', 'anton-latin-400.woff2'),
        '%COMIC%': base64_de('fonts', 'comic-relief-latin-400.woff2'),
        '%COMICB%': base64_de('fonts', 'comic-relief-latin-700.woff2'),
        '%AFI%': base64_de('fonts', 'noto-sans-afi-400.woff2'),
        '%AFIT%': base64_de('fonts', 'noto-sans-text-400.woff2'),
        '%PEIX%': base64_de('assets', 'peixet.webp'),
    }.items():
        assert marca in html, marca
        html = html.replace(marca, valor)
    assert not IDENTIFICADOR.search(html), 'hi ha un identificador a la pàgina'
    with open(cami, 'w', encoding='utf-8') as f:
        f.write(html)


if __name__ == '__main__':
    main()
