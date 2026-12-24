# El Freestyle

`rimador.cat/freestyle/`, que **no és un joc**: és un generador de paraules per a
qui fa freestyle. Cada X segons en surt una de nova en gran, amb la caixa groga de la
partida, i a sota quantes paraules hi rimen. No hi ha cap camp de text, ni punts, ni classificació. Surt al menú del lloc (`js/menu.js`), però no a la portada del joc;
és al `sitemap.xml` i es pot indexar. Opcionalment, hi sona un beat generat en
directe (vegeu [El beat](#el-beat)).

## On és cada cosa

```
freestyle/
  index.html            les tres pantalles (ajustos, generador i final)
  beat-test.html        audició dels beats, per a desenvolupament. No hi enllaça res
  css/freestyle.scss    el que és només seu; el gulp en fa dist/css/freestyle.min.css
  js/
    freestyle.js        la pàgina: ajustos, sessió i pintar
    paraules.js         baixa les paraules i en filtra les que poden sortir
    torns.js            de qui és cada paraula, amb més d'un raper
    beat-engine.js      la barreja en viu, el planificador i el control de sessió
    beat-compose.js     la música: harmonia, melodies, forma i groove
    beat-synth.js       els sons, mostra a mostra (sense Web Audio)
    beat-styles.js      els vuit estils, com a dades, i les tres famílies que en fan
    beat-measure.js     pic, RMS i LUFS, només per a beat-test.html
  dades/                paraules.json. És fora del git (vegeu Les paraules)
  eines/
    generar_paraules.py el fa, a partir de les freqüències del CTILC
  proves/               node --test "freestyle/proves/*.test.mjs"
  docs/
    beat-research.md    les fonts i d'on surt cada paràmetre
```

**Es recolza en el joc.** El full `dist/css/joc.min.css` i alguns mòduls de
`joc/js/` (`ui.js`, `bosses.js`, `motor.js` i `personalitzat.js`) es fan servir tal com
són. Les dades de `joc/dades/`, no.

**El `?v=`.** El deploy reescriu el de `joc/js` i `freestyle/js` alhora, i això no
és opcional: si `freestyle.js` demanés `ui.js` amb un altre `?v=` que els mòduls
del joc, el navegador en carregaria dues còpies.

**L'adreça vella.** `freestyle_beta.html`, a l'arrel, només redirigeix aquí i
conserva el `?d=`, perquè no es trenquin els enllaços.

## La pàgina

Abans de començar es tria:

| ajust | marge | per defecte |
|---|---|---|
| Quants rapers | 1 a 8 | 1 |
| Paraules per torn | 1 a 20, amb 2 rapers o més | 1 |
| Segons per paraula | 2 a 120 | 15 |
| Paraules (**per raper**, si n'hi ha més d'un) | 1 a 200, o **sense límit** | 6 |
| Com de conegudes | de 0 a 100 % de paraules poc conegudes, de 5 en 5 | 0 % |
| Quines paraules | agudes, planes, esdrúixoles: una o més | totes tres |
| Generar beat | apagat o encès, amb estil i BPM (buit: aleatori) | apagat |

La pantalla diu **quant durarà** (paraules × segons) i quantes paraules hi ha amb
aquells filtres. Els ajustos es recorden en el
navegador (`localStorage['rimador.joc.freestyle.v4']`).

**Els torns.** Amb més d'un raper, damunt de la paraula hi ha una fila amb tots
(«Raper 1», «Raper 2»…) i el que rapeja destacat, ja des del compte enrere. Cada raper té un
color (`data-color`, a `freestyle.scss`), i tota la pàgina es pinta del color de qui
té el micro, perquè el canvi es vegi de lluny. El primer sempre és el rosa, i els
altres es reparteixen a sorts quan es prem «Comença»; amb «Una altra», cadascú
conserva el seu. «Paraules per torn»
diu quantes en fa cadascú abans de passar el micro. Tothom en fa les mateixes: si
les paraules per raper no són múltiple de les del torn, l'última volta és més curta
per a tots (5 per raper en torns de 2 són voltes de 2, 2 i 1). El marcador compta
el total de la sessió. Amb un sol raper no surt res de tot això.

Durant la sessió, el marcador du **dos rellotges**: quants segons falten perquè
canviï la paraula (el mateix que diu la barra) i quanta estona fa que
improvises, sense les pauses. No hi ha cap compte enrere de la sessió sencera, a
posta: mentre rimes, el que importa és la paraula d'ara. La capçalera diu
**Freestyle del Rimador.cat** i la marca torna als ajustos.

Hi ha **Pausa** (amaga la paraula i les rimes; també amb l'espai) i **Atura**.
No es pot saltar cap paraula, a posta: només canvia quan s'acaba el temps. Si la
pestanya s'amaga, es posa en pausa sola, i al mòbil es demana que la pantalla no
s'apagui (Wake Lock API, on n'hi ha). Al final surt quantes paraules han sortit i en
quanta estona, i la llista de paraules, cadascuna amb un enllaç al cercador amb
totes les seves rimes, en el dialecte que hi tingui triat cadascú.

## Les paraules

Surten **per freqüència, i no per rimes**. Per això no es demana ni el dialecte ni si la
rima és assonant o consonant. Són els noms i els adjectius del diccionari, en dos grups segons quantes
vegades surt el seu lema al CTILC, el corpus de l'IEC:

| grup | ocurrències del lema | exemples |
|---|---|---|
| Conegudes | 380 o més (3 per milió) | carrer, etiqueta, brusa |
| Poc conegudes | menys de 380 | daguerreotip, adalil, hirsut |

Compta el lema i no la forma perquè «arrencades» surt poc, però la coneix tothom. Si la
forma mateixa no arriba a 13 ocurrències, no surt mai. Els llindars són `CONEGUDA` i
`MINIM`, a `eines/generar_paraules.py`, i la capçalera explica quines paraules hi entren i
per què.

```bash
python3 freestyle/eines/generar_paraules.py
```

Cal tornar-lo a executar quan canvia `diccionaris/ctilc/frequencies.txt` o el diccionari.
El **lliscador** diu quin percentatge de la sessió han de ser poc conegudes, i es compleix
arrodonit a paraules senceres: de sis, un 10 % n'és una i un 5 %, cap. Sense límit, es
reparteix de cent en cent. L'ordre és a l'atzar, i de cada grup no es repeteix cap paraula
fins que han sortit totes. No es mira que dues de seguides no rimin entre elles.

**Quantes hi rimen.** Sota la paraula hi surt «Hi ha 45 paraules que rimen amb \\aðə\\»,
sempre en consonant i en central. El número és del diccionari i l'apèndix, comptat com al
joc: cada paraula un sol cop, amb els verbs i sense els noms propis, i sense la que surt a
la pantalla. El calcula `generar_paraules.py`. No fa de filtre: gairebé dues de cada cent
paraules no rimen amb cap altra, i llavors diu «No hi ha cap paraula que rimi amb…».

> ⚠️ **`freestyle/dades/` és fora del git**, perquè surt de les dades de l'IEC i cal el seu
> permís per publicar-les (vegeu `diccionaris/README.md`). Al navegador només hi arriba el
> grup de cada paraula, mai la xifra. **Mentre no hi sigui, el Freestyle publicat no pot
> donar cap paraula**: no despleguis aquests canvis abans de tenir el permís i de treure
> `freestyle/dades/` del `.gitignore`.

## El beat

Amb **Generar beat** marcat, la sessió sona amb un beat sintetitzat al moment al
navegador, sense cap mostra ni fitxer d'àudio: tot surt de `beat-synth.js`. Les
paraules no en saben res: el beat va al seu BPM, i el temps de cada paraula és el de
sempre. **Sense marcar, la pàgina és la de sempre** i el motor ni es baixa: només
`beat-styles.js`, que fa falta per pintar les opcions.

A la pàgina es tria una **família**, i cada sessió fa sonar un dels seus estils, a
l'atzar i sense repetir el de la sessió d'abans:

| família | marge | estils |
|---|---|---|
| Boom bap | 62 a 104 | Clàssic, Hardcore, Jazz rap |
| Trap | 120 a 170 | Clàssic, Drill |
| Festa | 86 a 128 | G-funk, Old school, Dembow |

Amb el BPM buit, a cada sessió és un d'aleatori dins del marge de l'estil. Si en tries un, només poden sonar els estils que hi
arriben: a 70, de la família Boom bap, només el Jazz rap. Les famílies són a `FAMILIES`,
al final de `beat-styles.js`; el motor no en sap res i només coneix els estils:

| estil | BPM a `beat-test.html` | marge | swing |
|---|---|---|---|
| Boom bap · Clàssic | 92 | 82 a 104 | 58 %, hats 60 % |
| Boom bap · Hardcore | 90 | 80 a 100 | 54 % |
| Boom bap · Jazz rap | 76 | 62 a 90 | "borratxo" |
| Trap · Clàssic | 140 | 120 a 170 | recte |
| Trap · Drill | 142 | 136 a 150 | recte |
| Festa · G-funk | 94 | 88 a 102 | 56 % |
| Festa · Old school | 104 | 92 a 120 | 52 % |
| Festa · Dembow | 98 | 86 a 128 | recte |

Durant la sessió, cada cosa de la pàgina fa el que toca: **Comença** crea o reprèn
l'`AudioContext` dins del clic (fora d'un gest, el navegador el deixaria mut) i el beat
arrenca amb el compte enrere, perquè quan surti la primera paraula ja s'hi sigui a
dins. La **pausa** atura el rellotge d'àudio, o sigui que torna exactament on era.
En **acabar**, un últim cop al temps següent i la
cua que s'apaga. A cada sessió, una llavor nova, que surt a la consola en nivell
`debug`: la mateixa llavor dona exactament el mateix beat.

### Què canvia d'una sessió a l'altra

Dues sessions del mateix estil han de sonar diferents sense deixar de ser l'estil. A
part de la tonalitat i les progressions, la llavor decideix, una vegada per sessió:

- **Per on comença**: el groove, el ritme d'acords, la línia de baix (a trap i drill,
  la figura de l'808) i l'arpegi. Després, cada bloc de 8 compassos en canvia una
  sola cosa, la següent de la llista. Hi ha línies de baix lligades als bombos d'un
  groove: només sonen amb aquell groove, i si el groove canvia, el baix salta a la
  següent que hi encaixa.
- **Quines parts no sonen**: el lead, el pad o el contracant poden faltar tota la
  sessió (`arrangement.optional`). Mai falten alhora el lead i el contracant, i si no
  hi ha lead, el contracant entra a les tornades. A trap, drill i G-funk el lead no
  falta mai, perquè n'és la identitat.
- **Com es toquen els acords**: en bloc o arpegiats (`chords.arps`, `chords.arpProb`),
  i si el contracant respon a la melodia o arpegia.
- **Amb quin so**: cada part tria entre 2 i 4 instruments (`inst: [...]`). Cada opció
  porta el seu `gain` en dB, perquè les notes es normalitzen per pic, i dos sons amb
  el mateix pic no sonen igual de forts.

Cada decisió té el seu generador (`rngFor('inici')`, `rngFor('arranjament')`,
`rngFor('part:chords')`…), de manera que afegir-ne una no canvia les altres.

### Per tocar-lo

- **Afinar un estil** és tocar `beat-styles.js` i prou. Els patrons són text llegible,
  i el format és a dalt del fitxer. Les etiquetes `[n]` remeten a les fonts de
  `docs/beat-research.md`, i `[J]` vol dir que el número és de judici, no de cap font:
  és el primer que cal tocar si un estil no sona bé.
- **Escoltar-lo**: `freestyle/beat-test.html` deixa triar un estil concret (agrupats per família),
  BPM i llavor. Amb l'opció «Aleatori» de cada família, cada Play fa sonar un dels seus
  estils, sense repetir el d'abans, i amb el BPM buit també és a l'atzar. La pàgina
  ensenya què ha triat la llavor: l'inici, els instruments i l'arranjament. El botó de
  mesurar renderitza 8 llavors de cada estil fins a la primera tornada, pel graf de
  veritat, i en dona el LUFS mínim i màxim, el pic i el `renderMs`.
- **Si canvies un `levels`, un `gain` o la barreja, torna a mesurar.** El `trim` de cada
  estil és el que els iguala de volum, i el `DynamicsCompressorNode` aplica el seu
  propi guany, o sigui que el resultat no es pot deduir: s'ha de mesurar. L'objectiu
  és -14 ±1 LUFS amb totes les llavors i el pic per sota de -1 dBFS.

### Per què està fet així

- **Tot es renderitza a buffers un cop per sessió**, també el piano i les cordes. Una
  nota en viu és una font i un guany, que és el que permet fer-ho anar en un mòbil, i
  renderitzar-ho costa uns 50-160 ms a l'ordinador, a trossets i durant el compte
  enrere. L'únic instrument de debò en viu és la lead del G-funk, que ha de lliscar.
- **JS pla i no `OfflineAudioContext`** per als sons: vegeu el final de
  `docs/beat-research.md`.
- **El temporitzador només desperta**: el rellotge és el de l'àudio. Cada 25 ms es
  planifica el que cau dins dels 100 ms següents.
- **El microtiming no és aleatori.** Es tria una vegada per sessió i es repeteix a cada
  compàs, perquè és la repetició el que el fa sonar deliberat.
- **Només hi pot haver un beat viu**: `createBeat` mata l'anterior, passi el que passi.

> **Provar-ho en local:** `npx gulp dev` i prou (vegeu el `README.md` de l'arrel). La
> pàgina és a `http://localhost:8765/freestyle/`, i l'audició a
> `http://localhost:8765/freestyle/beat-test.html`.
>
> Si la pestanya deixa de veure's, la sessió es posa en pausa, i el beat amb ella: és a
> posta, no pas un error.
