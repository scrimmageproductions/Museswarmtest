(function () {
  "use strict";

  window.SwarmBeats = window.SwarmBeats || {};

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function create(engine) {
    var current = null; // mono voice: { oscs: [], gain: GainNode, filter: BiquadFilterNode }

    function stopCurrent(time) {
      if (!current) return;
      var voice = current;
      current = null;
      try {
        voice.gain.gain.cancelScheduledValues(time);
        voice.gain.gain.setTargetAtTime(0.0001, time, 0.012);
        voice.oscs.forEach(function (osc) {
          try { osc.stop(time + 0.08); } catch (e) { /* already stopped */ }
        });
      } catch (e) { /* never throw */ }
    }

    function note(midi, time, dur) {
      try {
        if (!engine || !engine.ctx || !engine.master) return;
        if (typeof midi !== "number" || !isFinite(midi)) return;
        var ctx = engine.ctx;
        var start = (typeof time === "number" && isFinite(time)) ? time : ctx.currentTime;
        var length = (typeof dur === "number" && isFinite(dur) && dur > 0) ? dur : 0.22;
        var freq = midiToFreq(midi);

        stopCurrent(start);

        var filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 7;
        // Filter envelope: bright attack sweep down to a warm sustain.
        var peak = Math.min(4200, Math.max(900, freq * 18));
        var floor = Math.max(220, freq * 4);
        filter.frequency.setValueAtTime(peak, start);
        filter.frequency.exponentialRampToValueAtTime(floor, start + Math.min(0.18, length));

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.55, start + 0.008);
        gain.gain.setTargetAtTime(0.32, start + 0.01, 0.05);
        gain.gain.setTargetAtTime(0.0001, start + Math.max(0.03, length - 0.03), 0.018);

        var saw = ctx.createOscillator();
        saw.type = "sawtooth";
        saw.frequency.setValueAtTime(freq, start);

        var square = ctx.createOscillator();
        square.type = "square";
        square.frequency.setValueAtTime(freq, start);
        var squareGain = ctx.createGain();
        squareGain.gain.value = 0.35;

        saw.connect(filter);
        square.connect(squareGain);
        squareGain.connect(filter);
        filter.connect(gain);
        gain.connect(engine.master);

        var end = start + length + 0.12;
        saw.start(start);
        square.start(start);
        saw.stop(end);
        square.stop(end);

        current = { oscs: [saw, square], gain: gain, filter: filter };
        saw.onended = function () {
          try {
            saw.disconnect(); square.disconnect(); squareGain.disconnect();
            filter.disconnect(); gain.disconnect();
          } catch (e) { /* ignore */ }
          if (current && current.gain === gain) current = null;
        };
      } catch (e) { /* voices must never throw, even if ctx is suspended */ }
    }

    return { note: note };
  }

  window.SwarmBeats.Bass = { create: create };
})();
