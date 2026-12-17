(function () {
  "use strict";
  var SB = window.SwarmBeats;
  var engine = SB.AudioEngine.create();
  var drums = SB.Drums.create(engine);
  var bass = SB.Bass.create(engine);
  var chords = SB.Chords.create(engine);
  var sequencer = SB.Sequencer.create();
  var state = sequencer.state;

  var synthwave = SB.Presets.list.filter(function (p) { return p.name === "Synthwave"; })[0] || SB.Presets.list[0];
  if (synthwave) sequencer.loadPreset(synthwave);
  engine.setVolume(state.volume);
  engine.setMuted(state.muted);

  var ui = null;
  var visualizer = SB.Visualizer.create(document.getElementById("visualizer"), engine);
  visualizer.start();

  function stepDur() { return 60 / state.bpm / 4; }

  function onStep(step, time) {
    var t = state.tracks;
    if (t.kick[step]) drums.kick(time);
    if (t.snare[step]) drums.snare(time);
    if (t.hat[step]) drums.hat(time);
    if (t.openHat[step]) drums.openHat(time);
    if (t.bass[step] !== null && t.bass[step] !== undefined) bass.note(t.bass[step], time, stepDur() * 0.95);
    if (t.chords[step]) chords.chord(t.chords[step], time, stepDur() * 3.8);
    // Highlight in sync with audible step.
    var delayMs = Math.max(0, (time - (engine.ctx ? engine.ctx.currentTime : time)) * 1000);
    window.setTimeout(function () { if (ui && state.playing) ui.setActiveStep(step); }, delayMs);
  }

  function stop() {
    state.playing = false;
    engine.stopScheduler();
    if (ui) ui.setActiveStep(-1);
  }

  ui = SB.UI.create(document.getElementById("app"), sequencer, {
    onPlayToggle: function () {
      if (state.playing) { stop(); return; }
      engine.resume().then(function () {
        state.playing = true;
        engine.startScheduler(function () { return state; }, onStep);
        if (ui) ui.render();
      });
    },
    onBpm: function (n) { sequencer.setBpm(n); },
    onSwing: function (n) { sequencer.setSwing(n); },
    onPreset: function (name) {
      var preset = SB.Presets.list.filter(function (p) { return p.name === name; })[0];
      if (preset) sequencer.loadPreset(preset);
    },
    onClear: function () { sequencer.clear(); },
    onRandomize: function () { sequencer.randomize(); },
    onVolume: function (n) { state.volume = n; engine.setVolume(n); },
    onMuteToggle: function () { state.muted = !state.muted; engine.setMuted(state.muted); },
    onSave: function () { SB.Presets.save(state); },
    onLoad: function () {
      var saved = SB.Presets.load();
      if (saved) sequencer.deserialize(JSON.stringify(saved));
    }
  });
  ui.render();
}());
