# Encàrrec: freqüències del CTILC per al rimador

Aquest document és per a la IA que ha d'escriure el codi. Conté tot el que cal saber: no hi ha cap altra conversa per consultar.

**Què has de fer:** l'script, el llançador i les proves dels apartats 2 a 8. **No toquis el cercador ni les columnes del rimador**: això és una feina posterior, resumida a l'apartat 10 només perquè entenguis on va a parar el resultat.

**No facis cap cerca al CTILC mentre desenvolupes.** Les proves són sense connexió, i la prova real la faig jo.

## 1. Context

Rimador.cat és un cercador de rimes en català. Vull saber com de freqüent és cada paraula del seu diccionari, per poder ordenar les rimes més endavant. La font és el Corpus Textual Informatitzat de la Llengua Catalana (CTILC), de l'Institut d'Estudis Catalans: 126,6 milions d'ocurrències en textos del 1832 al 2022.

L'script l'executo jo al meu Mac, des del Terminal i sense cap IA pel mig. Sé programar en Python i vull un codi senzill.

### Decisions preses

| Decisió | Per què |
|---|---|
| Cercar per **forma**, no per lema | És el que necessita el rimador, i evita que els lemes del CTILC i els del diccionari no coincideixin (*abarrotada* pot ser d'*abarrotar* o d'*abarrotat*). |
| Cercar per **grups** («començada per»), no paraula per paraula | Unes 1.600 cerques en lloc de 624.775. |
| **Corpus sencer**, sense filtre d'any | La pàgina només filtra el total de la cerca, no el desglossament per forma. Amb filtre caldria una cerca per a cada forma trobada: unes 156.000 més, uns 9 dies. |
| **Una sola xifra per forma**, sense lema ni codi | N'hi ha prou per ordenar. El lema i el codi es desen igualment a la base de dades, per si més endavant calen. |
| **Només la biblioteca estàndard** de Python | No cal instal·lar res. |

## 2. Fitxers

| Fitxer | Què és |
|---|---|
| `diccionaris/python/consultar_ctilc.py` | l'script (nou) |
| `diccionaris/python/provar_ctilc.py` | les proves sense connexió (nou) |
| `consultar-ctilc.command` | el llançador, a l'arrel, al costat de `gulp-dev.command` (nou) |
| `diccionaris/ctilc/ctilc.sqlite` | les respostes desades (el crea l'script) |
| `diccionaris/ctilc/frequencies.txt` | el resultat (el crea l'script) |
| `.gitignore` | afegir-hi `diccionaris/ctilc/` |
| `diccionaris/README.md` | afegir-hi un apartat curt que expliqui l'eina |

**`diccionaris/ctilc/` ha de quedar fora del git.** El repositori és públic i encara no hi ha permís de l'IEC per publicar-ne les dades (apartat 9).

Convencions del repositori: tot en català (noms, comentaris, missatges i documentació). Els comentaris expliquen el perquè, no el què. Cada script comença amb una capçalera que diu què fa i com s'executa; mira `diccionaris/python/provar.py` com a model.

## 3. D'on surten les paraules

Les formes es llegeixen **del repositori a cada execució**. No hi ha d'haver cap llista ni cap xifra escrita al codi: si el diccionari canvia, n'hi ha d'haver prou de tornar a executar l'script.

Fes servir `diccionaris/python/camins.py`, que ja sap on és tot:

- Diccionari base: `camins.cami_columna(0)` (la forma) i `camins.cami_columna(2)` (el codi gramatical).
- Apèndix de cada dialecte: `camins.cami_apendix(codi, 0)` i `camins.cami_apendix(codi, 2)`, per a cada codi de `camins.dialectes_amb_apendix()`. Un dialecte nou hi entra tot sol.
- `camins.llegir_columna(cami)` torna la llista de valors. Les dues columnes van fila per fila; si no tenen la mateixa llargada, atura't i digues-ho.

**Es descarten** les files amb un codi que comença per:
- `NP`: noms propis. El CTILC els té en una altra consulta.
- `WN` i `WG`: infinitiu o gerundi amb pronoms (*absoldre-ho*, *beure'ns-els*). El CTILC separa el verb i el pronom, i sortirien a 0 sense ser-ho de debò.

Una forma que també surti amb un altre codi es conserva. La resta de formes amb guionet o apòstrof (*cinc-cents*, *abans-d'ahir*) també es consulten.

A 24-12-2026 en queden **678.736 formes**, que són **624.775 claus** (la forma en minúscules, sense accents ni ce trencada). Serveixen per comprovar el teu codi, no per escriure-les-hi.

## 4. Com funciona el cercador del CTILC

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

## 5. El pla de cerques

S'agrupen les claus pel començament, amb un màxim de 3.000 claus per grup i prefixos de dues lletres com a mínim:

```
planificar(claus, prefix):
    si només hi ha una clau                -> cerca coincident d'aquella clau
    si el prefix té 2 lletres o més,
       hi ha 3.000 claus o menys
       i el prefix no és a "partits"       -> cerca «començada per» el prefix
    si no:
       si el prefix és ell mateix una clau -> cerca coincident del prefix
       per a cada lletra següent           -> planificar(les claus que hi comencen, prefix + lletra)
```

Es comença amb totes les claus i el prefix buit, i el pla es recorre per ordre alfabètic. `partits` són els prefixos que el servidor no ha pogut respondre (apartat 6).

A 24-12-2026 surten **1.598 cerques**: 1.464 de «començada per» i 134 de coincidents. Són entre 3 i 4 hores, **estimades** a partir d'una desena de cerques reals (entre 3 i 21 s cadascuna, més la pausa).

### Què queda per fer

Una clau està **coberta** si ja hi ha desada una cerca «començada per» un prefix seu o una cerca coincident d'aquella mateixa clau.

El pla es calcula sempre amb **totes** les claus, i després se'n treuen les cerques que tenen totes les claus cobertes. Fes-ho en aquest ordre: si es planifiqués només amb les claus pendents, en reprendre-ho els grups sortirien diferents i es repetirien cerques.

D'aquí surten soles dues coses:

- **Reprendre:** en tornar a executar l'script, continua per la primera cerca que falta.
- **Diccionari canviat:** una paraula nova gairebé sempre comença per un prefix ja consultat, i la seva xifra ja és a la base. Només es pregunta el que no estigui cobert i es refà `frequencies.txt`, sovint sense connectar-se.

Per tornar-ho a consultar tot de zero (el corpus creix), s'esborra o es canvia de nom `ctilc.sqlite`. No cal cap opció.

## 6. L'execució

### Ordres

```bash
python3 diccionaris/python/consultar_ctilc.py              # prova: 20 cerques
python3 diccionaris/python/consultar_ctilc.py --completa   # totes les que falten
```

1. Llegir les formes i fer el pla.
2. Mostrar, **abans de connectar-se**: formes, cerques del pla, cerques ja fetes, cerques que falten i temps previst.
3. Amb `--completa`, demanar confirmació: «Tens el permís de l'IEC per fer la consulta completa? (s/n)». Només continua amb `s`.
4. Fer les cerques i desar cada resposta de seguida.
5. Escriure `frequencies.txt`. També quan s'atura a mitges o quan no hi havia cap cerca pendent.
6. Dir quantes formes tenen ocurrències, quantes són a 0 i quantes no s'han consultat.

**Les 20 de la prova** no són les 20 primeres: han d'estar repartides per tot el pla i incloure el grup amb més claus. Així el temps mitjà és representatiu i es veu si el servidor aguanta els grups grans. Queden desades i no es repeteixen.

### La base de dades

```sql
cerques(mena, text, data, total, durada, PRIMARY KEY (mena, text))
files(forma, lema, codi, ocurrencies, PRIMARY KEY (forma, lema, codi))
partits(prefix PRIMARY KEY)
```

- Cada resposta es desa en **una sola transacció**: la cerca i totes les seves files, o res.
- A `files`, `INSERT OR REPLACE`. Dues cerques poden tornar la mateixa fila, i sense aquesta clau es comptaria dues vegades.
- `durada` és el temps de la cerca amb la pausa inclosa. En surten el temps acumulat i el que queda.

### Comprovació de cada resposta

**La suma de les ocurrències de les files ha de ser igual al total de la pàgina.** Si no ho és, o si no es troba el total, la resposta és incompleta: no es desa i es tracta com un error.

### Errors

| Què passa | Què s'ha de fer |
|---|---|
| Temps d'espera esgotat (120 s), HTTP 500 o resposta incompleta | Pot ser que el grup sigui massa gran. Esperar 10 s i repetir. Si torna a fallar i és «començada per», afegir el prefix a `partits`, refer el pla i continuar. |
| Sense connexió o qualsevol altre error, també el cas anterior en una cerca coincident | Repetir després de 10, 30 i 90 s. Si continua fallant, la cerca queda pendent i es passa a la següent. |
| 3 cerques fallides seguides | Aturar-se, dir per què i com es reprèn. |
| HTTP 403 o 429 | Aturar-se a l'instant, sense repetir: el servidor ha dit que no. |

Una cerca fallida no es desa mai com a 0.

### Respecte pel servidor

- Una sola connexió, mai en paral·lel, i 1 segon de pausa entre cerques.
- Que no se'n puguin executar dues còpies alhora (dues finestres obertes): un bloqueig amb `fcntl.flock` sobre un fitxer de `diccionaris/ctilc/`.
- `User-Agent` amb un nom genèric d'eina: `consultar_ctilc/1.0`. Si existeix la variable d'entorn `CTILC_CONTACTE`, s'hi afegeix el que digui. La poso jo, si vull donar un contacte a l'IEC. L'script no ha de buscar cap dada personal pel seu compte ni tenir-ne cap d'escrita.

### Certificats

El Python d'aquest Mac (3.15, de python.org) no té certificats instal·lats i `urllib` falla amb `CERTIFICATE_VERIFY_FAILED`. Comprovat que funciona amb els del sistema:

```python
ssl.create_default_context(cafile="/etc/ssl/cert.pem")   # si el fitxer existeix; si no, sense cafile
```

**No desactivis mai la verificació.**

## 7. La pantalla i el llançador

### El progrés

Un bloc que es redibuixa al mateix lloc:

```
CTILC      [████████░░░░░░░░░░░░]  41,2 %
Cerques:   658 de 1.598 (en falten 940)
Paraules:  279.640 de 678.736 (en falten 399.096)
Temps:     portem 1 h 22 min · queden uns 1 h 57 min
Ara:       for- (de «for» a «fòrums»)
Ctrl+C per aturar. Es pot reprendre quan vulguis.
```

- **Cerques:** fetes i previstes. Compta tot el pla, no només la sessió d'ara: en reprendre-ho, la barra continua on era. Si es parteix un grup, el total puja.
- **Paraules:** formes del diccionari ja cobertes i les que falten.
- **Temps que portem:** la suma de les durades desades, de totes les sessions.
- **Temps que queda:** durada mitjana de les cerques desades × cerques que falten. Fins que no n'hi hagi cap, «calculant...».
- **Ara:** es consulta un grup, no una paraula sola. Per això es mostra el prefix i la primera i l'última paraula del grup.
- Durant una espera per error, la línia «Ara» diu què ha passat i quant falta per tornar-ho a provar.

Es redibuixa en començar i en acabar cada cerca. No facis cap fil a part per moure el rellotge. Amb codis ANSI n'hi ha prou. Si la sortida no és un terminal (`isatty`), escriu una línia per cerca.

### Aturar i reprendre

- **Ctrl+C** atura l'script net, sense traça d'error. La cerca que hi havia a mitges es descarta i serà la primera en reprendre-ho. S'escriu `frequencies.txt` i es diu quantes cerques falten i com es continua.
- Tancar la finestra, apagar l'ordinador o quedar-se sense xarxa no ha de fer perdre res més que la cerca en curs.

### `consultar-ctilc.command`

Doble clic des del Finder. Segueix el model de `bot/programador/programador.command` (moure's a la seva carpeta, el `PATH`, comprovar que hi ha `python3` i esperar Intro abans de tancar). A més:

- Un menú: `1` prova de 20 cerques, `2` execució completa o continuar-la.
- Executar l'script amb `caffeinate -i`, perquè el Mac no s'adormi a mitja execució.
- Amb Ctrl+C s'ha d'aturar l'script, però la finestra ha de quedar oberta amb el missatge final.
- Ha de tenir permís d'execució (`chmod +x`, i mode `100755` al git).

## 8. El resultat i les proves

### `frequencies.txt`

Text UTF-8, ordenat, una línia per forma:

```
forma$ocurrències
```

- La xifra és la suma de **totes les lectures** d'aquella grafia exacta. Els homògrafs la comparteixen: *dona* suma el nom i el verb.
- **0** vol dir que s'ha consultat i no hi és. **Si no s'ha consultat, la forma no hi surt.** Són coses diferents i no s'han de barrejar.
- S'escriu en un fitxer temporal i després es canvia de nom, perquè una aturada no el deixi a mitges.
- Farà uns 10 MB.

### Proves sense connexió

`provar_ctilc.py`, amb un diccionari de joguina en una carpeta temporal (la variable `RIMADOR_ARREL` canvia l'arrel que fa servir `camins.py`) i un servidor simulat que torni pàgines fetes amb el marcatge de l'apartat 4. No hi posis pàgines reals del CTILC. Ha de comprovar:

1. Es llegeixen les files, el total i la resposta buida.
2. Una resposta on la suma no quadra no es desa.
3. *força* i *forca* surten amb xifres diferents, i les lectures de *força* se sumen.
4. Els codis `NP`, `WN` i `WG` queden fora.
5. Cada clau queda coberta per una cerca i només una.
6. Aturat a mitges i reprès, fa només les cerques que faltaven i dona el mateix resultat que d'una tirada.
7. Una paraula nova amb un prefix ja consultat no provoca cap cerca i surt a `frequencies.txt`.
8. Un grup que falla dues vegades es parteix, i en reprendre-ho continua partit.
9. Amb un 403 s'atura a l'instant.
10. Una forma no consultada no surt a `frequencies.txt`.

Amb el diccionari de debò, i també sense connexió, comprova que el pla dona les xifres dels apartats 3 i 5, o les que toquin si el diccionari ha canviat.

### Valors reals per a la meva prova

Consultats el 24-12-2026. Poden pujar, perquè el corpus creix.

| `cadforma` | Condició | Total | Files |
|---|---|---|---|
| `força` | coincident | 37.520 | 12 |
| `cantaire` | coincident | 170 | 3 |
| `xyzqwk` | coincident | 0 | 0 |
| `forc` | començada per | 54.190 | 194 |
| `cinc-` | començada per | 1.303 | 10 |
| `refl` | començada per | 21.182 | 411 |
| `col·l` | començada per | 48.301 | 489 |
| `mus` | començada per | 47.046 | 638 |
| `ent` | començada per | 364.094 | 3.792 |

Dins de *força*, per grafia: *força* 36.741, *forca* 676, *forçà* 53, *fòrça* 48 i *fórca* 2.

## 9. Permís de l'IEC

**Encara no ha contestat.** Fins que no hi hagi permís, només la prova de 20 cerques.

Consultat el 22-12-2026:

- El web del CTILC no enllaça cap avís legal propi ni té `robots.txt`, i no diu res de consultes automàtiques.
- L'[avís legal general de l'IEC](https://www.iec.cat/legal/legal.asp) prohibeix les accions que sobrecarreguin el web i la reproducció o transformació no autoritzada de les obres. No fixa límits ni concreta si cobreix els subdominis.
- El [DIEC2](https://dlc.iec.cat/infolegal), que és un altre recurs, sí que prohibeix extreure i reutilitzar la base de dades sense autorització escrita.
- La llei protegeix les bases de dades contra l'extracció d'una part substancial, encara que cada dada sigui pública.

No és assessorament jurídic.

**Què cal demanar a dcc@iec.cat:**

1. Permís per a la consulta automàtica (unes 1.600 cerques, d'una en una).
2. Permís per **publicar les dades que en surtin** al web i al repositori, que són públics.
3. Si poden passar directament un fitxer amb les ocurrències per forma. Idealment, també **només dels textos del 1931 al 2022**, que amb la pàgina no és viable. Si el passen, l'script no cal.

### Si diuen que no

- **[wordfreq](https://pypi.org/project/wordfreq/2.5.0)** (biblioteca de Python): freqüència per forma. Segons un README antic, les dades són CC BY-SA 4.0. Cal confirmar-ho i mirar si és compatible amb la llicència del diccionari.
- **[SUBTLEX-CAT](https://hs.as.uky.edu/bibcite/reference/18067)**: subtítols de televisió, 278 milions de paraules. No se n'ha trobat la llicència.

No s'ha comprovat quantes paraules del rimador cobreix cadascuna.

## 10. Més endavant: el rimador (no ho facis ara)

La idea és ordenar les rimes per freqüència dins de cada grup de síl·labes.

- **Nivell en lloc de xifra.** Del 0 al 15, en escala logarítmica: 0 és «sense dada», 1 és «0 ocurrències» i del 2 al 15, de menys a més freqüent.
- **Una columna nova**, `col_11`, per al diccionari base i per a cada apèndix, calculada a partir de `frequencies.txt`. Tocaria `camins.py`, `columnes.py`, `internar.py`, `versions.py` i `js/script.js`. No pot ser un camp més de `diccionari.5.2.3.txt`, que n'ha de tenir set.
- **Cost**, mesurat amb freqüències simulades: entre un 8 i un 9 % més de baixada i menys d'1 MB de memòria. Ordenar, de 0,5 a 14 ms segons la rima (al Mac; falta provar-ho en un mòbil).
- **Biaix previsible:** són textos escrits des del 1832. Els arcaismes hi poden sortir inflats, i les formes dialectals com *cante*, infravalorades.
- Caldrà citar la font al web.

## 11. Ordre de treball

1. Jo demano els permisos a l'IEC.
2. Tu escrius l'script, el llançador i les proves, i les passes sense connexió.
3. Jo faig la prova de 20 cerques i en revisem els resultats: si els valors quadren, quant triga i si el servidor aguanta els grups grans.
4. Amb el permís de l'IEC, faig l'execució completa.
5. Els canvis al rimador, en una feina a part.
