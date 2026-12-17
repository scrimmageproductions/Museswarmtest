(function () {
  "use strict";

  window.SwarmBeats = window.SwarmBeats || {};

  var ROOT_MIDI = {
    C: 60, "C#": 61, Db: 61, D: 62, "D#": 63, Eb: 63, E: 64, F: 65,
    "F#": 66, Gb: 66, G: 67, "G#": 68, Ab: 68, A: 69, "A#": 70, Bb: 70, B: 71
  };

  // Semitone intervals from the root for each supported quality.
  var QUALITIES = {
    "": [0, 4, 7],        // major triad
    maj: [0, 4, 7],
    m: [0, 3, 7],         // minor triad
    min: [0, 3, 7],
    "7": [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    "6": [0, 4, 7, 9],
    m6: [0, 3, 7, 9],
    add9: [0, 4, 7, 14]
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // Parse names like "Am", "F", "C#m7", "Bb" into an array of MIDI notes.
  // Returns null for anything unrecognized.
  function parseChord(name) {
    if (typeof name !== "string") return null;
    var match = /^\s*([A-Ga-g])([#b]?)([A-Za-z0-9]*)\s*$/.exec(name);
    if (!match) return null;
    var rootName = match[1].toUpperCase() + match[2];
    var root = ROOT_MIDI[rootName];
    if (typeof root !== "number") return null;
    var quality = match[3];
    var intervals = QUALITIES[quality];
    if (!intervals) return null;
    // Voice the chord around middle C: root, third, fifth (+extensions),
    // with the root doubled an octave up for a fuller pad.
    var notes = intervals.map(function (interval) { return root + interval; });
    notes.push(root + 12);
    return notes;
  }

  function create(engine) {
    function chord(name, time, dur) {
      try {
        if (!engine || !engine.ctx || !engine.master) return;
        var notes = parseChord(name);
        if (!notes) return;
        var ctx = engine.ctx;
        var start = (typeof time === "number" && isFinite(time)) ? time : ctx.currentTime;
        var length = (typeof dur === "number" && isFinite(dur) && dur > 0) ? dur : 0.5;

        var filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 0.8;
        filter.frequency.setValueAtTime(3200, start);
        filter.frequency.exponentialRampToValueAtTime(1400, start + Math.min(0.4, length));

        var gain = ctx.createGain();
        var attack = Math.min(0.04, length * 0.2);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + attack);
        gain.gain.setTargetAtTime(0.10, start + attack, 0.12);
        gain.gain.setTargetAtTime(0.0001, start + Math.max(attack, length - 0.05), 0.06);
        filter.connect(gain);
        gain.connect(engine.master);

        var end = start + length + 0.35;
        var oscs = [];
        notes.forEach(function (midi, index) {
          var freq = midiToFreq(midi);
          // Two gently detuned sawtooths per note for a retro chorus feel,
          // plus a soft triangle an octave-consistent pluck on the root.
          [-6, 6].forEach(function (detuneCents) {
            var osc = ctx.createOscillator();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(freq, start);
            osc.detune.setValueAtTime(detuneCents, start);
            var oscGain = ctx.createGain();
            oscGain.gain.value = 0.5 / notes.length;
            osc.connect(oscGain);
            oscGain.connect(filter);
            osc.start(start);
            osc.stop(end);
            oscs.push(osc);
          });
          if (index === 0) {
            var pluck = ctx.createOscillator();
            pluck.type = "triangle";
            pluck.frequency.setValueAtTime(freq * 2, start);
            var pluckGain = ctx.createGain();
            pluckGain.gain.setValueAtTime(0.10, start);
            pluckGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.25, length));
            pluck.connect(pluckGain);
            pluckGain.connect(filter);
            pluck.start(start);
            pluck.stop(end);
            oscs.push(pluck);
          }
        });

        if (oscs.length) {
          oscs[0].onended = function () {
            try { filter.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ }
          };
        }
      } catch (e) { /* voices must never throw, even if ctx is suspended */ }
    }

    return { chord: chord };
  }

  window.SwarmBeats.Chords = { create: create };
})();
