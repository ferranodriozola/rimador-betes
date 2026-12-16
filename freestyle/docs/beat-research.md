# Beat research notes

Working notes behind the generated beats of the Freestyle page: what was
learned, the numbers the engine uses, and where each one comes from.

**How to read the tags.** `[S]` means a source states the number. `[J]` means
it is my own judgement, made because no source I could read gives a value, and
it is the first thing to change if a style sounds wrong. Numbers marked
`[unverified]` are widely repeated but I could not confirm them. Source numbers
in brackets refer to the list at the end.

Several genre sources are vendor tutorials rather than primary references. Where
they disagree, the disagreement is noted instead of being averaged away.

---

## 1. Drum synthesis

### TR-808 kick (Werner, Abel, Smith [1]; Reid [2])

The kick has no oscillator and no noise. It is a bridged-T band-pass network
that is struck by a pulse and rings; feedback sets the decay.

| Parameter | Value | Tag |
|---|---|---|
| Resonant frequency | ≈ 49.5 Hz computed from the circuit; Roland's tuning chart says 56 Hz | [S] [1] |
| Attack shift | centre frequency jumps up **more than an octave** for ≈ 6 ms, with higher Q | [S] [1] |
| What that shift does | too short to hear as pitch, but it is what makes the attack "punchier" and "crisper" | [S] [1] |
| Pitch "sigh" | a separate, subtle downward drift across the note, caused by leakage | [S] [1] |
| Trigger | 1 ms pulse through a pulse shaper; the click is added to the audio path, then low-passed | [S] [1][2] |
| Long decays | "goes slightly flat" | [S] [2] |

Engine: decaying sine, frequency `f0 · (1 + a·e^(−t/τa) + s·e^(−t/τs))`, with
`a` ≈ 1.2 and `τa` ≈ 2.5 ms for the attack shift `[J from S]`, sigh `s` ≈ 0.06 with
`τs` ≈ 70 ms `[J]`, plus a 1 ms pulse low-passed as the "tone" control.

**This matters more than it looks.** Most tutorials describe the 808 kick as a
long pitch sweep. The circuit analysis says the audible punch comes from a 6 ms
event, and that the slow drift is small. The engine follows the paper.

### TR-909 kick (Reid [2])

Sawtooth whose pitch falls on an instant-attack, slow-decay envelope, waveshaped
to nearly a sine; a second path of low-passed noise plus a short click pulse,
summed. No numeric values in the article. `kick()` supports this through its
`sweep` parameter, but no style uses it today: every kit is 808 or sampled-acoustic.

### Sampled acoustic kick (boom bap)

Attack's dissected 90s beat EQs the kick with a small boost near 60 Hz and a
significant dip near 150 Hz `[S]` [12]. Engine applies those two bands.

### Snare

| Parameter | Value | Tag |
|---|---|---|
| Real drum mode partials | ≈ 180 Hz and 330 Hz | [S] [3] |
| Those modes decay | sometimes more than twice as fast as the other partials | [S] [3] |
| Noise | low-pass whose cutoff rises with hit strength | [S] [3] |
| TR-909 snare | two oscillators with their own VCA and envelope; noise through LP, then a split HP path | [S] [4] |
| TR-808 snare | two bridged-T oscillators plus high-passed noise; a trimmer sets their ratio | [S] [4][22] |
| TR-808 tuning | commonly listed as 238 / 476 Hz; schematic analysis suggests the real ratio is ≈ 1.93:1 and the upper one drifted between revisions | [S, hobbyist] [23] |
| Nord Modular version | lower mode slightly longer; velocity controls noise-to-tone mix | [S] [7] |

Engine: two damped modes, noise through a velocity-dependent low-pass and a
high-pass. 808 kit uses 238 / 459 Hz (the 1.93 ratio). Acoustic kits use 180 /
330 Hz. Noise decay 90–220 ms depending on kit `[J]`.

### Clap

White noise amplitude-modulated by a fast envelope, triggered by **four pulses
about 11 ms apart** `[S]` [7]. Band-passed near 1.1 kHz, tail τ ≈ 60–110 ms `[J]`.

### Hats, cymbal, cowbell (Werner, Abel, Smith [5]; Reid [6])

All four voices share one bank of six square-wave oscillators.

| Parameter | Value | Tag |
|---|---|---|
| Oscillators 1–4 | 205.3, 369.6, 304.4, 522.7 Hz | [S] [5] |
| Oscillators 5–6 | factory-tuned to 800 and 540 Hz | [S] [5] |
| Duty cycle | 47.98 % | [S] [5] |
| Band-pass 1 / 2 | ≈ 3440 Hz / ≈ 7100 Hz | [S] [5] |
| Final high-pass | 3rd order, resonant at ≈ 10 500 Hz | [S] [5] |
| Trigger | 1 ms pulse, smoothed attack | [S] [5] |
| Cowbell | oscillators 5 and 6 only (540 and 800 Hz) | [S] [5] |
| Decay times | not published anywhere I could read | gap |

The band-passes emphasise upper overtones and hide the fundamentals, which is
why it sounds like metal rather than a chord `[S]` [5]. Decays: closed 45 ms, open
320 ms, cymbal 1.4 s `[J]`.

### Rim, shaker, sleigh bells, conga, timbale

No source gave numbers I could confirm. 808 rim tuning (commonly 455 / 1667 Hz)
is `[unverified]`. All percussion here is modal synthesis tuned by judgement `[J]`.

### Sampler grit

SP-1200: 12-bit, 26.04 kHz `[S]` [13]. MPC60: 12-bit, up to 40 kHz `[S]` [13].
Users describe the SP-1200 as the dirtier of the two `[opinion]` [13]. NI's boom
bap walkthrough uses 12-bit at 6.21 kHz on keys for the "hardware sampler"
crunch `[S]` [14]. Engine: quantise to 12 bits and sample-and-hold at 26 kHz for
boom bap and hardcore kits.

---

## 2. Tonal synthesis

**FM electric piano.** Attack's FM8 walkthrough: high modulator ratio for the
tine (they use 18), modulation in the 20–50 range rather than full, a plain sine
second carrier for body, and velocity on the modulator so harder notes are
brighter `[S]` [10]. A 14:1 ratio is often quoted for the DX7 factory patch, but
I could not confirm it `[unverified]`. Engine: 1:1 body pair plus 14:1 tine pair,
both indices decaying, velocity scaling the index. Chorus is a live bus effect.

**Piano.** `fₙ = n·f₀·√(1 + B·n²)` `[S]` [17]. Engine: modal synthesis with a
detuned pair per partial, whose different decays give both beating and the
two-stage decay. B ≈ 0.0004, per-partial decay rising with frequency `[J]`.

**Pads and strings.** PADsynth (Nasca) [16]: give each harmonic a Gaussian
bandwidth that grows with frequency, assign random phases, one inverse FFT. The
result is an ensemble-like tone from a single buffer. Because it is one IFFT of
a whole-period spectrum, the buffer loops seamlessly; two different phase sets
give a wide stereo pair for free. Live cost per note is one buffer source.

**808 bass.** Sine with saturation. Glide: 80–150 ms natural, 30–50 ms quick zip,
200 ms+ dramatic `[S, single tutorial]` [15]. No trap or drill source gives a
number otherwise. Notes must overlap to slide rather than retrigger `[S]` [15].
Saturation also carries the note on phone speakers, which cannot reproduce 50 Hz
`[J]`, and the Freestyle page is mostly used on phones.

**G-funk lead.** High-pitched portamento saw `[S]` [18]. Syntorial's recipe: mono
legato, 10 ms portamento, two saws at ±1 cent, low-pass at 75 % `[S, approximate]`
[19]. MusicRadar says to raise portamento to taste, and repeat notes against a
held one [18]. 10 ms is barely audible as a slide, so the engine uses 70 ms `[J]`.
**Worth your ear.**

**Moog-style bass, upright bass, plucks, bells.** Subtractive ladder filter;
modal synthesis; Extended Karplus-Strong [17]; inharmonic modal partials [7].

**Organ.** A tonewheel organ is an additive synthesizer: each drawbar adds a
near-sine at a fixed multiple of the note, from 16' (an octave below the 8') to 1'
(three octaves above), and the key click is a by-product of the key contacts `[S]`
[44]. Engine: `organ()`, one modal partial per drawbar at 0.5, 1.5, 1, 2, 3, 4, 5, 6
and 8 times the note, about 3 dB per drawbar step `[J]`, a 4 ms band-passed noise
click, and an optional percussion partial that dies in 0.6 s `[J]`. The registration of
each style is `[J]`.

**Flute and whistle.** The breath noise of a blown pipe is not an independent layer:
it has a pitch tied to the note `[S]` [45]. Players vary the blowing pressure by about
±10 % at 5–6 Hz `[S, quoted second-hand]` [45]. Engine: `flute()`, a sine with two weak
harmonics, noise band-passed at twice the note with an attack "chiff", and a vibrato
that enters after 0.25 s and moves both pitch (14 cents) and level (±8 %) `[J]`. The
whistle is the same synth with almost no harmonics and a wider vibrato.

**Brass.** Brass relies on amplitude, filter and pitch envelopes, and the tone
brightens as the note swells `[S]` [46]. Engine: `brass()`, the subtractive voice with
a new `envAttack`, so the filter opens about 35 ms after the note starts, and opens
further with velocity `[J]`.

**Marimba and glockenspiel.** Marimba bars are undercut so the first overtone sits two
octaves up (4×) and the next one near the 10th harmonic `[S]` [47]. Glockenspiel bars
are not undercut, so they keep the free-bar ratios `[S, student wiki]` [48]: 2.756,
5.404 and 8.933, the same ones `bell` already used [7]. Both are entries of `CAMPANES`;
their decays are `[J]`.

---

## 3. Styles

Eight styles. Tempo sources disagree mainly because some count the half-time
feel: 70 and 140 BPM describe the same trap groove [20].

### Swing

Linn delays every even 16th. 50 % is straight, 66 % is perfect triplet
`[S]` [8]. 54 % loosens straight 16ths without sounding like swing; at 90 BPM,
62 % feels looser than 66 % `[S]` [8]. He says swing settings work at some tempos
and not at others `[S]` [8]. Attack's boom bap uses a different swing per
instrument, MPC 3000 8ths 57 on the kick and 16ths 74 on hats `[S]` [12].

Engine: `delay = (2p − 1) · step` on odd 16ths, per instrument.

### "Drunk" timing

Hein: Dilla time is several feels at once, some straight, some swung, some ahead
of or behind the grid `[S]` [9]. Claps "a tiny bit early", hats "actually late"
in one analysed track; a snare moved a 32nd early gives a limping feel `[S]` [9].
Hein also says the deviations **repeat identically**, and the repetition is what
makes them stand out `[S]` [9]. Linn says random timing offsets do not do much
good `[S]` [8]. No source gives milliseconds.

So the engine does **not** randomise timing for this. Each session draws a fixed
microtiming map, and it repeats every bar. Only a ±2 ms jitter is added `[J]`.

### Table

| Style | Default | Range | Swing | Sources |
|---|---|---|---|---|
| Boom bap | 92 | 82–104 | 58 %, hats 60 % | [12][14][21] |
| Hardcore | 90 | 80–100 | 54 % | see gap below |
| Jazz rap / lo-fi | 76 | 62–90 | drunk map | [24][25][26] |
| Trap | 140 | 120–170 | straight | [20] |
| Drill | 142 | 136–150 | straight | [27][28][29] |
| G-funk | 94 | 88–102 | 56 % | [18] |
| Dembow | 98 | 86–128 | straight | [30][31] |
| Old school | 104 | 92–120 | 52 % | [32][33] |

**Boom bap.** Kicks on steps 1, 7, 11 plus a soft 3; snares 5 and 13; 8th hats and
a swung ghost near step 8.5 `[S]` [14]. Bass plays root, seventh, fifth `[S]` [14].
Compressor with slow attack so transients pass `[S]` [14]. Arrangement from the
same source: 8-bar intro, drop kicks, return at bar 9, keys out for the verse.

**Hardcore (90s New York).** **Source gap.** I found no reliable production
analysis. What is sourced: eerie piano [34] and a piano melody slowed down at two
pitches into a low two-bar loop [35]. The rest (minor-second motif, sub following
roots, sparse layers, tighter swing) is my reading of the genre `[J]`. **This
style has the weakest sourcing of the eight.**

**Jazz rap / lo-fi.** 60–80 BPM (example 74) [24] or 70–90 [25]. Two or three drum
elements, one often off-grid [24]. Drums low-passed near 2 kHz, bass below 150 Hz
[24]; high cut 2–4 kHz [25]. Keys sidechained to kick [24]. m7, maj7, m9, m11 [26].
Wow as slow, deep chorus [25]. Second hat and second snare dragged late, softer
[26]. Note that 2 kHz on the whole kit would remove all snap. My first pass used
5.2 kHz on the drums and 3.2 kHz on the keys, and the measured spectrum fell off a
cliff above 1 kHz (−40 dB at 8 kHz and up), darker than the sources describe, so the
engine settled on 7.5 kHz for the drum bus and 4.6 kHz for the keys `[J from measurement]`.

**Trap.** 140 BPM example, straight feel [20]. Melody runs through the verses too,
because here it is the identity of the beat (an early version kept it for the hook, and
the 250–500 Hz band measured 22 dB below the sub). Clap on step 9 [20], whereas [36]
puts the snare on 2 and 4: the same groove counted in half-time. Hats: 8ths with
32nd rolls at phrase ends [20], or 16ths with rolls throughout [36]. Sources warn
against overuse [15], so rolls are limited by phrase position. Minor triads and
semitone tension [36]. Long kick past 300 ms [36].

**Drill.** Snare on step 9, with step 13 in the second bar [27][28]: the displaced
second hit is the signature. Hats syncopated with triplet bursts and gaps rather
than constant rolls [29]. Kicks as pickups, not every 808 needs one [28].
Selective glide: "constant glide removes contrast" [28], against "constantly
sliding" [29]; the engine slides selectively. Minor or Phrygian; root, minor
third, fifth plus one tension note [28]. Detuned piano, strings, bells [27].
Change one element every 4 or 8 bars [28].

**G-funk.** 90–100 BPM, portamento saw lead, deep bass, heavy snare, conventional
harmony, sleigh bells, electric piano [18]. No source gives a drum grid. Pattern
is `[J]`.

**Dembow.** 3+3+2 tresillo basis [30]. Kick on every beat, snare at steps 4, 7, 12,
15 [31]; [37] implies 7 and 13. Sources disagree; the engine uses [31]. Reggaeton
85–100, Dominican dembow 115–130 [31], hence the wide range. Bass follows kick
with melodic movement, clean tuned 808s [31]. Minor keys, at most four chords:
VI–iv–i–VII, VI–i–VII, i–VII [37]. Off-beat skank chords [37]. Timbales, congas,
güiro [37].

**Old school.** 808 kick, snare, hats and cowbell, stripped down [32][33]. One
electro tutorial sits at 120 BPM [33]. Tempo range and pattern are `[J]`.

### Arrangement and variation

Producers mute a layer or two per section [26], and change one element every 4 or
8 bars [28]. DeSantis: mutate an idea, one meaningful change per generation,
keeping the previous change [38]. Humanise with small changes in note length, and
pitch only by a few cents [39]. Vary velocities so one pattern changes character
[40]. The engine builds 8-bar blocks, mutates one thing per block, and never
returns to a state exactly.

**Per session.** Measured with 1,000 seeds per style before this was added, a seed
changed only the key, the progressions, the lead motif and a few milliseconds of
timing. Every session started on the same groove, chord rhythm and bass line, with
the same instrument on each part and the same parts playing. Now each of these
decisions has its own seeded generator, so adding one does not move the others:

- `inici`: where each list starts (groove, chord rhythm, bass line or 808 figure,
  arpeggio). A bass line can be tied to the grooves whose kicks it follows; the start
  picks among the lines that fit the groove, and a groove mutation moves the bass to
  the next line that fits.
- `arranjament`: which of lead, pad and counter-melody stays out for the whole session,
  whether the chords are played as blocks or arpeggiated, and whether the counter
  answers the lead or arpeggiates. Lead and counter are never out together, and without
  a lead the counter plays the hooks. The lead is never optional where it is the
  identity of the style: trap [36], drill [27] and G-funk [18]. Dembow arpeggios stay
  on the off-beats of the skank [37].
- `part:<name>`: the instrument of each part, 2 to 4 options per part and style.

All probabilities, bass lines, 808 figures, arpeggios and instrument choices added
with this are `[J]` unless their comment in `beat-styles.js` cites a source.

---

## 4. Mixing

- Sidechain the bass from the kick with fast attack and quick release, about
  −10 dB as a starting point [41]. Since the engine knows every kick time, it
  schedules this as gain automation: no detector needed, zero latency.
- Sidechain keys to kick in lo-fi [24].
- Check bass against kick phase before reaching for heavy ducking [28].
- Keep the low end mono [41]; saturate the 808 so it reads on small speakers [41].
- Slow-attack drum compression to keep transients [14]; light bus glue [41].
- `DynamicsCompressorNode` has no documented makeup gain on MDN [11], so the real
  output level must be measured rather than assumed.
- Loudness: −14 LUFS and −1 dBTP are the commonly quoted streaming targets, from a
  weak source [42]. I use them only as a practical aim. K-weighting from BS.1770 [42]
  matters here: plain RMS over-counts sub bass, so an 808-heavy style looks
  louder than it sounds.

---

## 5. Web Audio implementation

- **Scheduling.** Timer every 25 ms, 100 ms lookahead `[S]` [11]. Raise the lookahead
  where output latency is high `[S]` [11]. Tempo changes do not apply here, so the
  usual cost of a long lookahead does not matter.
- **Pause.** `suspend()` stops the context's time [11]. MDN does not say what
  happens to scheduled events; I verify that by test.
- **Autoplay.** Create or resume inside the user gesture `[S]` [11].
- **One-shots.** An `AudioBufferSourceNode` plays once; reuse the buffer, not the
  node. Finished nodes are collected automatically `[S]` [11].
- **Ramps.** `exponentialRampToValueAtTime` cannot reach 0 `[S]` [11].
  `cancelAndHoldAtTime` is not Baseline `[S]` [11], so it is not used.
- **Convolver.** IR buffer may be mono, stereo or 4-channel; `normalize` must be set
  before `buffer` `[S]` [11].
- **Waveshaper.** Oversampling reduces aliasing at some cost in curve precision
  `[S]` [11].
- **iOS.** `interrupted` state after leaving the page; must be resumed `[S]` [11].
  The ring/silent switch mutes Web Audio [43]; a WebKit contributor says
  `navigator.audioSession.type = "playback"` avoids it from iOS 17 [43]. I could not
  confirm this against Apple's documentation, and **I cannot test it here**.
- **`latencyHint`.** `playback` trades latency for power [11]. A beat needs no
  low-latency response, so the page asks for it.

### Design decision: pure JS rendering instead of `OfflineAudioContext`

The brief suggests `OfflineAudioContext` for pre-rendering. The engine fills
`AudioBuffer`s from plain JS DSP instead, in time-sliced chunks, for these reasons:

1. The sound design needs per-sample control that a node graph cannot give:
   modal resonator banks, a ladder filter with feedback, Karplus-Strong loops
   shorter than a 128-frame render quantum, PADsynth's inverse FFT.
2. Noise and phases come from the seeded PRNG, so a seed gives the same sounds in
   every browser.
3. Tonal parts become samples too. A note on a phone is one buffer source and one
   gain, instead of a stack of live oscillators, which is the point of the brief's
   performance requirement.
4. The DSP runs in Node as well, so it can be tested without a browser.

`OfflineAudioContext` is still used for what it is good at: rendering the entire
live graph, with its compressors and convolver, to measure levels.

---

## 6. How the sound was checked

Nobody has listened to these beats yet, so everything below is measurement, not
judgement of how they sound. Levels come from rendering the real live graph through
`OfflineAudioContext` (`renderOffline`), so they include the compressors and reverb.

**Levels** (Mesura button on `beat-test.html`: 8 seeds per style, 93035 to 93042,
from the start to the end of the first hook, default BPM):

| Style | LUFS min | LUFS max | Peak max dBFS | Render ms |
|---|---|---|---|---|
| Boom bap | −14.5 | −13.8 | −2.4 | 57–93 |
| Hardcore | −14.0 | −13.1 | −2.6 | 54–109 |
| Jazz rap | −14.9 | −13.5 | −2.5 | 45–90 |
| Trap | −14.5 | −13.5 | −3.8 | 28–41 |
| Drill | −14.4 | −13.8 | −4.2 | 40–47 |
| G-funk | −14.1 | −13.2 | −2.9 | 40–55 |
| Dembow | −14.5 | −13.1 | −2.5 | 24–30 |
| Old school | −14.3 | −13.2 | −2.4 | 30–37 |

Since each seed now picks its instruments and parts, one seed no longer says much:
the same style moves by up to 1.5 dB from one seed to the next. The `gain` of each
instrument option was set by rendering each part alone through the real graph, every
option on the same notes, and the `vel` of each chord arpeggio by comparing it with
the same part played as blocks. Then `trim` centres each style. Jazz rap is the
tightest fit: there the chords carry most of the loudness, and a piano that dies away
inside its long chords moves the whole mix. On 32 jazz rap seeds the spread was 2 dB
(σ ≈ 0.4 dB), so a rare seed can still land just outside ±1 dB. The organ was taken out
of jazz rap for this reason: as blocks it was the loudest option and as an arpeggio
the quietest.

**What measuring changed.** The first mix was balanced by reasoning, and octave-band
analysis found it wrong in ways that matter on a phone, which cannot reproduce the
sub band:

- Hardcore: mids 20–25 dB below the sub. It would have been close to silent on a
  phone speaker.
- Trap and drill: 250–500 Hz sat 20–22 dB below the sub, and the verses had no melody.
- Lo-fi: −40 dB above 8 kHz, darker than the sources describe.
- Hooks: boom bap's hook had 2 dB less mid energy than its verse, because a mutation
  could leave a sparser comping rhythm. Hence the 3 dB hook lift.

**Other checks.** Every instrument is within 3 cents of its target pitch. For the
organ, flute, marimba and glock presets this was measured by spectral peak, at 0 to
0.5 cents; brass is two saws detuned ±0.6 % (about ±10 cents) on either side of the note. The 808 kick
settles from about 82 Hz at onset to 50 Hz. Swing lands exactly on Linn's percentages
(58 % puts the odd 16th at 1.16 steps). Over 300 bars essentially no two bars are the
same, and the same seed gives identical output. All of this is about whether the
machinery does what it claims, not about whether the result sounds good.

**Performance.** Rendering a session's sounds costs 22–125 ms of CPU (Node, desktop,
over every instrument combination of every style), against 52–163 ms before the
instrument options were added. The figures after that are from the earlier version:
worst single job 19 ms, at most 14.5 MB of audio. Trap at 170 BPM, the heaviest case, peaked
at 33 live sources in 34 s, with flat heap and no long tasks. No phone has been
tested.

---

## Sources

1. K. Werner, J. Abel, J. Smith, "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit", DAFx-14. https://dafx14.fau.de/papers/dafx14_kurt_james_werner_a_physically_informed,_ci.pdf
2. G. Reid, "Practical Bass Drum Synthesis", Sound On Sound, Feb 2002. https://csclub.uwaterloo.ca/~pbarfuss/bassdrumsynth.html
3. G. Reid, "Synthesizing Drums: The Snare Drum", Sound On Sound, Mar 2002. https://www.soundonsound.com/techniques/synthesizing-drums-snare-drum
4. G. Reid, "Practical Snare Drum Synthesis", Sound On Sound, Apr 2002. https://www.soundonsound.com/techniques/practical-snare-drum-synthesis
5. K. Werner, J. Abel, J. Smith, "The TR-808 Cymbal: a Physically-Informed, Circuit-Bendable, Digital Model", ICMC/SMC 2014. https://www.icmc14-smc14.net/images/proceedings/OS24-B10-TheTR-808Cymbal.pdf
6. G. Reid, "Practical Cymbal Synthesis", Sound On Sound, Jul 2002. https://www.soundonsound.com/node/4918183
7. J. Clark, *Nord Modular Book*, ch. 5, Percussion. https://cim.mcgill.ca/~clark/nordmodularbook/nm_percussion.html
8. Roger Linn interview, Attack Magazine. https://attackmagazine.com/features/interview/roger-linn-swing-groove-magic-mpc-timing/
9. E. Hein, "Dilla Time". https://ethanhein.com/wp/2022/dilla-time/
10. Attack Magazine, "FM Electric Piano". https://www.attackmagazine.com/technique/tutorials/fm-electric-piano/
11. C. Wilson, "A Tale of Two Clocks", https://web.dev/articles/audio-scheduling ; MDN Web Audio API reference (DynamicsCompressorNode, ConvolverNode, WaveShaperNode, OfflineAudioContext, AudioBufferSourceNode, AudioParam, AudioContext state and constructor), https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
12. Attack Magazine, "Beat Dissected: 90s Boom Bap". https://www.attackmagazine.com/technique/beat-dissected/90s-boom-bap-hip-hop/
13. "E-mu SP-1200", Wikipedia, https://en.wikipedia.org/wiki/E-mu_SP-1200 ; Attack Magazine, "Nine samplers that defined dance music", https://attackmagazine.com/features/long-read/nine-samplers-that-defined-dance-music/4 ; MPC Forums (opinions)
14. Native Instruments, "What is boom bap", https://www.native-instruments.com/blogs/blog/what-is-boom-bap
15. Audeobox, "How to make trap beats in Ableton", https://www.audeobox.com/learn/ableton/how-to-make-trap-beats-in-ableton/
16. P. Nasca, PADsynth algorithm. https://zynaddsubfx.sourceforge.io/doc/PADsynth/PADsynth.htm
17. J. O. Smith, *Physical Audio Signal Processing*, Extended Karplus-Strong and dispersion filter design. https://ccrma.stanford.edu/~jos/pasp/Extended_Karplus_Strong_Algorithm.html
18. "G-funk", Wikipedia, https://en.wikipedia.org/wiki/G-funk ; MusicRadar lead tutorial (search summary only, the page body did not load), https://www.musicradar.com/tuition/tech/how-to-make-a-dr-dre-gin-juice-style-lead-sound-211693
19. Syntorial preset recipe. https://syntorial.com/preset-recipe/dr-dre-nuthin-but-a-g-thang-lead
20. Native Instruments, "How to make a trap beat". https://www.native-instruments.com/blogs/blog/how-to-make-a-trap-beat
21. Native Instruments, "Hip hop drums 101", https://www.native-instruments.com/blogs/blog/hip-hop-drums-101 ; Ableton Learning Music, "Tempo and genre", https://learningmusic.ableton.com/make-beats/tempo-and-genre.html
22. Roland TR-808 service notes. https://www.manualslib.com/manual/1294765/Roland-Tr-808.html
23. Norgatronics, "808 Snare - Mutations". https://norgatronics.blogspot.com/2021/11/808-snare-mutations.html
24. MODE Audio, "LoFi Hip Hop: 5 Production Essentials". https://modeaudio.com/magazine/lofi-hip-hop-5-production-essentials
25. Yamaha Hub, "How to create lo-fi". https://hub.yamaha.com/proaudio/recording/how-to-create-lo-fi
26. Native Instruments, "How to make lo-fi music". https://www.native-instruments.com/blogs/blog/how-to-make-lofi-music
27. Unison, "How to make drill beats". https://unison.audio/how-to-make-drill-beats/
28. BeatStorAPon, "How to make a drill beat". https://beatstorapon.com/blog/how-to-make-a-drill-beat/
29. Violet Recording, "How to make UK drill beats". https://violetrecording.com/how-to-make-uk-drill-beats/
30. "Dembow", Wikipedia. https://en.wikipedia.org/wiki/Dembow
31. Orphiq, "What is dembow". https://orphiq.com/resources/what-is-dembow
32. "Roland TR-808", Wikipedia. https://en.wikipedia.org/wiki/Roland_TR-808
33. MusicRadar, "How to program a classic electro drum track". https://www.musicradar.com/how-to/how-to-program-a-classic-electro-drum-track
34. "The Infamous", Wikipedia. https://en.wikipedia.org/wiki/The_Infamous
35. TheWrap, on how "Shook Ones" was built. https://www.thewrap.com/how-mobb-deep-created-hip-hops-most-mysterious-sample-for-shook-ones
36. MODE Audio, "Trap: 5 Production Essentials". https://modeaudio.com/magazine/trap-5-production-essentials
37. Soundation, "How to make reggaeton". https://soundation.com/make-music/music-genres/how-to-make-reggaeton
38. D. DeSantis, *Making Music*, "Creating Variation 2: Mutation Over Generations". https://makingmusic.ableton.com/creating-variation-2-mutation-over-generations
39. D. DeSantis, *Making Music*, "Humanizing With Automation Envelopes". https://makingmusic.ableton.com/humanizing-with-automation-envelopes
40. D. DeSantis, *Making Music*, "Programming Beats 2: Linear Drumming". https://makingmusic.ableton.com/programming-beats-2-linear-drumming
41. Sage Audio, "How to Mix Kick & 808", https://www.sageaudio.com/articles/how-to-mix-kick-808 ; Waves, https://waves.com/mix-808-and-kick-like-a-pro ; LANDR, https://blog.landr.com/mixing-beats
42. ITU-R BS.1770, https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I!!MSW-E.docx
43. WebKit bug 237322, https://auto-bugs.webkit.org/show_bug.cgi?id=237322
44. G. Reid, "Synthesizing Tonewheel Organs", parts 1 and 2, Sound On Sound (Synth Secrets). https://www.soundonsound.com/techniques/synthesizing-tonewheel-organs-part-1 ; https://www.soundonsound.com/techniques/synthesizing-tonewheel-organs-part-2
45. G. Reid, "Synthesizing Simple Flutes", "Practical Flute Synthesis" and "Synthesizing Pan Pipes", Sound On Sound (Synth Secrets). https://www.soundonsound.com/techniques/synthesizing-simple-flutes ; https://www.soundonsound.com/techniques/practical-flute-synthesis ; https://www.soundonsound.com/techniques/synthesizing-pan-pipes
46. G. Reid, "Synthesizing Brass Instruments", Sound On Sound (Synth Secrets). https://www.soundonsound.com/techniques/synthesizing-brass-instruments
47. "Xylophone and Marimba", HyperPhysics. https://hyperphysics.gsu.edu/hbase/Music/xylo.html
48. "Glockenspiel", UBC PHYS 341 course wiki. https://wiki.ubc.ca/Course:PHYS341/Archive/2016wTerm2/glockenspiel

### Not read in full

Andy Farnell's *Designing Sound* is a book I had no access to, so nothing above
relies on it. Figures in Reid's articles could not be read, only their text. Sources
44–46 and 48 were read only through search-result excerpts, not in full; 47 was read in
full.
