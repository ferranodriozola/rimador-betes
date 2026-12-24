"""
Les paraules del Freestyle, repartides segons com són de freqüents al CTILC.

    python3 freestyle/eines/generar_paraules.py

Llegeix diccionaris/ctilc/frequencies.txt (el fa consultar_ctilc.py) i escriu
freestyle/dades/paraules.json, que és el que es baixa la pàgina:

    {"rimes": {clau de rima: quantes hi rimen},
     "nivells": [{classe d'accent: {clau de rima: [paraules]}}, ...], "zero": {...}}

    nivells           cinc, del de les paraules més freqüents al de les que menys
    classe d'accent   1 aguda, 2 plana, 3 esdrúixola
    clau de rima      la terminació, en consonant i en central: «awlə»

QUINES PARAULES. Els noms i els adjectius del diccionari global. Els verbs no hi
són, com al joc (vegeu pot_ser_objectiu a joc/eines/generar_dades.py), ni tampoc
les paraules gramaticals: per freqüència, les primeres serien «de», «la» i «que».

CINC NIVELLS IGUALS. Les paraules s'ordenen de la més freqüent a la menys, com a
diccionaris/python/ordenar_frequencies.py, i la llista es parteix en cinc trossos
iguals. No hi ha cap llindar d'ocurrències: els nivells s'ajusten sols quan canvien
les dades.

LES DE 0 OCURRÈNCIES VAN A PART, a "zero", i no compten per fer els nivells. Només
surten quan es demana un 100 % de dificultat (vegeu grupsDe a freestyle/js/paraules.js).

NIVELLS I NO PAS XIFRES. Per triar paraules no cal saber quantes vegades surt cadascuna,
i així les xifres de l'IEC no arriben al navegador. Per això mateix, dins de cada nivell
les paraules van per ordre alfabètic, i no pas per freqüència.

QUANTES HI RIMEN. Les del diccionari i l'apèndix del central, en consonant i comptades
com al joc (generar_dades.py): cada paraula un sol cop, amb els verbs i sense els noms
propis. La que surt a la pantalla no hi compta.

SI LA CONSULTA AL CTILC NO S'HA ACABAT, les paraules que falten no hi surten, i es
diu quantes són. Quan s'acabi, només cal tornar a executar això.

⚠️ freestyle/dades/ ÉS FORA DEL GIT, com diccionaris/ctilc/: en surt, i per
publicar-ho cal el permís de l'IEC.
"""

import json
import os
import sys
from collections import defaultdict
from itertools import pairwise

DIR_REPOSITORI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(DIR_REPOSITORI, "diccionaris", "python"))
sys.path.insert(0, os.path.join(DIR_REPOSITORI, "joc", "eines"))

import camins  # noqa: E402
import generar_dades as joc  # noqa: E402
from camins import mil  # noqa: E402

FREQUENCIES = os.path.join(camins.BASE, "ctilc", "frequencies.txt")
PARAULES = os.path.join(camins.ARREL, "freestyle", "dades", "paraules.json")

NIVELLS = 5

CATEGORIES = ("NC", "AQ")
VOCALS = "aeiouɔəɛ"


def classe_daccent(rima):
    """Les vocals de la rima són les síl·labes des de la tònica: la mateixa regla
    que G_CLASSE a joc/js/objectius.js."""
    return min(3, sum(lletra in VOCALS for lletra in rima))


def llegir_rimes():
    """La clau de rima de cada nom i adjectiu: {(forma, lema, codi): "awlə", ...}."""
    columnes = [camins.llegir_columna(camins.cami_columna(numero)) for numero in (0, 1, 2)]
    rimes = camins.llegir_columna(camins.cami_dialecte(camins.CENTRAL, 3))
    return {(forma, lema, codi): rima
            for forma, lema, codi, rima in zip(*columnes, rimes, strict=True)
            if codi.startswith(CATEGORIES)}


def comptar_rimes():
    """{clau de rima: quantes altres paraules té cada una de les que hi rimen}."""
    base = joc.preparar_diccionari()
    base["apendixs"][camins.CENTRAL] = joc.llegir_apendix(camins.CENTRAL)
    grups = defaultdict(set)
    for normalitzada, _, clau, _, _ in joc.files_del_dialecte(camins.CENTRAL, base):
        grups[clau].add(normalitzada)
    return {clau: len(grup) - 1 for clau, grup in grups.items()}


def llegir_frequencies():
    """{(forma, lema, codi): ocurrències}, només de les entrades que s'han consultat."""
    frequencies = {}
    for linia in camins.llegir_columna(FREQUENCIES):
        forma, lema, codi, ocurrencies = linia.split("$")
        frequencies[forma, lema, codi] = int(ocurrencies)
    return frequencies


def agrupar(paraules, formes):
    """{classe d'accent: {clau de rima: [paraules]}}, per ordre alfabètic."""
    grup = {accent: defaultdict(list) for accent in (1, 2, 3)}
    for forma in sorted(paraules):
        _, clau = formes[forma]
        grup[classe_daccent(clau)][clau].append(forma)
    return grup


def main():
    if not os.path.exists(FREQUENCIES):
        sys.exit(f"No hi ha {camins.relatiu(FREQUENCIES)}. El fa consultar_ctilc.py.")
    rimes = llegir_rimes()
    frequencies = llegir_frequencies()

    # Una forma pot tenir més d'una entrada («català» és nom i adjectiu): hi surt un sol
    # cop, amb les ocurrències i la rima de la més freqüent.
    formes = {}
    for entrada, clau in rimes.items():
        if entrada in frequencies:
            forma = entrada[0]
            candidata = (frequencies[entrada], clau)
            formes[forma] = max(formes.get(forma, candidata), candidata)

    zero = [forma for forma, (ocurrencies, _) in formes.items() if ocurrencies == 0]
    ordenades = sorted(formes.keys() - set(zero), key=lambda forma: (-formes[forma][0], forma))
    talls = [len(ordenades) * numero // NIVELLS for numero in range(NIVELLS + 1)]
    nivells = [ordenades[inici:final] for inici, final in pairwise(talls)]

    quantes = comptar_rimes()
    claus = sorted({clau for _, clau in formes.values()})
    dades = {"rimes": {clau: quantes[clau] for clau in claus},
             "nivells": [agrupar(nivell, formes) for nivell in nivells],
             "zero": agrupar(zero, formes)}

    camins.escriure_columna(
        PARAULES, [json.dumps(dades, ensure_ascii=False, separators=(",", ":"))])

    for numero, nivell in enumerate(nivells, start=1):
        print(f"Nivell {numero}: {mil(len(nivell))} paraules")
    print(f"Amb 0 ocurrències: {mil(len(zero))}")
    falten = sum(entrada not in frequencies for entrada in rimes)
    if falten:
        print(f"⚠️ {mil(falten)} de {mil(len(rimes))} entrades encara no s'han consultat "
              f"al CTILC i no hi surten. Quan s'acabi la consulta, torna a executar això.")
    print(f"El resultat és a {camins.relatiu(PARAULES)}.")


if __name__ == "__main__":
    main()
