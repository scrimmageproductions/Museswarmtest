(function (global) {
  "use strict";

  var SwarmBeats = global.SwarmBeats || (global.SwarmBeats = {});

  var STEPS = 16;
  var LOOKAHEAD_SECONDS = 0.12;
  var TIMER_MS = 25;

  function clamp(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function create() {
    var volume = 0.8;
    var muted = false;

    var timerId = null;
    var uiTimeouts = [];
    var getStateFn = null;
    var onStepFn = null;
    var nextStep = 0;
    var nextStepTime = 0;
    var runGeneration = 0;

    var engine = {
      ctx: null,
      master: null,
      analyser: null,
      resume: resume,
      setVolume: setVolume,
      setMuted: setMuted,
      startScheduler: startScheduler,
      stopScheduler: stopScheduler
    };

    function ensureContext() {
      if (engine.ctx) return engine.ctx;
      var AudioContextCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextCtor) return null;

      var ctx = new AudioContextCtor();
      var master = ctx.createGain();
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      master.gain.value = muted ? 0 : volume;

      master.connect(analyser);
      analyser.connect(ctx.destination);

      engine.ctx = ctx;
      engine.master = master;
      engine.analyser = analyser;
      return ctx;
    }

    function applyGain() {
      if (!engine.ctx || !engine.master) return;
      var target = muted ? 0 : volume;
      var now = engine.ctx.currentTime;
      engine.master.gain.cancelScheduledValues(now);
      engine.master.gain.setTargetAtTime(target, now, 0.02);
    }

    function resume() {
      var ctx = ensureContext();
      if (!ctx) return Promise.resolve(false);
      if (ctx.state === "suspended" && ctx.resume) {
        return ctx.resume().then(function () { return true; });
      }
      return Promise.resolve(true);
    }

    function setVolume(value) {
      volume = clamp(value, 0, 1, volume);
      applyGain();
    }

    function setMuted(value) {
      muted = !!value;
      applyGain();
    }

    function readState() {
      if (!getStateFn) return {};
      try {
        return getStateFn() || {};
      } catch (err) {
        return {};
      }
    }

    function stepDurationSeconds(state) {
      var bpm = clamp(state.bpm, 60, 180, 112);
      return 60 / bpm / 4; // one 16th note
    }

    function scheduleUiStep(step, audioTime, generation) {
      var delayMs = Math.max(0, (audioTime - engine.ctx.currentTime) * 1000);
      var id = global.setTimeout(function () {
        if (generation !== runGeneration) return;
        var state = readState();
        state.currentStep = step;
      }, delayMs);
      uiTimeouts.push(id);
    }

    function schedulerTick(generation) {
      if (generation !== runGeneration || !engine.ctx) return;
      while (nextStepTime < engine.ctx.currentTime + LOOKAHEAD_SECONDS) {
        var state = readState();
        var stepDur = stepDurationSeconds(state);
        var swing = clamp(state.swing, 0, 0.5, 0.08);
        var swingOffset = nextStep % 2 === 1 ? swing * stepDur : 0;
        var audioTime = nextStepTime + swingOffset;
        var step = nextStep;

        if (onStepFn) {
          try {
            onStepFn(step, audioTime);
          } catch (err) {
            // A voice error must not kill the scheduler clock.
          }
        }
        scheduleUiStep(step, audioTime, generation);

        nextStepTime += stepDur;
        nextStep = (nextStep + 1) % STEPS;
      }
    }

    function startScheduler(getState, onStep) {
      stopScheduler();
      getStateFn = typeof getState === "function" ? getState : null;
      onStepFn = typeof onStep === "function" ? onStep : null;
      var generation = runGeneration;

      return resume().then(function (ok) {
        if (!ok || !engine.ctx || generation !== runGeneration) return false;
        nextStep = 0;
        nextStepTime = engine.ctx.currentTime + 0.06;
        schedulerTick(generation);
        timerId = global.setInterval(function () {
          schedulerTick(generation);
        }, TIMER_MS);
        return true;
      });
    }

    function stopScheduler() {
      runGeneration += 1;
      if (timerId !== null) {
        global.clearInterval(timerId);
        timerId = null;
      }
      for (var i = 0; i < uiTimeouts.length; i++) {
        global.clearTimeout(uiTimeouts[i]);
      }
      uiTimeouts = [];
      if (getStateFn) {
        var state = readState();
        state.currentStep = -1;
      }
      getStateFn = null;
      onStepFn = null;
      nextStep = 0;
      nextStepTime = 0;
    }

    return engine;
  }

  SwarmBeats.AudioEngine = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
