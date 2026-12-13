// Sound helpers for the page script. Pure logic: it only looks at numbers it is
// given (the analyser's frequency bytes). It never records, stores or sends sound.
var SSAudio = (function () {
  const BANDS = 64;
  const F_MIN = 40;     // Hz, lowest band starts here
  const F_MAX = 16000;  // Hz, highest band ends here

  // Where each of the 64 log-spaced bands sits in the FFT data (in bin units).
  function makeBandMap(sampleRate, fftSize, count) {
    const bw = sampleRate / fftSize;
    const map = [];
    for (let i = 0; i < count; i++) {
      const f0 = F_MIN * Math.pow(F_MAX / F_MIN, i / count);
      const f1 = F_MIN * Math.pow(F_MAX / F_MIN, (i + 1) / count);
      map.push({ b0: f0 / bw, b1: f1 / bw });
    }
    return map;
  }

  // FFT bytes (0..255) -> band values 0..1 in `out`.
  function bandsFromBytes(d, map, out) {
    const n = map.length;
    const last = d.length - 1;
    for (let i = 0; i < n; i++) {
      const m = map[i];
      let v;
      if (m.b1 - m.b0 < 1) { // narrower than one bin: blend the two neighbouring bins
        const c = Math.max(0, (m.b0 + m.b1) / 2 - 0.5);
        const i0 = Math.min(last, Math.floor(c));
        const i1 = Math.min(last, i0 + 1);
        const fr = c - i0;
        v = d[i0] * (1 - fr) + d[i1] * fr;
      } else {
        const lo = Math.min(last, Math.floor(m.b0));
        const hi = Math.min(last, Math.max(lo, Math.ceil(m.b1) - 1));
        v = 0;
        for (let k = lo; k <= hi; k++) if (d[k] > v) v = d[k];
      }
      let x = (v / 255 - 0.12) / 0.78;       // drop the noise floor
      x = x < 0 ? 0 : x > 1 ? 1 : x;
      const tilt = 1 + 0.9 * (i / (n - 1));   // music falls off towards the treble; lift it
      out[i] = Math.min(1, x * tilt);
    }
  }

  // Keeps the 64 smoothed bands, the overall loudness and an automatic gain
  // (so a quiet video still moves and a loud one does not saturate).
  function createSpectrum() {
    const raw = new Float32Array(BANDS);
    const bands = new Float32Array(BANDS);
    const bytes = new Uint8Array(BANDS);
    let map = null, mapKey = '', peak = 0.2, level = 0;
    return {
      bands, bytes,
      get level() { return level; },
      // data: FFT bytes, or null when no sound is playing
      update(data, sampleRate, fftSize, dt) {
        if (data) {
          const key = sampleRate + ':' + fftSize;
          if (key !== mapKey) { map = makeBandMap(sampleRate, fftSize, BANDS); mapKey = key; }
          bandsFromBytes(data, map, raw);
          let sum = 0;
          for (let i = 0; i < BANDS; i++) sum += raw[i];
          peak = Math.max(peak * Math.exp(-dt / 10), sum / BANDS, 0.04);
        } else {
          raw.fill(0);
          peak = Math.max(peak * Math.exp(-dt / 10), 0.04);
        }
        const gain = Math.min(3.5, Math.max(1, 0.4 / peak));
        let sum = 0;
        for (let i = 0; i < BANDS; i++) {
          const target = Math.min(1, raw[i] * gain);
          const tau = target > bands[i] ? 0.035 : 0.2; // quick to rise, slow to fall
          bands[i] += (target - bands[i]) * (1 - Math.exp(-dt / tau));
          bytes[i] = Math.round(bands[i] * 255);
          if (i < 48) sum += bands[i];
        }
        level = Math.min(1, (sum / 48) * 1.6);
      }
    };
  }

  // Limits full-screen flashes. A "burst" is one flash or two flashes within one
  // second (never more than two per second). After a burst the screen rests for
  // a few seconds before the next one is allowed. Defaults: 2 per second, 4 s rest.
  function createFlashGovernor(options) {
    const o = Object.assign({ maxPerBurst: 2, burstMs: 1000, restMs: 4000, decayMs: 150 }, options);
    let count = 0, burstStart = 0, lastFlash = 0, restUntil = 0;
    let level = 0, lastT = -1;
    return {
      // Ask for a flash. Returns true if one was started.
      trigger(now) {
        if (now < restUntil) return false;
        if (count > 0 && now - burstStart >= o.burstMs) { // the burst is over: rest
          count = 0;
          restUntil = lastFlash + o.restMs;
          if (now < restUntil) return false;
        }
        if (count === 0) burstStart = now;
        count++;
        lastFlash = now;
        level = 1;
        lastT = now; // the flash starts at full strength in this very frame
        if (count >= o.maxPerBurst) { count = 0; restUntil = now + o.restMs; }
        return true;
      },
      // Call every frame. Returns the flash strength 0..1 (sharp attack, fast fade).
      update(now) {
        if (lastT >= 0) level *= Math.exp(-(now - lastT) / o.decayMs);
        lastT = now;
        if (level < 0.01) level = 0;
        return level;
      },
      reset() { count = 0; restUntil = 0; level = 0; lastT = -1; }
    };
  }

  return { BANDS, makeBandMap, bandsFromBytes, createSpectrum, createFlashGovernor };
})();
