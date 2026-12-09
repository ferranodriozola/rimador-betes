# Pla: més varietat als beats del Freestyle

Document de treball (no cal publicar-lo). A la primera part hi ha el diagnòstic i el pla; a la segona, el prompt per executar-lo en una sessió nova de Claude Code.

## Diagnòstic (mesurat el 9-12-2026)

Amb 1.000 llavors per estil, la llavor només canvia:

- la tonalitat: de 6 a 8 opcions, que l'oïda sent com el mateix beat transposat;
- la progressió: de 3 a 4 opcions fixes;
- el motiu de la lead;
- el microtiming i les velocitats: uns pocs mil·lisegons.

En canvi, no canvia:

- **L'arrencada.** A `beat-compose.js`, `gen = { groove: 0, comp: 0, bass: 0, figure: 0, arp: 0, … }`, o sigui que tota sessió comença amb el primer groove, el primer ritme d'acords i la primera línia de baix. Al boom bap, als 8 primers compassos de 300 llavors, hi ha 1 ritme d'acords, 2 de baix i 4 de bombo (i el bombo només difereix al fill).
- **Els sons.** Cada part té un sol instrument; l'única excepció són els acords del boom bap, que trien entre piano i epiano. `jitterParams` només mou la bateria un ±0,8-5 %.
- **Les parts que sonen.** Les decideix `SECTIONS`, i són iguals a cada sessió.
- **Les mutacions.** Cada 8 compassos en canvia una de sola, sempre al següent de la llista (+1).

## Abast

| punt | què | fitxers |
|---|---|---|
| 1 | La llavor tria el punt de partida: groove, ritme d'acords, baix, figura, arpegi | `beat-compose.js` |
| 6 | Més línies de baix a tots els estils | `beat-styles.js`, `beat-compose.js` (trap i drill) |
| 5 | La llavor decideix quines parts sonen i com es toquen els acords | `beat-compose.js`, `beat-styles.js` |
| 2 | Més d'un instrument per part, amb sons nous | `beat-synth.js`, `beat-engine.js`, `beat-styles.js` |
| — | Verificació, eines d'audició i documentació | `beat-test.html`, `README.md`, `docs/beat-research.md` |

Fora d'abast: el punt 3 (timbre per sessió), el punt 4 (progressions generades) i el problema del `gulpfile.js` i el `freestyle.min.css`.

## Pla

Ordre: 1 → 6 → 5 → 2. Els punts toquen els mateixos fitxers, o sigui que es fan un darrere l'altre. Sense commits: els fa l'usuari.

### Punt 1: punt de partida triat per la llavor

- Un generador nou, `rngFor('inici')`, tria l'índex inicial de `groove`, `comp`, `bass`, `figure` i `arp`. És un generador nou perquè no es desplaci cap dels que ja hi ha.
- Les mutacions continuen igual (+1 des d'on s'ha començat).
- Si el punt 6 introdueix compatibilitats entre baix i groove, primer es tria el groove i després el baix entre els compatibles.
- `info` ha de dir per on s'ha començat, perquè `beat-test.html` ho pugui ensenyar.

### Punt 6: més línies de baix

- **Estils amb `kind: 'pattern'`** (boom bap, hardcore, jazz rap, G-funk, dembow, old school): de 3 a 4 línies noves per estil, fins a 6 o 7 en total. Han de ser fidels al gènere:
  - boom bap: fonamental, setena i quinta, lligades al bombo;
  - G-funk: lliscaments amb majúscules;
  - dembow: el baix del reggaeton;
  - jazz rap: contrabaix espaiat;
  - old school: vuitenes.
- **Trap i drill (`kind: 'follow'`)**: `figure` és una sola llista. Ha de passar a `figures`, una llista de llistes amb 4-5 figures per estil, i la llavor tria quina (punt 1). La mutació `figure` pot canviar de figura o desplaçar-la.
- **Compatibilitat amb el bombo.** Una entrada de `patterns` pot ser un text (encaixa amb tots els grooves) o `{ text, grooves: [índexs] }`. Si cal, la mutació de groove salta al baix compatible més proper.
- Cada línia nova porta `[J]` o la font de `docs/beat-research.md`.

### Punt 5: quines parts sonen, i com

- Un generador `rngFor('arranjament')` decideix un perfil per a tota la sessió:
  - **Parts opcionals.** Al nivell de l'estil, `arrangement.optional = { lead: p, pad: p, counter: p }` dona la probabilitat que cada part no soni en tota la sessió. Valors `[J]` per estil.
  - **Regles.** Mai alhora sense lead i sense counter: la tornada ha de pujar. Si no hi ha lead, el counter entra a les tornades. Mai sense res harmònic.
  - **Com es toquen els acords** (si no són `sustained`): `block` (els `rhythms` d'ara) o arpegiats. L'estil defineix `parts.chords.arps`, una llista de patrons amb el format de l'arpegi (`0-9` nota de l'acord, `.` silenci, i potser `-` per allargar): amunt, avall, amunt-avall, Alberti (0-2-1-2), trencat (0-2-1-3), amb octava, en corxeres i en semicorxeres. `parts.chords.arpProb` dona la probabilitat d'arpegiar. Cal generalitzar `arp()` perquè serveixi per a qualsevol part.
  - **Counter.** Si l'estil en defineix tots dos (`rhythms` i `patterns`), la llavor tria si fa `answer` o `arp`.
- `info.arrangement` ha de dir què ha sortit.
- **Volum.** Sense parts, la sessió pot sonar més fluixa. Es mesura, i si alguna combinació s'allunya més de 1 LU de -14 LUFS, es compensa.

### Punt 2: instruments nous i tria per part

- El motor ja tria un element de `inst: [ … ]` amb `rngFor('part:<nom>')`. Falta un camp `gain` (en dB, per defecte 0) per a cada opció, que el motor apliqui al nivell de les notes d'aquella part (i també a la lead `mono`). Cal perquè les notes es normalitzen per pic, no per volum percebut.
- **Fase A, presets amb els sintetitzadors d'ara** (només dades):
  - variants de `piano` (`bright`, `length`) i de `epiano` (`tine`, `body`);
  - els quatre models de `bell`;
  - `pluck`;
  - `subtractive` (`square`, `cutoff`, `envAmount`);
  - els perfils de `pad` (`strings`, `warm`, `glass`, `choir`);
  - per al baix: `upright`, `sub`, `bass808` i `subtractive`.
- **Fase B, 3 o 4 sintetitzadors nous** a `beat-synth.js` (funció i entrada a `INSTRUMENTS` o `CAMPANES`), per exemple:
  - `organ`: additiu de tirants, amb clic de tecla;
  - `flute` o `whistle`: sinus, alè de soroll i vibrato dins del buffer. Va bé per al G-funk i el jazz rap;
  - `marimba` i `glock`: com a entrades noves de `CAMPANES`;
  - `brass`: stab subtractiu amb envolupant ràpida.

  Cada un ha de dir d'on surt, a `docs/beat-research.md`.
- **Per estil**, de 2 a 4 opcions coherents per a acords, pad, baix, lead i counter.
- **Rendiment.** Només es renderitza l'opció triada. El `renderMs` d'una sessió ha de quedar dins del marge d'ara (50-160 ms en un ordinador, a trossets durant el compte enrere).

### Verificació

1. **Varietat.** Un script de Node fora del repo importa `beat-compose.js` i `beat-styles.js` (Node ja accepta els `?v=dev`) i, per a cada estil i 1.000 llavors, compta les combinacions d'arrencada i les empremtes dels 8 primers compassos per part. Ara surt 1 ritme d'acords i 2 de baix; ha de sortir, com a mínim, tantes variants com opcions hi hagi a la llista.
2. **Determinisme.** La mateixa llavor ha de donar els mateixos esdeveniments en 64 compassos, en dues execucions.
3. **Nivells.** El botó de mesurar de `beat-test.html` ha de renderitzar diverses llavors per estil (per exemple, 8) i donar el mínim i el màxim de LUFS, el pic i el `renderMs`. Objectiu: -14 ±1 LUFS, pic ≤ -1 dBFS. Si no hi arriba, es toquen `trim` o `gain`.
4. **Audició.** `beat-test.html` ha d'ensenyar les tries de la sessió: inici, instruments i arranjament. L'escolta la fa una persona.
5. **La pàgina.** A `freestyle/` amb el beat encès: començar, pausar, continuar, següent, aturar i "Una altra", sense errors a la consola.

---

## Prompt per a la sessió nova

```text
Treballa al repo rimador-betes, carpeta freestyle/. Llegeix primer
freestyle/README.md (secció "El beat"), la capçalera de freestyle/js/beat-styles.js
(format dels patrons) i freestyle/docs/pla-varietat-beats.md, que té el diagnòstic i
el pla complet. Objectiu: que dues sessions del mateix estil amb llavors diferents
sonin clarament diferents, sense perdre el caràcter de l'estil.

NO FACIS CAP COMMIT, ni git add, ni branques, ni push: deixa els canvis al
arbre de treball, que els commits els faig jo. Fes els punts en aquest ordre:

1. Punt 1 (beat-compose.js): un generador nou rngFor('inici') tria l'índex inicial
   de groove, comp, bass, figure i arp. Les mutacions continuen igual (+1). Exposa
   les tries a info.

2. Punt 6 (beat-styles.js, beat-compose.js): 3-4 línies de baix noves per a cada
   estil amb kind 'pattern', fidels al gènere i amb [J] o font. A trap i drill,
   passa `figure` a `figures` (llista de llistes, 4-5 per estil), triada per la
   llavor. Admet que una entrada de `patterns` sigui { text, grooves: [...] } per
   lligar-la als grooves amb què encaixa, i fes que la tria inicial i la mutació de
   groove ho respectin.

3. Punt 5 (beat-compose.js, beat-styles.js): un generador rngFor('arranjament')
   decideix per a tota la sessió:
   - quines parts opcionals no sonen (arrangement.optional = { lead, pad, counter }
     amb probabilitats [J] per estil). Mai sense lead i sense counter alhora; si no
     hi ha lead, el counter entra a les tornades;
   - si els acords no sustained es toquen en bloc o arpegiats, amb
     parts.chords.arps (patrons amunt, avall, amunt-avall, Alberti, trencat, amb
     octava, corxeres o semicorxeres) i parts.chords.arpProb. Generalitza arp() per
     a qualsevol part;
   - si el counter fa answer o arp, quan l'estil té tots dos.
   Exposa-ho a info.arrangement.

4. Punt 2 (beat-synth.js, beat-engine.js, beat-styles.js): el motor ja tria un
   element de inst: [...]. Afegeix un camp `gain` (dB, per defecte 0) per opció,
   aplicat al nivell de les notes de la part (també a la lead mono). Després:
   (A) presets nous amb els sintetitzadors d'ara; (B) 3-4 sintetitzadors nous
   (organ additiu, flute/whistle, marimba i glock a CAMPANES, brass stab), amb la
   font a docs/beat-research.md. De 2 a 4 opcions coherents per part i estil. El
   renderMs ha de quedar dins dels 50-160 ms d'ara en un ordinador.

5. Eines i documentació: beat-test.html ha d'ensenyar les tries de la sessió
   (inici, instruments, arranjament), i el botó de mesurar ha de renderitzar 8
   llavors per estil i donar el mínim i el màxim de LUFS, el pic i el renderMs.
   Actualitza la secció "El beat" del README i docs/beat-research.md.

Convencions: els comentaris del JS van en català sense accents, com els que hi ha.
La mateixa llavor ha de donar sempre el mateix beat; per això cada decisió nova va
amb el seu rngFor(etiqueta) nou, i no tiris de cap generador existent. No afegeixis
dependències. No toquis gulpfile.js ni deploy.yml.

Verificació, en acabar cada punt i al final:
- Un script de Node fora del repo (al scratchpad) que importi beat-compose.js i
  beat-styles.js i, per a cada estil i 1.000 llavors, compti les arrencades
  diferents i les empremtes dels 8 primers compassos per part (bateria, baix,
  ritme d'acords). Abans del canvi, el boom bap en dona 1 de ritme d'acords i 2
  de baix; després n'hi ha d'haver almenys tantes com opcions a cada llista.
- Determinisme: la mateixa llavor, dues execucions, mateixos esdeveniments en
  64 compassos.
- beat-test.html servit en local (python3 -m http.server a l'arrel del repo,
  port 8765): mesura tots els estils. Objectiu: -14 ±1 LUFS en totes les llavors,
  pic ≤ -1 dBFS. Si no, ajusta trim o gain.
- freestyle/ amb el beat encès: començar, pausar, continuar, següent, aturar i
  "Una altra", sense errors a la consola. Sense node_modules no hi ha dist/, i la
  pàgina surt sense estils i amb dos 404 de dist/js: no és cap error del canvi.
Al final, resumeix per estil quantes opcions hi ha ara de cada cosa, els nivells
mesurats i el que no s'ha pogut verificar. L'escolta la farà una persona.
Recorda: cap commit ni cap ordre de git que modifiqui el repo.
```
