(function () {
  "use strict";

  var root = typeof window !== "undefined" ? window : {};
  root.SwarmBeats = root.SwarmBeats || {};

  var TRACKS = [
    { key: "kick", label: "Kick" },
    { key: "snare", label: "Snare" },
    { key: "hat", label: "Hat" },
    { key: "openHat", label: "Open" },
    { key: "bass", label: "Bass" },
    { key: "chords", label: "Chords" }
  ];
  var PRESETS = ["Synthwave", "Lo-Fi", "Acid", "Trap"];
  var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  function noteName(midi) {
    if (typeof midi !== "number" || !isFinite(midi)) return "";
    var n = Math.round(midi);
    return NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  }

  function create(rootEl, sequencer, callbacks) {
    callbacks = callbacks || {};
    var activeStep = -1;
    var stepButtons = {}; // trackKey -> [button x16]

    rootEl.innerHTML =
      '<div class="sb-ui">' +
        '<div class="sb-transport">' +
          '<button type="button" class="sb-btn sb-play" data-act="play" aria-label="Play or stop">▶ Play</button>' +
          '<label class="sb-field">Preset ' +
            '<select class="sb-select" data-act="preset" aria-label="Preset">' +
              PRESETS.map(function (p) {
                return '<option value="' + p + '">' + p + "</option>";
              }).join("") +
            "</select></label>" +
          '<button type="button" class="sb-btn" data-act="clear">Clear</button>' +
          '<button type="button" class="sb-btn" data-act="random">Randomize</button>' +
          '<button type="button" class="sb-btn" data-act="save">Save</button>' +
          '<button type="button" class="sb-btn" data-act="load">Load</button>' +
          '<button type="button" class="sb-btn" data-act="mute" aria-pressed="false" aria-label="Mute">Mute</button>' +
        "</div>" +
        '<div class="sb-sliders">' +
          '<label class="sb-field sb-slider-field">BPM ' +
            '<input type="range" data-act="bpm" min="60" max="180" step="1" aria-label="Tempo in beats per minute"> ' +
            '<span class="sb-readout" data-out="bpm"></span></label>' +
          '<label class="sb-field sb-slider-field">Swing ' +
            '<input type="range" data-act="swing" min="0" max="50" step="1" aria-label="Swing percent"> ' +
            '<span class="sb-readout" data-out="swing"></span></label>' +
          '<label class="sb-field sb-slider-field">Volume ' +
            '<input type="range" data-act="volume" min="0" max="100" step="1" aria-label="Volume percent"> ' +
            '<span class="sb-readout" data-out="volume"></span></label>' +
        "</div>" +
        '<div class="sb-grid-wrap"><div class="sb-grid" role="group" aria-label="16 step sequencer grid"></div></div>' +
        '<p class="sb-hint">Tap steps to toggle drums. Bass and chord cells cycle through notes/chords, then off.</p>' +
      "</div>";

    var grid = rootEl.querySelector(".sb-grid");
    TRACKS.forEach(function (track) {
      var row = document.createElement("div");
      row.className = "sb-row sb-row-" + track.key;
      var label = document.createElement("span");
      label.className = "sb-row-label";
      label.textContent = track.label;
      row.appendChild(label);
      stepButtons[track.key] = [];
      for (var step = 0; step < 16; step += 1) {
        (function (stepIndex) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "sb-step" + (stepIndex % 4 === 0 ? " sb-beat-start" : "");
          btn.dataset.track = track.key;
          btn.dataset.step = String(stepIndex);
          btn.setAttribute("aria-pressed", "false");
          btn.setAttribute("aria-label", track.label + " step " + (stepIndex + 1));
          btn.addEventListener("click", function () {
            if (sequencer && typeof sequencer.toggle === "function") {
              sequencer.toggle(track.key, stepIndex);
            }
            render();
          });
          stepButtons[track.key].push(btn);
          row.appendChild(btn);
        }(step));
      }
      grid.appendChild(row);
    });

    function el(selector) { return rootEl.querySelector(selector); }
    function call(name, arg) {
      if (typeof callbacks[name] === "function") callbacks[name](arg);
    }

    el('[data-act="play"]').addEventListener("click", function () {
      call("onPlayToggle"); render();
    });
    el('[data-act="clear"]').addEventListener("click", function () {
      call("onClear"); render();
    });
    el('[data-act="random"]').addEventListener("click", function () {
      call("onRandomize"); render();
    });
    el('[data-act="save"]').addEventListener("click", function () { call("onSave"); });
    el('[data-act="load"]').addEventListener("click", function () {
      call("onLoad"); render();
    });
    el('[data-act="mute"]').addEventListener("click", function () {
      call("onMuteToggle"); render();
    });
    el('[data-act="preset"]').addEventListener("change", function (event) {
      call("onPreset", event.target.value); render();
    });
    el('[data-act="bpm"]').addEventListener("input", function (event) {
      call("onBpm", Number(event.target.value)); render();
    });
    el('[data-act="swing"]').addEventListener("input", function (event) {
      call("onSwing", Number(event.target.value) / 100); render();
    });
    el('[data-act="volume"]').addEventListener("input", function (event) {
      call("onVolume", Number(event.target.value) / 100); render();
    });

    function render() {
      var state = (sequencer && sequencer.state) || {};
      var tracks = state.tracks || {};

      var playBtn = el('[data-act="play"]');
      playBtn.textContent = state.playing ? "■ Stop" : "▶ Play";
      playBtn.setAttribute("aria-pressed", state.playing ? "true" : "false");

      var muteBtn = el('[data-act="mute"]');
      muteBtn.textContent = state.muted ? "Unmute" : "Mute";
      muteBtn.setAttribute("aria-pressed", state.muted ? "true" : "false");
      muteBtn.classList.toggle("sb-on", !!state.muted);

      var preset = el('[data-act="preset"]');
      if (state.presetName && PRESETS.indexOf(state.presetName) !== -1) {
        preset.value = state.presetName;
      }

      var bpm = typeof state.bpm === "number" ? state.bpm : 112;
      var swing = typeof state.swing === "number" ? state.swing : 0.08;
      var volume = typeof state.volume === "number" ? state.volume : 0.8;
      el('[data-act="bpm"]').value = String(Math.round(bpm));
      el('[data-out="bpm"]').textContent = Math.round(bpm) + " BPM";
      el('[data-act="swing"]').value = String(Math.round(swing * 100));
      el('[data-out="swing"]').textContent = Math.round(swing * 100) + "%";
      el('[data-act="volume"]').value = String(Math.round(volume * 100));
      el('[data-out="volume"]').textContent = Math.round(volume * 100) + "%";

      TRACKS.forEach(function (track) {
        var cells = tracks[track.key] || [];
        stepButtons[track.key].forEach(function (btn, step) {
          var value = cells[step];
          var on = value !== null && value !== undefined && value !== false;
          btn.classList.toggle("sb-on", on);
          btn.classList.toggle("sb-active", step === activeStep);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
          if (track.key === "bass") btn.textContent = on ? noteName(value) : "";
          else if (track.key === "chords") btn.textContent = on ? String(value) : "";
          else btn.textContent = "";
          btn.setAttribute("aria-label",
            track.label + " step " + (step + 1) + (on ? " on" : " off") +
            (on && btn.textContent ? " " + btn.textContent : ""));
        });
      });
    }

    function setActiveStep(i) {
      activeStep = (typeof i === "number" && i >= 0 && i < 16) ? i : -1;
      TRACKS.forEach(function (track) {
        stepButtons[track.key].forEach(function (btn, step) {
          btn.classList.toggle("sb-active", step === activeStep);
        });
      });
    }

    render();
    return { render: render, setActiveStep: setActiveStep };
  }

  root.SwarmBeats.UI = { create: create };
}());
