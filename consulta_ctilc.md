# Encàrrec: script per obtenir freqüències del CTILC

## 1. Què vull

Un script de Python que jo executaré al meu ordinador (sense cap IA pel mig). Ha de llegir una llista meva d'unes 500.000 entrades, consultar el Corpus Textual Informatitzat de la Llengua Catalana (CTILC, de l'Institut d'Estudis Catalans) i desar en un fitxer quantes vegades hi surt cada paraula.

Cada entrada de la llista té **forma, lema i codi gramatical**.

Sé programar en Python. Vull un script senzill, d'un sol fitxer, amb les mínimes dependències.

**Abans d'escriure codi, demana'm:**
1. 10 o 20 línies reals de la llista (separador, codificació, sistema de codis).
2. Si l'IEC ja m'ha donat permís i amb quines condicions (apartat 3).

## 2. És viable?

Sí, però **no fent una cerca per paraula**. El temps el marca el servidor i retallar la pàgina de resultats gairebé no l'escurça. El que compta és fer menys cerques.

| Estratègia | Cerques | Durada aproximada |
|---|---|---|
| Una per forma | 500.000 | unes dues setmanes |
| Una per lema | 171.000 | uns 5 dies |
| **Una per grup de lemes que comencen igual** | **4.400** | **4 o 5 hores** |

Com s'han calculat:
- Inclouen 1 segon de pausa entre cerques i van d'una en una.
- El nombre de lemes surt d'un diccionari ortogràfic català (171.345 lemes diferents, sense comptar accents), **no de la meva llista**. Cal refer el càlcul amb la llista real.
- La tercera fila surt de mesurar 11 cerques reals, amb una mitjana de 2,6 s i uns 290 KB per resposta. En total serien una mica més d'1 GB.

## 3. Condicions d'ús (consultades el 22-12-2026)

- El web del CTILC no enllaça cap avís legal propi ni té `robots.txt`. No diu res de consultes automàtiques.
- L'avís legal general de l'IEC (https://www.iec.cat/legal/legal.asp) prohibeix les accions que sobrecarreguin el web, i la reproducció o transformació no autoritzada de les obres. No parla de robots ni fixa límits. Tampoc no concreta si cobreix els subdominis.
- Altres recursos de l'IEC sí que són explícits: el DIEC2 (https://dlc.iec.cat/infolegal) prohibeix extreure i reutilitzar la base de dades sense autorització escrita. És un altre recurs, però indica quin criteri pot tenir la casa.
- A més, la llei protegeix les bases de dades contra l'extracció d'una part substancial, encara que cada dada sigui pública.

**Conclusió:** no hi ha una prohibició expressa per al CTILC, però tampoc cap permís, i això és una extracció massiva. Cal **demanar autorització abans de l'execució completa** a dcc@iec.cat (contacte del CTILC). No és assessorament jurídic.

En el mateix correu convé demanar si poden **passar directament un fitxer amb lema, categoria, forma, codi i ocurrències**. Si diuen que sí, l'script no cal.

**Alternativa sense web:** el CD-ROM del *Diccionari de freqüències*, vol. 3 (IEC, 1998) conté, segons la introducció, les formes associades a cada lema i un programa de consulta. Només cobreix el corpus antic, d'uns 51 milions d'ocurrències, amb textos fins al 1988.

## 4. Com funciona el cercador

Petició `POST` a `https://ctilc.iec.cat/scripts/CTILCQConc_FormesLema2.asp`, sense iniciar sessió. Dades en UTF-8:

| Camp | Valor |
|---|---|
| `cadlema` | text que es busca |
| `cadlemacond` | `0` = coincident, `1` = començat per |
| `cg` | buit = totes les categories |
| `seccio` | `CTILC1` |
| `iStart`, `iOffset` | `1` i `1`, per rebre una sola concordança i alleugerir la pàgina |

La resposta és HTML. Encara que la cerca sigui per lema, **porta totes les formes amb el codi i les ocurrències**. No cal buscar per forma.

Cada forma apareix així (simplificat):

```html
<INPUT TYPE="checkbox" ... NAME="formesSelec" ... VALUE="@cantar V|canta|V:3PI@" ...>
...
<td align="right">2958&nbsp;oc.</td>
```

El `VALUE` és `@lema CATEGORIA|forma|codi@`. El total de la cerca surt així:

```html
Freqüència total</b>:&nbsp;&nbsp;18387</td>
```

Si no hi ha cap resultat, el total és `0` i surt el text «No hi ha cap lema».

### Codis del CTILC

Categories principals: `M`, `F`, `MF` (noms), `A`, `AI`, `AII` (adjectius), `V`, `VA`, `AV`, `AR`, `C`, `CT`, `DEM`, `IND`, `NUM`, `POS`, `PO`, `P`, `QUA`, `REL`, `I`, `L`, `SIG`.

Exemples de codis complets, amb la meva interpretació:
- `M:S`, `M:P`: singular i plural. `M:DS`, `M:DP`: diminutius i altres derivats.
- `A:MS`, `A:FS`, `A:MP`, `A:FP`: gènere i nombre.
- `V:3PI`: 3a persona del present d'indicatiu. `V:2IM`: imperatiu. `V:IF`: infinitiu. `V:3II`: imperfet. Les persones van de l'1 al 6.

## 5. Com ha de treballar l'script

1. **Llegir la llista** i treure'n els lemes únics.
2. **Fer el pla de cerques.** Agrupar els lemes pel començament. Si un grup té més d'uns 300 lemes de la llista, dividir-lo per la lletra següent. Un lema que queda sol, o que és igual que el prefix d'un grup dividit, es busca com a coincident.
3. **Mostrar el pla** (nombre de cerques i temps previst) abans de connectar-se.
4. **Fer les cerques** d'una en una, amb pausa.
5. **Desar cada resposta de seguida** en una base SQLite local, per poder aturar l'script i continuar on era.
6. **Creuar** les dades amb la llista i escriure el resultat.

### Respecte pel servidor
- Una sola connexió, mai en paral·lel, i com a mínim 1 segon de pausa.
- `User-Agent` amb el nom de l'script i el meu correu.
- Davant d'un error, esperar cada vegada més (10, 30, 90 s). Aturar-se després de 3 cerques fallides seguides.
- Per defecte, només una prova de 20 cerques. L'execució completa ha de demanar una opció explícita.

### Sortida
Un CSV (UTF-8, separat per punt i coma) amb una fila per entrada:

| Columna | Contingut |
|---|---|
| `forma`, `lema`, `codi` | com a la meva llista |
| `oc_forma` | ocurrències de la forma dins del lema, amb qualsevol codi |
| `oc_forma_codi` | ocurrències només amb el codi equivalent al meu |
| `oc_lema` | ocurrències de totes les formes del lema |
| `detall` | desglossament, p. ex. `V:2IM=267 V:3PI=2958` |

Cal distingir **0** (consultat i no hi és) de **buit** (no consultat, o codi sense equivalència).

## 6. Paranys comprovats

- **El cercador no distingeix accents ni ce trencada.** *força* també torna *forca*; *mà* també torna *ma*. Per agrupar convé treure els accents, però per comptar cal comparar el lema exacte.
- **La ela geminada sí que compta.** *col·legi* funciona i *collegi* dona 0. Cal unificar `l.l`, `ŀl` i `l•l` en `l·l`.
- **Hi ha lemes numerats**, com `cas_1` i `cas_2`. Cal treure el número i sumar-los.
- **Un lema pot tenir diverses categories.** *cap* és nom, indefinit i preposició, amb xifres molt diferents. Per això cal `oc_forma_codi`.
- **Els codis de la meva llista segurament no són els del CTILC.** Cal una taula d'equivalències, en un fitxer a part que jo pugui corregir. Pot haver-hi diferències de criteri: *res* hi consta com a indefinit, no com a pronom.
- **Hi ha grafies antigues** (*cantaba*, *cantá*) com a formes del lema modern. Sumen a `oc_lema`, però no a la forma moderna.
- **Els prefixos molt freqüents són lents.** El lema *el* ha trigat 12 s. Cal un temps d'espera llarg (uns 120 s) i dividir el grup si falla.
- **Les xifres són del corpus sencer (1832-2022)** i poden canviar, perquè el corpus creix. No són comparables amb les del diccionari de 1998. Cal desar la data de consulta.
- Els «lemes secundaris» queden exclosos per defecte. Mantenir-ho així.

## 7. Comprovacions

En cada resposta, **la suma de les formes ha de ser igual al total de la pàgina**. Si no, la resposta és incompleta: no s'ha de desar i cal repetir-la.

Valors del 22-12-2026 per provar la lectura de la pàgina:

| Cerca | Tipus | Resultat esperat |
|---|---|---|
| `cantar` | coincident | total 18.387; 193 files de formes; *canta* `V:3PI` = 2.958 |
| `cap` | coincident | total 217.953; `M` 68.755; `IND` 89.439; `PO` 59.524 |
| `força` | coincident | total 52.032; hi surten *força* i *forca* |
| `col·legi` | coincident | total 4.949 |
| `xyzqwk` | coincident | total 0 |
| `can` | començat per | total 175.264; 696 lemes; 2.297 files de formes |

## 8. Ordre de treball

1. Jo demano permís a l'IEC.
2. Tu mires la mostra de la llista i em proposes la taula de codis.
3. Escrius l'script i el proves amb respostes desades, sense connexió.
4. Jo faig la prova de 20 cerques i en revisem els resultats.
5. Només amb el permís de l'IEC, execució completa.
