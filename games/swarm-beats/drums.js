(function (global) {
  "use strict";

  var SwarmBeats = global.SwarmBeats || (global.SwarmBeats = {});

  function create(engine) {
    var noiseBuffer = null;

    function ready() {
      return !!(engine && engine.ctx && engine.master);
    }

    function startTime(time) {
      var now = engine.ctx.currentTime;
      var t = Number(time);
      if (!isFinite(t) || t < now) return now;
      return t;
    }

    function getNoiseBuffer(ctx) {
      if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
        return noiseBuffer;
      }
      var length = Math.max(1, Math.floor(ctx.sampleRate * 1));
      var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
      return buffer;
    }

    function noiseSource(ctx) {
      var src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      src.loop = true;
      return src;
    }

    function kick(time) {
      if (!ready()) return;
      try {
        var ctx = engine.ctx;
        var t = startTime(time);

        var osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(160, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(1.0, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

        osc.connect(gain);
        gain.connect(engine.master);
        osc.start(t);
        osc.stop(t + 0.3);
      } catch (err) {
        // Voices must never throw, even if ctx is suspended.
      }
    }

    function snare(time) {
      if (!ready()) return;
      try {
        var ctx = engine.ctx;
        var t = startTime(time);

        // Noise burst through a bandpass for the snap.
        var noise = noiseSource(ctx);
        var band = ctx.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.value = 1800;
        band.Q.value = 0.8;

        var noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.0001, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.7, t + 0.003);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

        noise.connect(band);
        band.connect(noiseGain);
        noiseGain.connect(engine.master);
        noise.start(t);
        noise.stop(t + 0.2);

        // Short body tone underneath.
        var osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);

        var oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.0001, t);
        oscGain.gain.exponentialRampToValueAtTime(0.45, t + 0.003);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

        osc.connect(oscGain);
        oscGain.connect(engine.master);
        osc.start(t);
        osc.stop(t + 0.14);
      } catch (err) {
        // Voices must never throw, even if ctx is suspended.
      }
    }

    function hatVoice(time, decaySeconds, peak) {
      if (!ready()) return;
      try {
        var ctx = engine.ctx;
        var t = startTime(time);

        var noise = noiseSource(ctx);
        var high = ctx.createBiquadFilter();
        high.type = "highpass";
        high.frequency.value = 7500;
        high.Q.value = 0.7;

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + decaySeconds);

        noise.connect(high);
        high.connect(gain);
        gain.connect(engine.master);
        noise.start(t);
        noise.stop(t + decaySeconds + 0.05);
      } catch (err) {
        // Voices must never throw, even if ctx is suspended.
      }
    }

    function hat(time) {
      hatVoice(time, 0.05, 0.32);
    }

    function openHat(time) {
      hatVoice(time, 0.35, 0.28);
    }

    return {
      kick: kick,
      snare: snare,
      hat: hat,
      openHat: openHat
    };
  }

  SwarmBeats.Drums = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
