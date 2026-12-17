(function () {
  "use strict";

  var root = typeof window !== "undefined" ? window : {};
  root.SwarmBeats = root.SwarmBeats || {};

  function create(canvas, engine) {
    var rafId = null;
    var running = false;
    var startTime = 0;
    var timeData = null;
    var freqData = null;

    function isUsableCanvas() {
      return !!(canvas && typeof canvas.getContext === "function");
    }

    function resize(ctx) {
      var dpr = Math.max(1, Math.min(3, root.devicePixelRatio || 1));
      var rect = typeof canvas.getBoundingClientRect === "function"
        ? canvas.getBoundingClientRect()
        : null;
      var cssWidth = Math.max(1, Math.round(
        (rect && rect.width) || canvas.clientWidth || canvas.width || 640
      ));
      var cssHeight = Math.max(1, Math.round(
        (rect && rect.height) || canvas.clientHeight || canvas.height || 180
      ));
      var width = Math.round(cssWidth * dpr);
      var height = Math.round(cssHeight * dpr);

      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width: cssWidth, height: cssHeight };
    }

    function drawBackground(ctx, width, height) {
      var gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, "#120826");
      gradient.addColorStop(0.55, "#1b0b3b");
      gradient.addColorStop(1, "#070313");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.strokeStyle = "rgba(0, 229, 255, 0.13)";
      ctx.lineWidth = 1;
      var horizon = height * 0.72;
      var i;
      for (i = 0; i <= 8; i += 1) {
        var y = horizon + (height - horizon) * Math.pow(i / 8, 1.7);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      for (i = -8; i <= 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(width / 2 + i * width * 0.035, horizon);
        ctx.lineTo(width / 2 + i * width * 0.16, height);
        ctx.stroke();
      }
      ctx.restore();
    }

    function ensureBuffers(analyser) {
      var timeSize = analyser.fftSize || 2048;
      var freqSize = analyser.frequencyBinCount || 1024;
      if (!timeData || timeData.length !== timeSize) {
        timeData = new Uint8Array(timeSize);
      }
      if (!freqData || freqData.length !== freqSize) {
        freqData = new Uint8Array(freqSize);
      }
    }

    function drawFrequencyBars(ctx, width, height, now) {
      var analyser = engine && engine.analyser;
      var barCount = Math.max(24, Math.min(72, Math.floor(width / 12)));
      var gap = 2;
      var barWidth = Math.max(2, (width - gap * (barCount + 1)) / barCount);
      var baseline = height - 8;
      var maxBarHeight = Math.max(12, height * 0.58);
      var i;

      if (analyser && typeof analyser.getByteFrequencyData === "function") {
        ensureBuffers(analyser);
        analyser.getByteFrequencyData(freqData);
      }

      for (i = 0; i < barCount; i += 1) {
        var level;
        if (freqData && analyser) {
          // Log-ish mapping gives the low end, where drums and bass live,
          // more visual room than a straight linear bin spread.
          var ratio = i / Math.max(1, barCount - 1);
          var bin = Math.floor(Math.pow(ratio, 1.65) * (freqData.length - 1));
          level = freqData[bin] / 255;
        } else {
          var t = (now - startTime) / 1000;
          level = 0.08 + 0.05 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 0.42));
        }
        var barHeight = Math.max(2, level * maxBarHeight);
        var x = gap + i * (barWidth + gap);
        var y = baseline - barHeight;
        var hue = 315 - (i / Math.max(1, barCount - 1)) * 135;
        ctx.fillStyle = "hsla(" + hue + ", 100%, " + (52 + level * 18) + "%, 0.82)";
        ctx.shadowColor = "hsla(" + hue + ", 100%, 65%, 0.75)";
        ctx.shadowBlur = 8;
        ctx.fillRect(x, y, barWidth, barHeight);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.fillRect(x, y, barWidth, Math.min(2, barHeight));
      }
    }

    function drawWaveform(ctx, width, height, now) {
      var analyser = engine && engine.analyser;
      var mid = height * 0.38;
      var amplitude = height * 0.25;
      var points = Math.max(64, Math.min(512, Math.floor(width)));
      var i;

      if (analyser && typeof analyser.getByteTimeDomainData === "function") {
        ensureBuffers(analyser);
        analyser.getByteTimeDomainData(timeData);
      }

      ctx.save();
      ctx.beginPath();
      for (i = 0; i < points; i += 1) {
        var x = (i / Math.max(1, points - 1)) * width;
        var value;
        if (timeData && analyser) {
          var index = Math.floor((i / Math.max(1, points - 1)) * (timeData.length - 1));
          value = (timeData[index] - 128) / 128;
        } else {
          var t = (now - startTime) / 1000;
          value = Math.sin(i * 0.11 + t * 3.4) * 0.09 +
            Math.sin(i * 0.031 - t * 1.7) * 0.05;
        }
        var y = mid + value * amplitude;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "rgba(0, 229, 255, 0.95)";
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 43, 214, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    function draw(now) {
      if (!running) return;
      rafId = root.requestAnimationFrame(draw);
      if (!isUsableCanvas()) return;
      var ctx = canvas.getContext("2d");
      if (!ctx) return;
      var size = resize(ctx);
      drawBackground(ctx, size.width, size.height);
      drawFrequencyBars(ctx, size.width, size.height, now || 0);
      drawWaveform(ctx, size.width, size.height, now || 0);
    }

    function start() {
      if (running || !isUsableCanvas() ||
          typeof root.requestAnimationFrame !== "function") {
        return;
      }
      running = true;
      startTime = typeof performance !== "undefined" && performance.now
        ? performance.now()
        : Date.now();
      rafId = root.requestAnimationFrame(draw);
    }

    function stop() {
      running = false;
      if (rafId !== null && typeof root.cancelAnimationFrame === "function") {
        root.cancelAnimationFrame(rafId);
      }
      rafId = null;
    }

    return { start: start, stop: stop };
  }

  root.SwarmBeats.Visualizer = { create: create };
}());
