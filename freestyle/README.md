# El Freestyle

`rimador.cat/freestyle/`, que **no és un joc**: és un generador de paraules per a
qui fa freestyle. Cada X segons en surt una de nova en gran, amb la caixa groga de la
partida, i a sota quantes paraules hi rimen. No hi ha cap camp de text, ni punts, ni
classificació. **Encara no surt al menú** (ni al del lloc ni a la portada del joc),
però sí al `sitemap.xml` i es pot indexar. Opcionalment, hi sona un beat generat en
directe (vegeu [El beat](#el-beat)).

## On és cada cosa

```
freestyle/
  index.html            les tres pantalles (ajustos, generador i final)
  beat-test.html        audició dels beats, per a desenvolupament. No hi enllaça res
  css/freestyle.scss    el que és només seu; el gulp en fa dist/css/freestyle.min.css
  js/
    freestyle.js        la pàgina: ajustos, sessió i pintar
    beat-engine.js      la barreja en viu, el planificador i el control de sessió
    beat-compose.js     la música: harmonia, melodies, forma i groove
    beat-synth.js       els sons, mostra a mostra (sense Web Audio)
    beat-styles.js      els vuit estils, com a dades
    beat-measure.js     pic, RMS i LUFS, només per a beat-test.html
  docs/
    beat-research.md    les fonts i d'on surt cada paràmetre
```

**Es recolza en el joc.** El full `dist/css/joc.min.css`, els mòduls de
`joc/js/` i les dades de `joc/dades/` es fan servir tal com són. Perquè les dades es
trobin des d'aquí, `joc/js/dades.js` les demana **relatives al mòdul**
(`new URL('../dades/', import.meta.url)`) i no pas a la pàgina.

**El `?v=`.** El deploy reescriu el de `joc/js` i `freestyle/js` alhora, i això no
és opcional: si `freestyle.js` demanés `dades.js` amb un altre `?v=` que els mòduls
del joc, el navegador en carregaria dues còpies.

**L'adreça vella.** `freestyle_beta.html`, a l'arrel, només redirigeix aquí i
conserva el `?d=`, perquè no es trenquin els enllaços.

## La pàgina

Abans de començar es tria:

| ajust | marge | per defecte |
|---|---|---|
| Segons per paraula | 2 a 120 | 15 |
| Paraules | 1 a 200, o **sense límit** | 6 |
| Rima | assonant o consonant | consonant |
| Quines paraules | agudes, planes, esdrúixoles | consonant: totes tres · assonant: agudes i planes |
| Quantes rimes | d'1 fins on vulguis, o sense màxim | consonant: de 50 a 1.000 · assonant: de 100 a 5.000 |
| Generar beat | apagat o encès, amb estil i BPM | apagat |

La pantalla diu **quant durarà** (paraules × segons) i quantes paraules hi ha amb
aquells filtres, com el recompte del personalitzat. Els ajustos es recorden en el
navegador (`localStorage['rimador.joc.freestyle.v3']`).

Durant la sessió, el marcador du **dos rellotges**: quants segons falten perquè
canviï la paraula (el mateix que diu la barra) i quanta estona fa que
improvises, sense les pauses. No hi ha cap compte enrere de la sessió sencera, a
posta: mentre rimes, el que importa és la paraula d'ara. La capçalera diu
**Freestyle del Rimador.cat** i la marca torna als ajustos.

Hi ha **Pausa** (amaga la paraula i la terminació), **Següent** i **Atura**, i
també l'espai i la fletxa →. Si la pestanya s'amaga, es posa en pausa
sola, i al mòbil es demana que la pantalla no s'apagui (Wake Lock API, on n'hi
ha). Al final surt quantes paraules han sortit i en quanta estona, i la llista
de paraules, cadascuna amb un enllaç al cercador amb totes les seves rimes.

La terminació fonètica (`\ɛsə\`) va en **pes normal**, com al joc: la lletra
fonètica del lloc només en té aquest pes, i en negreta les lletres llatines
sortien gruixudes al costat de les fonètiques primes.

**Les paraules surten amb el codi del personalitzat**: els filtres són els de
`opcionsDeRima` i la tira la fa `rondesPersonalitzades`, amb una llavor nova a
cada sessió. O sigui que **no es repeteix cap rima** fins que s'han fet servir
totes les que permeten els filtres. Sense límit, es demanen per tandes de 200
amb la mateixa signatura, i la roda continua d'una tanda a l'altra.

> **Quantes rimes, aquí, no compta la paraula mateixa.** L'índex compta les
> paraules de cada secció, ella inclosa, i el personalitzat filtra amb aquest
> número; el freestyle desplaça la finestra un lloc perquè el número de sota la
> paraula (que és el `rimesPossibles` de la partida, sense ella) quedi dins del
> mínim i el màxim que has triat.

## El beat

Amb **Generar beat** marcat, la sessió sona amb un beat sintetitzat al moment al
navegador, sense cap mostra ni fitxer d'àudio: tot surt de `beat-synth.js`. Les
paraules no en saben res: el beat va al seu BPM, i el temps de cada paraula és el de
sempre. **Sense marcar, la pàgina és la de sempre** i el motor ni es baixa: només
`beat-styles.js`, que fa falta per pintar les opcions.

| estil | BPM | marge | swing |
|---|---|---|---|
| Boom bap | 92 | 82 a 104 | 58 %, hats 60 % |
| Hardcore | 90 | 80 a 100 | 54 % |
| Jazz rap | 76 | 62 a 90 | "borratxo" |
| Trap | 140 | 120 a 170 | recte |
| Drill | 142 | 136 a 150 | recte |
| G-funk | 94 | 88 a 102 | 56 % |
| Dembow | 98 | 86 a 128 | recte |
| Old school | 104 | 92 a 120 | 52 % |

Durant la sessió, cada cosa de la pàgina fa el que toca: **Comença** crea o reprèn
l'`AudioContext` dins del clic (fora d'un gest, el navegador el deixaria mut) i el beat
arrenca amb el compte enrere, perquè quan surti la primera paraula ja s'hi sigui a
dins. La **pausa** atura el rellotge d'àudio, o sigui que torna exactament on era.
**Saltar** només toca les paraules. En **acabar**, un últim cop al temps següent i la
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
- **Escoltar-lo**: `freestyle/beat-test.html` deixa triar estil, BPM i llavor, i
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
