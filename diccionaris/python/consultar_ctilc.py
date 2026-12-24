"""
EINA LOCAL. Quantes vegades surt cada paraula del diccionari al Corpus Textual
Informatitzat de la Llengua Catalana (CTILC), de l'Institut d'Estudis Catalans.

    python3 diccionaris/python/consultar_ctilc.py

O doble clic a consultar-ctilc.command, a l'arrel. Primer pregunta si vols fer
una prova:

    prova      escrius unes quantes paraules i te n'ensenya les xifres al
               Terminal. No desa res enlloc.
    completa   consulta tot el diccionari. Desa cada resposta a
               ctilc/ctilc.sqlite i escriu el resultat a ctilc/frequencies.txt.
               Cal tenir el permís de l'IEC.

Totes dues fan servir les mateixes funcions (vegeu consultar). Només canvien
tres coses, que són a main: les paraules que es demanen, la base de dades i com
es dona el resultat.

PER GRUPS. No es pregunta paraula per paraula, sinó pel començament: la cerca
«for-» torna de cop totes les formes que comencen per «for», cadascuna amb la
seva xifra. Provar «força» també és fer la cerca «for-», la mateixa que faria la
completa.

ATURAR-HO I REPRENDRE-HO. Amb Ctrl+C, o tancant la finestra, només es perd la
cerca que hi havia a mitges. En tornar a executar l'script es demana el que
falta i prou, també si el diccionari ha canviat. Per consultar-ho tot de zero,
esborra ctilc.sqlite o canvia-li el nom.

EL RESULTAT. A frequencies.txt, una línia per entrada del diccionari:

    forma$lema$codi$ocurrències

Un 0 vol dir que s'ha consultat i que no hi és amb aquella categoria. Si una
entrada no s'ha consultat, no hi surt.

LA CARPETA ctilc/ ÉS FORA DEL GIT. El repositori és públic, i per publicar-ne les
dades cal el permís de l'IEC.
"""

import http.client
import itertools
import os
import re
import shutil
import sqlite3
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict

# La prova no ha de deixar cap fitxer, i el Python en faria un en importar camins.
sys.dont_write_bytecode = True

import camins
from camins import mil

CARPETA = os.path.join(camins.BASE, "ctilc")
BASE_DE_DADES = os.path.join(CARPETA, "ctilc.sqlite")
FREQUENCIES = os.path.join(CARPETA, "frequencies.txt")

ADRECA = "https://ctilc.iec.cat/scripts/CTILCQConc_Formes2.asp"
# El Python de python.org no porta certificats: es fan servir els del sistema.
CERTIFICATS = ssl.create_default_context(cafile="/etc/ssl/cert.pem")

# Les dues menes de cerca, amb el valor que té cadascuna al formulari del CTILC.
COINCIDENT, COMENCADA = 0, 1

MAXIM_DE_CLAUS = 3000       # en un grup
PAUSA = 1                   # segons entre cerca i cerca
SENSE_RESPOSTA = 120        # segons abans de donar una cerca per fallida
ESPERES = (10, 30, 60)      # segons abans de cada repetició
MAXIM_DE_FALLIDES = 3       # cerques seguides

# Tot el que pot fallar en una cerca: la connexió o el servidor (OSError), una
# resposta tallada (HTTPException) i una pàgina incompleta (ValueError).
ERRORS = (OSError, http.client.HTTPException, ValueError)

# Els noms propis (NP) són en una altra consulta del CTILC. I dels infinitius i
# gerundis amb pronoms (WN i WG: «absoldre-ho») en separa el verb i el pronom, o
# sigui que sortirien a 0 sense ser-ho de debò.
CODIS_DESCARTATS = ("NP", "WN", "WG")


# --- El diccionari -----------------------------------------------------------

def llegir_diccionari():
    """Les entrades de cada forma: {"forçà": [("forçà", "forçar", "VMIS3S00")], ...}."""
    fonts = [[camins.cami_columna(numero) for numero in (0, 1, 2)]]
    for dialecte in camins.dialectes_amb_apendix():
        fonts.append([camins.cami_apendix(dialecte, numero) for numero in (0, 1, 2)])

    diccionari = defaultdict(list)
    for font in fonts:
        columnes = [camins.llegir_columna(cami) for cami in font]
        for forma, lema, codi in zip(*columnes, strict=True):
            if codi.startswith(CODIS_DESCARTATS):
                continue
            entrades = diccionari[forma.lower()]
            if (forma, lema, codi) not in entrades:
                entrades.append((forma, lema, codi))
    return diccionari


def comprovar_codis(diccionari):
    """Si falta una equivalència, val més saber-ho ara que després de totes les cerques."""
    for codi in {codi for entrades in diccionari.values() for _, _, codi in entrades}:
        try:
            llegir_codi_nostre(codi)
        except LookupError:
            sys.exit(f"El codi {codi} del diccionari no té equivalència al CTILC. "
                     f"Cal afegir-la a les taules de consultar_ctilc.py.")


# --- El pla de cerques -------------------------------------------------------
#
# Una cerca és (mena, text, claus): com es busca, què es busca i quines claus del
# diccionari hi han de sortir.

def clau_de(paraula):
    """«Forçà» -> «forca». En cercar, el CTILC no distingeix accents ni ce trencada."""
    lletres = unicodedata.normalize("NFD", paraula.lower())
    return "".join(lletra for lletra in lletres if not unicodedata.combining(lletra))


def planificar(claus, prefix=""):
    """Les cerques que calen per trobar totes aquestes claus, que han d'anar ordenades."""
    if len(claus) == 1:
        return [(COINCIDENT, claus[0], claus)]
    if len(prefix) >= 2 and len(claus) <= MAXIM_DE_CLAUS:
        return [(COMENCADA, prefix, claus)]
    return partir(claus, prefix)


def partir(claus, prefix):
    """Les mateixes claus, repartides segons la lletra que segueix el prefix."""
    cerques = []
    if claus[0] == prefix:
        cerques.append((COINCIDENT, prefix, [prefix]))
        claus = claus[1:]
    for inici, grup in itertools.groupby(claus, lambda clau: clau[:len(prefix) + 1]):
        cerques += planificar(list(grup), inici)
    return cerques


def coberta(clau, fetes):
    """Si alguna de les cerques que ja s'han fet inclou aquesta clau."""
    return (COINCIDENT, clau) in fetes or any(
        (COMENCADA, clau[:mida]) in fetes for mida in range(2, len(clau) + 1))


def que_calen(cerques, falten):
    """Les cerques que tenen alguna de les claus que falten."""
    return [cerca for cerca in cerques if any(clau in falten for clau in cerca[2])]


# --- La base de dades --------------------------------------------------------

def crear_taules(base):
    with base:
        base.execute("""CREATE TABLE IF NOT EXISTS cerques
                        (mena, text, data, total, durada, PRIMARY KEY (mena, text))""")
        base.execute("""CREATE TABLE IF NOT EXISTS files
                        (forma, lema, codi, ocurrencies, PRIMARY KEY (forma, lema, codi))""")


def cerques_fetes(base):
    return set(base.execute("SELECT mena, text FROM cerques"))


def desar(base, mena, text, files, durada):
    """En una sola transacció: o es desa la cerca amb totes les seves files, o res."""
    data = time.strftime("%Y-%m-%d %H:%M:%S")
    total = sum(ocurrencies for _, _, _, ocurrencies in files)
    with base:
        base.execute("INSERT INTO cerques VALUES (?, ?, ?, ?, ?)",
                     (mena, text, data, total, durada))
        # Dues cerques poden tornar la mateixa fila, i només s'ha de comptar una vegada.
        base.executemany("INSERT OR REPLACE INTO files VALUES (?, ?, ?, ?)", files)


# --- Una cerca ---------------------------------------------------------------

def preguntar(mena, text):
    """Les files que en torna el CTILC: [("força", "força F", "F:S", 24609), ...]."""
    camps = {
        "cadforma": text,
        "cadformacond": mena,
        "cg": "",
        "seccio": "CTILC1",
        # Una sola concordança: les formes hi surten totes igualment i la pàgina pesa menys.
        "iStart": 1,
        "iOffset": 1,
    }
    peticio = urllib.request.Request(ADRECA, urllib.parse.urlencode(camps).encode(),
                                     {"User-Agent": "consultar_ctilc/1.0"})
    with urllib.request.urlopen(peticio, timeout=SENSE_RESPOSTA,
                                context=CERTIFICATS) as resposta:
        return llegir_pagina(resposta.read().decode())


def llegir_pagina(pagina):
    """Si no hi ha el total, o si les files no el sumen, la resposta és incompleta."""
    total = re.search(r"Freqüència total</b>:&nbsp;&nbsp;(\d+)", pagina)
    if not total:
        raise ValueError("resposta incompleta, no hi ha el total")
    trobades = re.findall(r'VALUE="@([^|]*)\|([^|]*)\|([^@]*)@".*?(\d+)&nbsp;oc\.',
                          pagina, re.DOTALL)
    files = [(forma, lema, codi, int(ocurrencies)) for forma, lema, codi, ocurrencies in trobades]
    suma = sum(ocurrencies for _, _, _, ocurrencies in files)
    if suma != int(total[1]):
        raise ValueError(f"resposta incompleta, el total és {total[1]} i les files sumen {suma}")
    return files


def ho_prohibeix(error):
    """El servidor ha dit que no: insistir-hi només ho empitjoraria."""
    return isinstance(error, urllib.error.HTTPError) and error.code in (403, 429)


def preguntar_i_insistir(mena, text, mostrar):
    """Si falla, ho repeteix després de cada espera. Si l'últim intent també falla,
    de l'error se n'ocupa fer_cerques."""
    for espera in ESPERES:
        try:
            return preguntar(mena, text)
        except ERRORS as error:
            if ho_prohibeix(error):
                raise
            for segons in range(espera, 0, -1):
                mostrar(f"{text}: es repetirà d'aquí a {segons} s. Ha fallat: {error}")
                time.sleep(1)
    return preguntar(mena, text)


# --- El progrés --------------------------------------------------------------

LINIES_DEL_PROGRES = 6


def dibuixar_progres(base, pendents, falten, total_de_paraules, ara):
    """Sis línies que es tornen a escriure sempre al mateix lloc."""
    fetes, portem = base.execute("SELECT COUNT(*), TOTAL(durada) FROM cerques").fetchone()
    cerques = fetes + len(pendents)
    paraules = sum(falten[clau] for _, _, claus in pendents for clau in claus)
    fet = fetes / cerques
    barra = "█" * int(20 * fet)
    queden = "calculant..."
    if fetes:
        queden = f"queden uns {hores_i_minuts(portem / fetes * len(pendents))}"
    linies = [
        f"CTILC      [{barra:░<20}] {decimal(100 * fet):>5} %",
        f"Cerques:   {mil(fetes)} de {mil(cerques)} (en falten {mil(len(pendents))})",
        f"Paraules:  {mil(total_de_paraules - paraules)} de {mil(total_de_paraules)} "
        f"(en falten {mil(paraules)})",
        f"Temps:     portem {hores_i_minuts(portem)} · {queden}",
        f"Ara:       {ara}",
        "Ctrl+C per aturar. Es pot reprendre quan vulguis.",
    ]
    # Una línia més ampla que la finestra en faria dues, i el bloc es descol·locaria.
    amplada = shutil.get_terminal_size().columns
    puja_i_esborra = f"\033[{LINIES_DEL_PROGRES}A\033[J"
    print(puja_i_esborra + "\n".join(linia[:amplada] for linia in linies))


def hores_i_minuts(segons):
    """4920 -> «1 h 22 min»; 75 -> «1 min 15 s»."""
    minuts, segons = divmod(round(segons), 60)
    hores, minuts = divmod(minuts, 60)
    return f"{hores} h {minuts} min" if hores else f"{minuts} min {segons} s"


def decimal(numero):
    """41.176 -> «41,2»."""
    return f"{numero:.1f}".replace(".", ",")


# --- Totes les cerques -------------------------------------------------------

def fer_cerques(base, pendents, falten, total_de_paraules, paraula_de):
    """Fa les cerques pendents d'una en una, i treu de la llista les que surten bé."""
    def mostrar(ara):
        dibuixar_progres(base, pendents, falten, total_de_paraules, ara)

    print("\n" * LINIES_DEL_PROGRES, end="")
    fallides_seguides = 0
    saltades = 0        # han fallat i es deixen pendents, al davant de la llista
    while saltades < len(pendents):
        mena, text, claus = pendents[saltades]
        ara = descriure(mena, text, claus, paraula_de)
        mostrar(ara)
        inici = time.monotonic()
        try:
            files = preguntar_i_insistir(mena, text, mostrar)
        except ERRORS as error:
            fallides_seguides += 1
            if ho_prohibeix(error) or fallides_seguides == MAXIM_DE_FALLIDES:
                print(f"\nS'ha aturat. Cerques seguides que han fallat: {fallides_seguides}. "
                      f"L'última, «{text}»: {error}")
                return
            if mena == COMENCADA:
                # Potser el grup és massa gran per al servidor.
                pendents[saltades:saltades + 1] = que_calen(partir(claus, text), falten)
            else:
                saltades += 1
        else:
            desar(base, mena, text, files, time.monotonic() - inici + PAUSA)
            del pendents[saltades]
            fallides_seguides = 0
        mostrar(ara)
        time.sleep(PAUSA)


def descriure(mena, text, claus, paraula_de):
    """Un grup es descriu amb la primera i l'última paraula: for- (de «for» a «fòrums»)."""
    if mena == COINCIDENT:
        return paraula_de[text]
    return f"{text}- (de «{paraula_de[claus[0]]}» a «{paraula_de[claus[-1]]}»)"


# --- Les equivalències de categories -----------------------------------------

# Les dues primeres lletres del nostre codi -> categories del CTILC.
CATEGORIES = {
    "NC": {"N"},                                   # noms
    "AQ": {"A"}, "AO": {"A", "NUM"},               # adjectius i ordinals
    "DN": {"NUM"}, "DA": {"AR"},                   # numerals i articles
    "DD": {"DEM"}, "PD": {"DEM"},                  # demostratius
    "DP": {"POS"}, "PX": {"POS"},                  # possessius
    "DI": {"IND", "QUA"}, "PI": {"IND", "QUA"},    # indefinits i quantitatius
    "DE": {"IND", "QUA"}, "DT": {"IND", "QUA"}, "PT": {"IND", "QUA"},
    "DR": {"REL"}, "PR": {"REL", "AV", "C"},       # relatius, amb «com», «on» i «quan»
    "PP": {"P"}, "P0": {"P"},                      # pronoms personals
    "ZR": {"AV"}, "ZC": {"C"}, "ZS": {"PO", "CT"}, # adverbis, conjuncions, preposicions
    "ZI": {"I"}, "ZF": {"L"},                      # interjeccions, «etcètera»
}
NOMS = {"M", "F", "MF", "MS", "FS", "MP", "FP", "MFP"}
ADJECTIUS = {"A", "AI", "AII", "AM", "AF", "AMP"}

# Mode i temps: posicions 3 i 4 del nostre codi (VMIP3S00 -> IP).
TEMPS = {"IP": "PI", "II": "II", "IS": "PT", "IF": "FU", "IC": "CO", "CC": "CO",
         "SP": "PS", "SI": "IS", "M0": "IM"}
PERSONES = {"1S": "1", "2S": "2", "3S": "3", "1P": "4", "2P": "5", "3P": "6"}
# Quan la 1a i la 3a persona són iguals (cantava), el diccionari només apunta la 1a.
PRIMERA_I_TERCERA = {"II", "IS", "CC", "SP", "SI"}


def llegir_codi_nostre(codi):
    """NCFS000 -> ({"N"}, "F", "S"); VMII1S00 -> ({"1II", "3II"}, "", "")."""
    if codi[0] == "V":
        if codi[2] == "N":
            return {"IF"}, "", ""
        if codi[2] == "G":
            return {"GE"}, "", ""
        if codi[2] == "P":
            return {"R"}, codi[6], codi[5]
        temps, persona = codi[2:4], codi[4:6]
        formes = {PERSONES[persona] + TEMPS[temps]}
        if persona == "1S" and temps in PRIMERA_I_TERCERA:
            formes.add("3" + TEMPS[temps])
        return formes, "", ""
    lloc = 2 if codi[0] == "N" else 3
    genere, nombre = codi[lloc:lloc + 1], codi[lloc + 1:lloc + 2]
    return (CATEGORIES[codi[:2]],
            genere if genere in ("M", "F") else "",
            nombre if nombre in ("S", "P") else "")


def llegir_codi_ctilc(codi):
    """F:S -> ("N", "F", "S"); V:3PI -> ("3PI", "", ""); V:RMS -> ("R", "M", "S")."""
    categoria, _, flexio = codi.partition(":")
    if categoria in ("V", "VA") and not flexio.startswith("R"):
        return flexio, "", ""
    if categoria in ("V", "VA"):
        return "R", flexio[1], flexio[2]
    if categoria in NOMS | ADJECTIUS and not categoria.startswith("MF"):
        flexio += categoria.lstrip("A")     # el gènere pot ser només a la categoria
    genere = "F" if "F" in flexio else "M" if "M" in flexio else ""
    nombre = "P" if "P" in flexio else "S" if "S" in flexio else ""
    if categoria in NOMS:
        categoria = "N"
    elif categoria in ADJECTIUS:
        categoria = "A"
    return categoria, genere, nombre


def equivalen(nostre, ctilc):
    """El gènere i el nombre només compten si tots dos codis els diuen."""
    return (ctilc[0] in nostre[0]
            and (not nostre[1] or not ctilc[1] or nostre[1] == ctilc[1])
            and (not nostre[2] or not ctilc[2] or nostre[2] == ctilc[2]))


# --- El recompte -------------------------------------------------------------

def lema_del_ctilc(lema):
    """«haver_1 V» -> «haver»."""
    return re.sub(r"(_\d+)? \S+$", "", lema)


def lema_nostre(entrada):
    """De l'auxiliar de «vaig cantar», el CTILC en diu «va», per separar-lo de «vaig a casa»."""
    _, lema, codi = entrada
    return "va" if lema == "anar" and codi.startswith("VA") else lema


def files_de_cada_forma(base):
    """{"força": [("força", "F:S", 24609), ...], ...}: el lema net, el codi i les ocurrències."""
    files = defaultdict(list)
    for forma, lema, codi, ocurrencies in base.execute(
            "SELECT forma, lema, codi, ocurrencies FROM files"):
        files[forma.lower()].append((lema_del_ctilc(lema), codi, ocurrencies))
    return files


def repartir(entrades, files):
    """Apunta les files del CTILC d'una forma a les entrades que els toquen. Cada
    fila és (lema, codi, ocurrències).

    Torna la xifra de cada entrada i les files que no han anat enlloc."""
    lemes = {lema_nostre(entrada) for entrada in entrades}
    seves = {}
    for entrada in entrades:
        nostre = llegir_codi_nostre(entrada[2])
        equivalents = [fila for fila in files if equivalen(nostre, llegir_codi_ctilc(fila[1]))]
        # Els lemes no sempre coincideixen: «som» és de «ser» al diccionari i
        # d'«ésser» al CTILC. Llavors val qualsevol que no sigui d'una altra entrada.
        seves[entrada] = ([fila for fila in equivalents if fila[0] == lema_nostre(entrada)]
                          or [fila for fila in equivalents if fila[0] not in lemes])

    # «Cantat» només és participi al diccionari, i el CTILC el reparteix entre
    # participi i adjectiu. Per això, el que sobra de l'un se suma a l'altre.
    sobrants = que_sobren(files, seves)
    for entrada in entrades:
        categories, genere, nombre = llegir_codi_nostre(entrada[2])
        if "R" in categories:
            altra = {"A"}
        elif "A" in categories:
            altra = {"R"}
        else:
            continue
        seves[entrada] += [fila for fila in sobrants
                           if equivalen((altra, genere, nombre), llegir_codi_ctilc(fila[1]))]

    xifres = {entrada: sum(fila[2] for fila in seves[entrada]) for entrada in entrades}
    return xifres, que_sobren(files, seves)


def que_sobren(files, seves):
    return [fila for fila in files if not any(fila in agafades for agafades in seves.values())]


def comptar(base, diccionari, demanades):
    """De cada paraula, la xifra de cada entrada, les files que sobren i totes les files.

    Si no s'ha consultat, None: no és el mateix que no sortir-hi cap vegada."""
    fetes = cerques_fetes(base)
    files = files_de_cada_forma(base)
    resultats = {}
    for paraula in demanades:
        if coberta(clau_de(paraula), fetes):
            xifres, sobrants = repartir(diccionari.get(paraula, []), files[paraula])
            resultats[paraula] = (xifres, sobrants, files[paraula])
        else:
            resultats[paraula] = None
    return resultats


# --- El resultat -------------------------------------------------------------

def escriure_al_terminal(resultats):
    for paraula, resultat in resultats.items():
        print(f"\n{paraula}")
        if resultat is None:
            print("  no consultada")
            continue
        xifres, sobrants, _ = resultat
        if not xifres:
            print("  no és al diccionari")
        amplada = max((len(lema) for _, lema, _ in xifres), default=0) + 3
        # Cada lema junt i, de cada lema, primer l'entrada més freqüent.
        for entrada in sorted(xifres, key=lambda entrada: (entrada[1], -xifres[entrada])):
            _, lema, codi = entrada
            print(f"  {lema:<{amplada}}{codi:<8}{mil(xifres[entrada]):>10}")
        for lema, codi, ocurrencies in sobrants:
            print(f"  sense equivalència: {lema} {codi}, {mil(ocurrencies)}")


def escriure_frequencies(resultats):
    linies = []
    for resultat in resultats.values():
        if resultat is None:
            continue
        xifres, _, _ = resultat
        for (forma, lema, codi), xifra in xifres.items():
            linies.append(f"{forma}${lema}${codi}${xifra}")
    camins.escriure_columna(FREQUENCIES, sorted(linies))
    print(f"\nEl resultat és a {camins.relatiu(FREQUENCIES)}.")


def resumir(diccionari, resultats):
    amb_ocurrencies = a_zero = no_consultades = ocurrencies = sense_equivalencia = 0
    for paraula, resultat in resultats.items():
        if paraula not in diccionari:
            continue
        if resultat is None:
            no_consultades += len(diccionari[paraula])
            continue
        xifres, sobrants, files = resultat
        amb_ocurrencies += sum(xifra > 0 for xifra in xifres.values())
        a_zero += sum(xifra == 0 for xifra in xifres.values())
        ocurrencies += sum(fila[2] for fila in files)
        sense_equivalencia += sum(fila[2] for fila in sobrants)

    print(f"\nEntrades: {mil(amb_ocurrencies)} amb ocurrències, {mil(a_zero)} a 0 "
          f"i {mil(no_consultades)} no consultades.")
    if ocurrencies:
        print(f"Ocurrències de les nostres formes que han quedat sense equivalència: "
              f"{decimal(100 * sense_equivalencia / ocurrencies)} %.")


# --- L'execució --------------------------------------------------------------

def consultar(diccionari, demanades, base, donar_resultat):
    """Tot el que fan igual la prova i la consulta completa."""
    comprovar_codis(diccionari)
    crear_taules(base)
    fetes = cerques_fetes(base)

    # El pla es fa sempre amb tot el diccionari. Si es fes només amb les claus que
    # falten, els grups canviarien d'una vegada a l'altra i es repetirien cerques.
    paraula_de = {clau_de(paraula): paraula for paraula in [*diccionari, *demanades]}
    pla = planificar(sorted(paraula_de))
    # Quantes de les paraules demanades hi ha a cada clau que encara no és a la base.
    falten = Counter(clau for clau in map(clau_de, demanades) if not coberta(clau, fetes))
    pendents = que_calen(pla, falten)
    print(f"\nParaules: {mil(len(demanades))}. "
          f"Cerques: {mil(len(fetes) + len(pendents))} ({mil(len(fetes))} ja fetes).\n")

    if pendents:
        try:
            fer_cerques(base, pendents, falten, len(demanades), paraula_de)
        except KeyboardInterrupt:
            print("\nAturat.")

    resultats = comptar(base, diccionari, demanades)
    donar_resultat(resultats)
    resumir(diccionari, resultats)
    if pendents:
        print(f"Cerques que falten: {mil(len(pendents))}.")


def diu_que_si(pregunta):
    return input(pregunta).strip().lower() == "s"


def demanar_paraules():
    text = input("Quines paraules? Separa-les amb espais o comes: ")
    return list(dict.fromkeys(text.lower().replace(",", " ").split()))


def main():
    if diu_que_si("Vols fer una prova? (s/n) "):
        paraules = demanar_paraules()
        diccionari = llegir_diccionari()
        consultar(diccionari, paraules, sqlite3.connect(":memory:"), escriure_al_terminal)
    elif diu_que_si("Tens el permís de l'IEC per fer la consulta completa? (s/n) "):
        diccionari = llegir_diccionari()
        os.makedirs(CARPETA, exist_ok=True)
        consultar(diccionari, list(diccionari), sqlite3.connect(BASE_DE_DADES),
                  escriure_frequencies)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print()
