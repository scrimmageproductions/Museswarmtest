(function () {
  "use strict";

  var STEPS = 16;
  var BPM_MIN = 60;
  var BPM_MAX = 180;
  var SWING_MIN = 0;
  var SWING_MAX = 0.5;
  var DRUM_TRACKS = ["kick", "snare", "hat", "openHat"];
  var BASS_CYCLE = [null, 36, 38, 41, 43, 45];
  var CHORD_CYCLE = [null, "Am", "F", "C", "G", "Dm", "Em"];

  function clamp(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function emptyTracks() {
    return {
      kick: new Array(STEPS).fill(false),
      snare: new Array(STEPS).fill(false),
      hat: new Array(STEPS).fill(false),
      openHat: new Array(STEPS).fill(false),
      bass: new Array(STEPS).fill(null),
      chords: new Array(STEPS).fill(null)
    };
  }

  function normalizeTracks(input) {
    var tracks = emptyTracks();
    if (!input || typeof input !== "object") return tracks;
    DRUM_TRACKS.forEach(function (name) {
      if (Array.isArray(input[name])) {
        for (var i = 0; i < STEPS; i++) tracks[name][i] = !!input[name][i];
      }
    });
    if (Array.isArray(input.bass)) {
      for (var b = 0; b < STEPS; b++) {
        var note = input.bass[b];
        tracks.bass[b] = (typeof note === "number" && isFinite(note))
          ? Math.min(127, Math.max(0, Math.round(note))) : null;
      }
    }
    if (Array.isArray(input.chords)) {
      for (var c = 0; c < STEPS; c++) {
        var chord = input.chords[c];
        tracks.chords[c] = (typeof chord === "string" && chord) ? chord : null;
      }
    }
    return tracks;
  }

  function copyTracksInto(target, source) {
    ["kick", "snare", "hat", "openHat", "bass", "chords"].forEach(function (name) {
      for (var i = 0; i < STEPS; i++) target[name][i] = source[name][i];
    });
  }

  function create() {
    var state = {
      bpm: 112,
      swing: 0.08,
      playing: false,
      currentStep: -1,
      volume: 0.8,
      muted: false,
      presetName: "Synthwave",
      tracks: emptyTracks()
    };

    function toggle(track, step) {
      step = Math.floor(Number(step));
      if (!state.tracks.hasOwnProperty(track) || !(step >= 0 && step < STEPS)) return null;
      if (DRUM_TRACKS.indexOf(track) !== -1) {
        state.tracks[track][step] = !state.tracks[track][step];
      } else {
        var cycle = track === "bass" ? BASS_CYCLE : CHORD_CYCLE;
        var idx = cycle.indexOf(state.tracks[track][step]);
        state.tracks[track][step] = cycle[(idx + 1) % cycle.length];
      }
      state.presetName = "Custom";
      return state.tracks[track][step];
    }

    function setBpm(n) {
      state.bpm = Math.round(clamp(n, BPM_MIN, BPM_MAX, state.bpm));
      return state.bpm;
    }

    function setSwing(n) {
      state.swing = clamp(n, SWING_MIN, SWING_MAX, state.swing);
      return state.swing;
    }

    function clear() {
      copyTracksInto(state.tracks, emptyTracks());
      state.presetName = "Custom";
      return state;
    }

    function randomize() {
      var t = emptyTracks();
      var bassRoots = [36, 36, 36, 38, 41, 43, 45];
      var progression = ["Am", "F", "C", "G"];
      var i;
      for (i = 0; i < STEPS; i++) {
        // Kick anchors every quarter note, with occasional syncopation.
        t.kick[i] = i % 4 === 0 || (i % 4 === 3 && Math.random() < 0.22);
        // Backbeat snare, plus a rare ghost note.
        t.snare[i] = i === 4 || i === 12 || (i === 15 && Math.random() < 0.18);
        // Closed hats drive the 8ths, with light 16th fills.
        t.hat[i] = i % 2 === 0 ? Math.random() < 0.92 : Math.random() < 0.28;
        t.openHat[i] = (i === 14 && Math.random() < 0.65) || (i === 6 && Math.random() < 0.2);
        if (t.openHat[i]) t.hat[i] = false;
        // Bass follows the kick and fills some offbeats, staying in key.
        if (t.kick[i] || (i % 2 === 0 && Math.random() < 0.35)) {
          t.bass[i] = bassRoots[Math.floor(Math.random() * bassRoots.length)];
        }
      }
      // One chord stab per quarter, walking a familiar progression.
      for (i = 0; i < 4; i++) {
        if (Math.random() < 0.85) t.chords[i * 4] = progression[i];
      }
      copyTracksInto(state.tracks, t);
      state.presetName = "Random";
      return state;
    }

    function loadPreset(preset) {
      if (!preset || typeof preset !== "object") return state;
      if (preset.bpm !== undefined) setBpm(preset.bpm);
      if (preset.swing !== undefined) setSwing(preset.swing);
      if (preset.tracks) copyTracksInto(state.tracks, normalizeTracks(preset.tracks));
      state.presetName = typeof preset.name === "string" && preset.name ? preset.name : "Custom";
      return state;
    }

    function serialize() {
      return JSON.stringify({
        bpm: state.bpm,
        swing: state.swing,
        volume: state.volume,
        muted: state.muted,
        presetName: state.presetName,
        tracks: normalizeTracks(state.tracks)
      });
    }

    function deserialize(json) {
      var data = json;
      if (typeof json === "string") {
        try { data = JSON.parse(json); } catch (e) { return state; }
      }
      if (!data || typeof data !== "object") return state;
      if (data.bpm !== undefined) setBpm(data.bpm);
      if (data.swing !== undefined) setSwing(data.swing);
      state.volume = clamp(data.volume, 0, 1, state.volume);
      state.muted = !!data.muted;
      if (data.tracks) copyTracksInto(state.tracks, normalizeTracks(data.tracks));
      state.presetName = typeof data.presetName === "string" && data.presetName ? data.presetName : "Custom";
      state.playing = false;
      state.currentStep = -1;
      return state;
    }

    return {
      state: state,
      toggle: toggle,
      setBpm: setBpm,
      setSwing: setSwing,
      clear: clear,
      randomize: randomize,
      loadPreset: loadPreset,
      serialize: serialize,
      deserialize: deserialize
    };
  }

  window.SwarmBeats = window.SwarmBeats || {};
  window.SwarmBeats.Sequencer = { create: create };
})();
