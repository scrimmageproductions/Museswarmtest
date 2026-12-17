# Swarm Beats — Shared Contract

Retro browser synth + 16-step beat sequencer. Plain scripts, no build step, works from file:// and any static host. Every module attaches exactly one namespace to `window.SwarmBeats` and leaks no other globals.

## Constants
- Steps: 16 (one bar of 16th notes)
- BPM range: 60–180, default 112
- Swing: 0–0.5, default 0.08 (fraction of a step delaying odd 16ths)

## Shared state shape (owned by sequencer.js, read by ui.js/main.js)
```js
state = {
  bpm: 112, swing: 0.08, playing: false, currentStep: -1,
  volume: 0.8, muted: false, presetName: "Synthwave",
  tracks: {
    kick:    [bool x16], snare: [bool x16],
    hat:     [bool x16], openHat: [bool x16],
    bass:    [midiNote|null x16],   // e.g. 36 = C2
    chords:  [chordName|null x16]    // e.g. "Am", "F", "C", "G", "Dm", "Em"
  }
}
```

## Module APIs
- `SwarmBeats.AudioEngine.create()` -> engine {
    ctx, master (GainNode), analyser (AnalyserNode),
    resume(), setVolume(0..1), setMuted(bool),
    startScheduler(getState, onStep), stopScheduler()
  }
  Scheduler: lookahead timer (25ms interval, 0.12s lookahead). For each 16th step it calls `onStep(stepIndex, audioTime)` where audioTime already includes swing offset for odd steps. It also schedules a UI callback via requestAnimationFrame/timeout so `state.currentStep` and the grid highlight track playback. Engine owns ctx creation lazily on first resume() (user gesture).
- `SwarmBeats.Drums.create(engine)` -> { kick(time), snare(time), hat(time), openHat(time) } — all synthesized, connect to engine.master.
- `SwarmBeats.Bass.create(engine)` -> { note(midi, time, dur) } — mono saw/square + lowpass filter envelope.
- `SwarmBeats.Chords.create(engine)` -> { chord(name, time, dur) } — polyphonic detuned pad/pluck; supports Am F C G Dm Em and common roots.
- `SwarmBeats.Sequencer.create()` -> { state, toggle(track, step), setBpm(n), setSwing(n), clear(), randomize(), loadPreset(preset), serialize(), deserialize(json) }
- `SwarmBeats.Presets` -> { list: [{name, bpm, swing, tracks}], save(state), load() } — 4 built-ins (Synthwave, Lo-Fi, Acid, Trap); save/load use localStorage key "swarm-beats-user-preset", guarded try/catch.
- `SwarmBeats.Visualizer.create(canvas, engine)` -> { start(), stop() } — waveform + frequency bars from engine.analyser; safe no-op until engine.ctx exists.
- `SwarmBeats.UI.create(rootEl, sequencer, callbacks)` -> { render(), setActiveStep(i) }
  callbacks: { onPlayToggle(), onBpm(n), onSwing(n), onPreset(name), onClear(), onRandomize(), onVolume(n), onMuteToggle(), onSave(), onLoad() }
  UI builds: transport (play/stop, BPM + swing sliders with readouts, preset select, clear/random, volume, mute, save/load), 6 track rows x 16 step buttons (drums toggle bool; bass cycles null->root notes; chords cycles null->chord names), active-step column highlight, touch-friendly (min 36px targets, no hover-only affordances).
- `main.js` (head): creates engine/sequencer/voices/ui/visualizer, wires onStep to voices by reading sequencer.state.tracks, loads Synthwave preset by default, handles first-gesture audio resume.

## Rules
- No external assets, fonts, or CDN. No ES modules (file:// safe). "use strict" IIFEs.
- Voices must never throw if ctx is suspended; schedule at given audioTime.
- Zero file overlap: each room edits only its file_scope.
