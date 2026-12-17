(function () {
  "use strict";

  var STEPS = 16;
  var STORAGE_KEY = "swarm-beats-user-preset";
  var DRUM_TRACKS = ["kick", "snare", "hat", "openHat"];

  // Drum patterns are written as 16-character strings, one char per 16th
  // note: "x" is a hit, "." is a rest. Bass/chords are explicit 16-slot
  // arrays of midi notes / chord names with null for rests.
  function drumRow(pattern) {
    var row = [];
    for (var i = 0; i < STEPS; i++) row.push(pattern.charAt(i) === "x");
    return row;
  }

  function cloneTracks(tracks) {
    var out = {};
    DRUM_TRACKS.concat(["bass", "chords"]).forEach(function (name) {
      out[name] = tracks[name].slice();
    });
    return out;
  }

  function clonePreset(preset) {
    return {
      name: preset.name,
      bpm: preset.bpm,
      swing: preset.swing,
      tracks: cloneTracks(preset.tracks)
    };
  }

  function emptyTracks() {
    return {
      kick: drumRow("................"),
      snare: drumRow("................"),
      hat: drumRow("................"),
      openHat: drumRow("................"),
      bass: new Array(STEPS).fill(null),
      chords: new Array(STEPS).fill(null)
    };
  }

  // Coerce arbitrary input (e.g. from localStorage) into the full contract
  // track shape, so a corrupt or partial save can never break playback.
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

  function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  var list = [
    {
      // Driving four-on-the-floor, offbeat hats, eighth-note bass following
      // an Am - F - C - G progression, one chord stab per quarter.
      name: "Synthwave",
      bpm: 112,
      swing: 0.08,
      tracks: {
        kick:    drumRow("x...x...x...x..."),
        snare:   drumRow("....x.......x..."),
        hat:     drumRow("..x...x...x....."),
        openHat: drumRow("..............x."),
        bass: [45, null, 45, null, 41, null, 41, null,
               36, null, 36, null, 43, null, 43, null],
        chords: ["Am", null, null, null, "F", null, null, null,
                 "C", null, null, null, "G", null, null, null]
      }
    },
    {
      // Slow, heavily swung, sparse kick with a lazy backbeat; dusty
      // Dm - Am - F - G chords and a laid-back root-note bassline.
      name: "Lo-Fi",
      bpm: 78,
      swing: 0.32,
      tracks: {
        kick:    drumRow("x......x..x....."),
        snare:   drumRow("....x.......x..."),
        hat:     drumRow("x.x.x.x.x.x.x.x."),
        openHat: drumRow("..............x."),
        bass: [38, null, null, null, null, null, 38, null,
               41, null, null, null, 43, null, 45, null],
        chords: ["Dm", null, null, null, null, null, "Am", null,
                 "F", null, null, null, "G", null, null, null]
      }
    },
    {
      // Fast four-on-the-floor with offbeat hats and a relentless 16th-note
      // acid bassline in A minor, octave jumps and all.
      name: "Acid",
      bpm: 132,
      swing: 0,
      tracks: {
        kick:    drumRow("x...x...x...x..."),
        snare:   drumRow("....x.......x..."),
        hat:     drumRow("..x...x...x....."),
        openHat: drumRow("..............x."),
        bass: [45, 45, 57, 45, 45, 48, 45, 45,
               45, 45, 57, 45, 50, 48, 45, 43],
        chords: ["Am", null, null, null, null, null, null, null,
                 "Am", null, null, null, null, null, "Em", null]
      }
    },
    {
      // Half-time trap feel at 140: snare only on step 8, booming sparse
      // kick, rolling 16th hats, deep sub bass roots, moody Em stabs.
      name: "Trap",
      bpm: 140,
      swing: 0.12,
      tracks: {
        kick:    drumRow("x.....x...x....."),
        snare:   drumRow("........x......."),
        hat:     drumRow("x.xxx.x.x.xxx.xx"),
        openHat: drumRow("...............x"),
        bass: [36, null, null, null, null, null, 36, null,
               null, null, 34, null, null, null, 31, null],
        chords: ["Em", null, null, null, null, null, null, null,
                 null, null, "C", null, null, null, null, null]
      }
    }
  ];

  function save(state) {
    try {
      if (!state || typeof state !== "object") return false;
      var preset = {
        name: "User",
        bpm: Math.round(clampNumber(state.bpm, 60, 180, 112)),
        swing: clampNumber(state.swing, 0, 0.5, 0.08),
        tracks: normalizeTracks(state.tracks)
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preset));
      return true;
    } catch (e) {
      return false;
    }
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object") return null;
      return {
        name: typeof data.name === "string" && data.name ? data.name : "User",
        bpm: Math.round(clampNumber(data.bpm, 60, 180, 112)),
        swing: clampNumber(data.swing, 0, 0.5, 0.08),
        tracks: normalizeTracks(data.tracks)
      };
    } catch (e) {
      return null;
    }
  }

  window.SwarmBeats = window.SwarmBeats || {};
  // Hand out deep copies of the built-ins so callers can never mutate the
  // library itself by editing a loaded preset's tracks in place.
  window.SwarmBeats.Presets = {
    list: list.map(clonePreset),
    save: save,
    load: load
  };
})();
