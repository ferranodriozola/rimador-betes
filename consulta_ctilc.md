# Encàrrec: freqüències del CTILC per al rimador

Aquest document és per a la IA que ha d'escriure el codi. Conté tot el que cal saber: no hi ha cap altra conversa per consultar.

**Què has de fer:** l'script i el llançador dels apartats 2 a 9. **No toquis el cercador ni les columnes del rimador**: això és una feina posterior, resumida a l'apartat 11 només perquè entenguis on va a parar el resultat.

**No facis cap cerca al CTILC mentre desenvolupes.** Les primeres cerques reals les faig jo.

## 1. Context

Rimador.cat és un cercador de rimes en català. Vull saber com de freqüent és cada paraula del seu diccionari, per poder ordenar les rimes més endavant. La font és el Corpus Textual Informatitzat de la Llengua Catalana (CTILC), de l'Institut d'Estudis Catalans: 126,6 milions d'ocurrències en textos del 1832 al 2022.

L'script l'executo jo al meu Mac, des del Terminal i sense cap IA pel mig.

### Decisions preses

| Decisió | Per què |
|---|---|
| Cercar per **forma**, no per lema | És el que necessita el rimador, i la resposta ja porta el lema i el codi de cada lectura. |
| Cercar per **grups** («començada per»), no paraula per paraula | Unes 1.600 cerques en lloc de 624.775. |
| **Corpus sencer**, sense filtre d'any | La pàgina només filtra el total de la cerca, no el desglossament per forma. Amb filtre caldria una cerca per a cada forma trobada: unes 156.000 més, uns 9 dies. |
| **Una xifra per a cada entrada del diccionari** (forma, lema i codi) | *força* nom i *força* del verb *forçar* no són igual de freqüents. Cal una equivalència entre els nostres codis i els del CTILC (apartat 8). |

## 2. El codi ha de ser tan senzill com sigui possible

És el requisit més important. Sé programar en Python i vull poder llegir l'script de dalt a baix i entendre'l.

- Un sol fitxer, amb funcions curtes i noms que diguin què fan.
- Només la biblioteca estàndard. No cal instal·lar res.
- Entre dues maneres de fer-ho, la que s'entengui abans, encara que no sigui la més ràpida.
- **No hi posis res que no surti en aquest document.** En concret, no calen classes, opcions de línia d'ordres, fitxers de configuració, registres, fils ni bloquejos.
- Si alguna cosa d'aquí complica molt el codi, digues-m'ho i proposa'm una alternativa abans de fer-la.

Convencions del repositori: tot en català (noms, comentaris, missatges i documentació). Els comentaris expliquen el perquè, no el què. Cada script comença amb una capçalera que diu què fa i com s'executa.

### Fitxers

| Fitxer | Què és |
|---|---|
| `diccionaris/python/consultar_ctilc.py` | l'script (nou) |
| `consultar-ctilc.command` | el llançador, a l'arrel, al costat de `gulp-dev.command` (nou) |
| `diccionaris/ctilc/ctilc.sqlite` | les respostes desades (el crea l'script) |
| `diccionaris/ctilc/frequencies.txt` | el resultat (el crea l'script) |
| `.gitignore` | afegir-hi `diccionaris/ctilc/` |
| `diccionaris/README.md` | afegir-hi un apartat curt que expliqui l'eina |

**`diccionaris/ctilc/` ha de quedar fora del git.** El repositori és públic i encara no hi ha permís de l'IEC per publicar-ne les dades (apartat 10).

## 3. Prova o consulta completa

Quan s'executa, l'script pregunta: **«Vols fer una prova? (s/n)»**.

- **Sí:** demana una llista de paraules, separades per espais o comes. Les consulta i n'escriu els resultats al Terminal. No desa res enlloc.
- **No:** demana «Tens el permís de l'IEC per fer la consulta completa? (s/n)» i només continua amb `s`. Consulta tot el diccionari, o continua on s'havia quedat.

**És el mateix codi per a tots dos casos.** Només canvien tres coses:

| | Prova | Completa |
|---|---|---|
| Paraules demanades | les que escric | totes les del diccionari |
| Base de dades | `sqlite3.connect(":memory:")` | `diccionaris/ctilc/ctilc.sqlite` |
| Al final | les escriu al Terminal | escriu `frequencies.txt` |

Tota la resta (el pla, les cerques, la lectura de la pàgina, la comprovació, els errors, el progrés, les equivalències i el recompte) són les mateixes funcions, sense cap `if` que miri si és una prova.

La prova fa **les mateixes cerques que faria la completa** per trobar aquelles paraules. Per a *força*, no busca *força*, sinó el seu grup, *for-*. Així comprova de debò el que passarà després. Per això el pla sempre es calcula amb el diccionari sencer (apartat 6).

El resultat de la prova són les entrades del diccionari de cada paraula, en l'ordre en què les he escrit, i al final les files del CTILC que no han encaixat amb cap entrada:

```
força
  força    NCFS000     24.609
  força    DI0CN0      11.937
  força    ZRG              0
  forçar   VMIP3S00       192
  forçar   VMM02S00         2
  sense equivalència: forçar V:1PS, 1

xyzqwk
  no és al diccionari
```

Així puc comprovar les equivalències a ull. Si una paraula no és al diccionari, es mostren igualment les files del CTILC que tingui. Si no s'ha pogut consultar, hi diu «no consultada», mai 0.

## 4. D'on surten les paraules

Les formes es llegeixen **del repositori a cada execució**. No hi ha d'haver cap llista ni cap xifra escrita al codi: si el diccionari canvia, n'hi ha d'haver prou de tornar a executar l'script.

Fes servir `diccionaris/python/camins.py`, que ja sap on és tot:

- Diccionari base: `camins.cami_columna(0)` (la forma), `camins.cami_columna(1)` (el lema) i `camins.cami_columna(2)` (el codi gramatical).
- Apèndix de cada dialecte: `camins.cami_apendix(codi, 0)`, `(codi, 1)` i `(codi, 2)`, per a cada codi de `camins.dialectes_amb_apendix()`. Un dialecte nou hi entra tot sol.
- `camins.llegir_columna(cami)` torna la llista de valors. Les tres columnes van fila per fila: `zip(..., strict=True)`, perquè peti si no tenen la mateixa llargada.

**Es descarten** les files amb un codi que comença per:
- `NP`: noms propis. El CTILC els té en una altra consulta.
- `WN` i `WG`: infinitiu o gerundi amb pronoms (*absoldre-ho*, *beure'ns-els*). El CTILC separa el verb i el pronom, i sortirien a 0 sense ser-ho de debò.

Una forma que també surti amb un altre codi es conserva. La resta de formes amb guionet o apòstrof (*cinc-cents*, *abans-d'ahir*) també es consulten.

Una **entrada** és una combinació de forma, lema i codi. Les repetides (al diccionari base i a un apèndix, per exemple) compten una sola vegada.

A 24-12-2026 en queden **862.060 entrades**, amb **678.736 formes** diferents, que són **624.775 claus** (la forma en minúscules, sense accents ni ce trencada). Serveixen per comprovar el teu codi, no per escriure-les-hi.

## 5. Com funciona el cercador del CTILC

Petició `POST` a `https://ctilc.iec.cat/scripts/CTILCQConc_Formes2.asp`, sense iniciar sessió. Dades en UTF-8:

| Camp | Valor |
|---|---|
| `cadforma` | text que es busca |
| `cadformacond` | `0` = coincident, `1` = començada per |
| `cg` | buit = totes les categories |
| `seccio` | `CTILC1` |
| `iStart`, `iOffset` | `1` i `1`, per rebre una sola concordança i alleugerir la pàgina |

La resposta és HTML en UTF-8 i porta **totes** les formes trobades, cadascuna amb la seva xifra. Una fila real:

```html
<tr><td><INPUT CHECKED TYPE="checkbox" NAME="formesSelec" ID="formesSelec" VALUE="@forca|forca F|F:S@">forca<br>&nbsp;&nbsp;(forca  F:S)</td>
	<td align="right">674&nbsp;oc.</td>
</tr>
```

- El `VALUE` és `@forma|lema CATEGORIA|codi@`. (A la cerca per lema l'ordre és un altre; aquí no es fa servir.)
- Les ocurrències són el nombre, sense punt de milers, que hi ha davant del primer `&nbsp;oc.` que ve després.
- Una mateixa forma surt en diverses files si té més d'una lectura: *força* hi és com a nom, com a quantitatiu i com a verb.

El total de la cerca:

```html
<b>Freqüència total</b>:&nbsp;&nbsp;37520</td>
```

Quan no hi ha cap resultat, el total és `0`, no hi ha cap fila i surt el text «No hi ha cap forma que compleixi aquestes condicions». **És una resposta vàlida** i s'ha de desar.

### Accents i ce trencada

El cercador no els distingeix, però **la resposta sí**. Cercant *força* surten files separades per a *força*, *forca*, *fòrça* i *forçà*. Per tant:

- Per **cercar i agrupar**, es fa servir la clau: minúscules i sense accents, dièresis ni ce trencada. Amb `unicodedata`: NFD i treure els caràcters que es combinen.
- Per **comptar**, es compara la forma exacta, amb accents i ce trencada. Només s'ignoren les majúscules.

No cal saber abans quines paraules es confonen (n'hi ha unes 106.000): tornen totes a la mateixa cerca.

**La ela geminada i el guionet sí que compten.** *col·legi* funciona i *collegi* dona 0. El diccionari i el CTILC fan servir el mateix caràcter, `·`, i s'ha de conservar a la clau.

### Certificats

El Python d'aquest Mac (3.15, de python.org) no té certificats instal·lats i `urllib` falla amb `CERTIFICATE_VERIFY_FAILED`. Comprovat que funciona amb els del sistema:

```python
ssl.create_default_context(cafile="/etc/ssl/cert.pem")
```

**No desactivis mai la verificació.**

## 6. El pla de cerques

S'agrupen les claus pel començament, amb un màxim de 3.000 claus per grup i prefixos de dues lletres com a mínim:

```
planificar(claus, prefix):
    si només hi ha una clau                -> cerca coincident d'aquella clau
    si el prefix té 2 lletres o més
       i hi ha 3.000 claus o menys         -> cerca «començada per» el prefix
    si no, partir:
       si el prefix és ell mateix una clau -> cerca coincident del prefix
       per a cada lletra següent           -> planificar(les claus que hi comencen, prefix + lletra)
```

Es comença amb totes les claus i el prefix buit, i el pla es recorre per ordre alfabètic.

A 24-12-2026 surten **1.598 cerques**: 1.464 de «començada per» i 134 de coincidents. Són entre 3 i 4 hores, **estimades** a partir d'una desena de cerques reals (entre 3 i 21 s cadascuna, més la pausa).

### Quines cerques s'han de fer

Una clau està **coberta** si a la base ja hi ha una cerca «començada per» un prefix seu o una cerca coincident d'aquella mateixa clau.

1. El pla es calcula amb **totes** les claus del diccionari, més les paraules demanades (a la prova en puc escriure alguna que no hi sigui).
2. Se'n queden només les cerques que tenen alguna clau **demanada i no coberta**.

Fes-ho en aquest ordre. Si es planifiqués només amb les claus que falten, en reprendre-ho els grups sortirien diferents i es repetirien cerques.

D'aquesta regla surten soles tres coses, sense cap codi a part:

- **Prova:** es fan només les cerques de les paraules que he escrit.
- **Reprendre:** es continua per la primera cerca que falta.
- **Diccionari canviat:** una paraula nova gairebé sempre comença per un prefix ja consultat, i la seva xifra ja és a la base. Només es pregunta el que falti i es refà `frequencies.txt`, sovint sense connectar-se.

Per tornar-ho a consultar tot de zero (el corpus creix), s'esborra o es canvia de nom `ctilc.sqlite`.

## 7. L'execució

1. Preguntar si és una prova (apartat 3).
2. Llegir el diccionari i fer el pla.
3. Mostrar, **abans de connectar-se**, quantes paraules i quantes cerques són, i quantes ja estan fetes.
4. Fer les cerques d'una en una, amb 1 segon de pausa, i desar cada resposta de seguida.
5. Donar el resultat, també si s'ha aturat a mitges o si no hi havia cap cerca pendent.
6. Dir quantes entrades tenen ocurrències, quantes són a 0, quantes no s'han consultat i quin tant per cent de les ocurrències de les nostres formes ha quedat sense equivalència.

El `User-Agent` és `consultar_ctilc/1.0`, sense cap dada personal.

### La base de dades

```sql
cerques(mena, text, data, total, durada, PRIMARY KEY (mena, text))
files(forma, lema, codi, ocurrencies, PRIMARY KEY (forma, lema, codi))
```

- Cada resposta es desa en **una sola transacció**: la cerca i totes les seves files, o res.
- A `files`, `INSERT OR REPLACE`. Dues cerques poden tornar la mateixa fila, i sense aquesta clau es comptaria dues vegades.
- `lema` és el segon camp del `VALUE` tal com ve, amb la categoria (`forca F`).
- `durada` és el temps de la cerca amb la pausa inclosa. En surten el temps que portem i el que queda.

### Comprovació de cada resposta

**La suma de les ocurrències de les files ha de ser igual al total de la pàgina.** Si no ho és, o si no es troba el total, la resposta és incompleta: no es desa i es tracta com un error.

### Errors

El mateix per a qualsevol error (sense connexió, 120 s sense resposta, error del servidor o resposta incompleta):

1. Repetir la cerca després de 10, 30 i 90 s.
2. Si continua fallant i és «començada per», potser el grup és massa gran: partir-lo per la lletra següent i continuar amb els trossos. Si és coincident, deixar-la pendent i passar a la següent.
3. Si fallen 3 cerques seguides, aturar-se i dir per què. En tornar a executar l'script, es continua.

Una excepció: amb un **HTTP 403 o 429**, aturar-se a l'instant sense repetir. El servidor ha dit que no.

Una cerca fallida no es desa mai com a 0.

### El progrés

Un bloc que es redibuixa al mateix lloc, amb codis ANSI, en començar i en acabar cada cerca:

```
CTILC      [████████░░░░░░░░░░░░]  41,2 %
Cerques:   658 de 1.598 (en falten 940)
Paraules:  279.640 de 678.736 (en falten 399.096)
Temps:     portem 1 h 22 min · queden uns 1 h 57 min
Ara:       for- (de «for» a «fòrums»)
Ctrl+C per aturar. Es pot reprendre quan vulguis.
```

- **Cerques i paraules:** compten tot el que s'ha demanat, no només la sessió d'ara. En reprendre-ho, la barra continua on era.
- **Temps que portem:** la suma de les durades desades, de totes les sessions.
- **Temps que queda:** durada mitjana de les cerques desades × cerques que falten. Fins que no n'hi hagi cap, «calculant...».
- **Ara:** es consulta un grup, no una paraula sola. Per això es mostra el prefix i la primera i l'última paraula del grup. Durant una espera per error, diu què ha passat i quant falta per repetir-ho.

### Aturar i reprendre

**Ctrl+C** atura l'script net, sense traça d'error. La cerca que hi havia a mitges es descarta i serà la primera en reprendre-ho. Es dona el resultat que hi hagi i, a la consulta completa, es diu quantes cerques falten.

Tancar la finestra o apagar l'ordinador tampoc no ha de fer perdre res més que la cerca en curs.

### `consultar-ctilc.command`

Doble clic des del Finder. Només obre l'script: les preguntes les fa ell. Copia l'estructura de `bot/programador/programador.command` (moure's a la seva carpeta, el `PATH`, comprovar que hi ha `python3` i esperar Intro abans de tancar), amb dos detalls:

- Executar l'script amb `caffeinate -i`, perquè el Mac no s'adormi a mitja execució.
- Permís d'execució (`chmod +x`, i mode `100755` al git).

## 8. Les equivalències de categories

Cada fila del CTILC s'ha d'apuntar a l'entrada del diccionari que li correspon. Per exemple:

| Entrada del diccionari | Fila del CTILC | Ocurrències |
|---|---|---|
| `força$força$NCFS000` | `força F:S` | 24.609 |
| `força$força$DI0CN0` | `força QUA:` | 11.937 |
| `força$forçar$VMIP3S00` | `forçar V:3PI` | 192 |
| `força$forçar$VMM02S00` | `forçar V:2IM` | 2 |

### Els codis

Aquest fragment ja està provat amb dades reals. Fes-lo servir tal com és:

```python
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
```

`llegir_codi_ctilc` rep el tercer camp del `VALUE` (`F:S`, `V:3PI`...). Si algun dia el diccionari té un codi que no és a les taules, l'script ha de petar i dir quin és, no saltar-se'l.

### Quina fila va a cada entrada

Per a cada forma, es miren només les files amb **la mateixa grafia exacta** (sense comptar les majúscules):

1. A cada entrada li toquen les files amb un codi equivalent **i el mateix lema**.
2. Si no n'hi ha cap amb el mateix lema, li toquen les de codi equivalent que tinguin un lema que no sigui de cap altra entrada d'aquella forma. Cal perquè els lemes no sempre coincideixen: *som* és de *ser* al diccionari i d'*ésser* al CTILC.
3. **Participi i adjectiu.** Si sobra una fila d'adjectiu, se suma al participi del mateix gènere i nombre, i al revés. El diccionari té *cantat* només com a participi, i el CTILC el reparteix entre participi (760) i adjectiu (116). Sense això, *col·legiats* quedaria a 0 tot i sortir-hi 109 vegades. Es fa al final, només amb les files que no ha agafat cap entrada.
4. La xifra de l'entrada és la suma de les seves files.

Per comparar els lemes, al del CTILC se li treu la categoria i el número final (`haver_1 V` és *haver*). I una sola excepció: el lema *anar* amb un codi que comença per `VA` es compara com a *va*, que és com el CTILC en diu de l'auxiliar (*vaig cantar*, 102.605) per separar-lo d'*anar* (*vaig a casa*, 7.767).

### Què s'ha de saber del resultat

- **Una mateixa fila pot anar a dues entrades** si el CTILC no les distingeix: *aquest* determinant i *aquest* pronom tenen la mateixa xifra. Per això les xifres de les entrades d'una forma no s'han de sumar.
- **Hi ha files que no van enlloc**, i és correcte: *musica* surt 459 vegades com a nom (grafia antiga de *música*), però al diccionari només és del verb *musicar*. Es queden a la base de dades.
- **Comprovat amb 2.447 formes** de set grups reals (*canta-*, *cinc-*, *col·l-*, *ent-*, *forc-*, *mus-* i *refl-*): s'assigna el 98,5 % de les ocurrències, i 38 formes que surten al CTILC queden amb totes les entrades a 0. La resta del diccionari no s'ha comprovat.

## 9. El resultat

`frequencies.txt`, text UTF-8 ordenat, una línia per entrada. Farà uns 28 MB:

```
forma$lema$codi$ocurrències
```

- La forma, el lema i el codi són els del diccionari, tal com hi surten.
- **0** vol dir que s'ha consultat i que no hi és amb aquella categoria. **Si no s'ha consultat, l'entrada no hi surt.** Són coses diferents i no s'han de barrejar.
- S'escriu sencer cada vegada a partir de la base. Si es fa malbé, o si es corregeix una equivalència, n'hi ha prou de tornar a executar l'script: no es torna a consultar res.

### Comprovacions

No deixis cap fitxer de proves al repositori. Mentre desenvolupes, comprova-ho **sense connexió**, amb pàgines inventades que segueixin el marcatge de l'apartat 5, i digues-me què has comprovat:

1. *força* i *forca* surten amb xifres diferents, i cada entrada de *força* té la seva (taula de l'apartat 8).
2. Una resposta on la suma no quadra no es desa.
3. Aturat a mitges i reprès, fa només les cerques que faltaven i dona el mateix resultat que d'una tirada.
4. Una paraula nova amb un prefix ja consultat no provoca cap cerca i surt al resultat.
5. Un grup que falla es parteix i no se'n perd cap paraula.
6. La prova no crea ni modifica cap fitxer.
7. *cantava* (`VMII1S00`) suma les files `V:1II` i `V:3II`, i *cantat* (`VMP00SM0`), les de participi i adjectiu.
8. Tots els codis del diccionari tenen equivalència: `llegir_codi_nostre` no peta amb cap.
9. Amb el diccionari de debò, el pla dona les xifres dels apartats 4 i 6, o les que toquin si el diccionari ha canviat.

### Valors reals per a la meva prova

Consultats el 24-12-2026. Poden pujar, perquè el corpus creix.

| Paraula | Entrades |
|---|---|
| *força* | les de l'apartat 3 |
| *forca* | `NCFS000` 674, *forcar* `VMIP3S00` 2, *forcar* `VMM02S00` 0 |
| *forçà* | `VMIS3S00` 53 |
| *cantaire* | `NCCS000` 114, `AQ0CS0` 56 |
| *cantat* | `VMP00SM0` 876 |
| *entrar* | `VMN00000` 17.526 |
| *música* | `NCFS000` 16.640, *músic* `AQ0FS0` 9 |
| *reflex* | `NCMS000` 1.870, `AQ0MS0` 92 |
| *col·laboració* | `NCFS000` 4.255 |
| *cinc-cents* | `DN0MP0` 935, `NCCN000` 0 |
| *xyzqwk* | no és al diccionari |

Són 8 cerques. Afegint-hi *sirena* es prova també *si-*, el grup més gran de tots (3.000 claus), i es veu si el servidor l'aguanta.

## 10. Permís de l'IEC

**Encara no ha contestat.** Fins que no hi hagi permís, només proves amb unes quantes paraules.

Consultat el 22-12-2026:

- El web del CTILC no enllaça cap avís legal propi ni té `robots.txt`, i no diu res de consultes automàtiques.
- L'[avís legal general de l'IEC](https://www.iec.cat/legal/legal.asp) prohibeix les accions que sobrecarreguin el web i la reproducció o transformació no autoritzada de les obres. No fixa límits ni concreta si cobreix els subdominis.
- El [DIEC2](https://dlc.iec.cat/infolegal), que és un altre recurs, sí que prohibeix extreure i reutilitzar la base de dades sense autorització escrita.
- La llei protegeix les bases de dades contra l'extracció d'una part substancial, encara que cada dada sigui pública.

No és assessorament jurídic.

**Què cal demanar a dcc@iec.cat:**

1. Permís per a la consulta automàtica (unes 1.600 cerques, d'una en una).
2. Permís per **publicar les dades que en surtin** al web i al repositori, que són públics.
3. Si poden passar directament un fitxer amb les ocurrències per forma, lema i codi. Idealment, també **només dels textos del 1931 al 2022**, que amb la pàgina no és viable. Si el passen, l'script no cal.

### Si diuen que no

- **[wordfreq](https://pypi.org/project/wordfreq/2.5.0)** (biblioteca de Python): freqüència per forma. Segons un README antic, les dades són CC BY-SA 4.0. Cal confirmar-ho i mirar si és compatible amb la llicència del diccionari.
- **[SUBTLEX-CAT](https://hs.as.uky.edu/bibcite/reference/18067)**: subtítols de televisió, 278 milions de paraules. No se n'ha trobat la llicència.

No s'ha comprovat quantes paraules del rimador cobreix cadascuna.

## 11. Més endavant: el rimador (no ho facis ara)

La idea és ordenar les rimes per freqüència dins de cada grup de síl·labes.

- **Nivell en lloc de xifra.** Del 0 al 15, en escala logarítmica: 0 és «sense dada», 1 és «0 ocurrències» i del 2 al 15, de menys a més freqüent.
- **Una columna nova**, `col_11`, per al diccionari base i per a cada apèndix, calculada a partir de `frequencies.txt` (es busca cada fila per forma, lema i codi). Tocaria `camins.py`, `columnes.py`, `internar.py`, `versions.py` i `js/script.js`. No pot ser un camp més de `diccionari.5.2.3.txt`, que n'ha de tenir set.
- **Cost**, mesurat amb freqüències simulades: entre un 8 i un 9 % més de baixada i menys d'1 MB de memòria. Ordenar, de 0,5 a 14 ms segons la rima (al Mac; falta provar-ho en un mòbil).
- **Biaix previsible:** són textos escrits des del 1832. Els arcaismes hi poden sortir inflats, i les formes dialectals com *cante*, infravalorades.
- Caldrà citar la font al web.

## 12. Ordre de treball

1. Jo demano els permisos a l'IEC.
2. Tu escrius l'script i el llançador, i els comproves sense connexió.
3. Jo faig una prova amb les paraules de l'apartat 9 i miro si les xifres quadren i quant triga.
4. Amb el permís de l'IEC, faig la consulta completa.
5. Els canvis al rimador, en una feina a part.
