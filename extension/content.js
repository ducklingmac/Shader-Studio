// Runs on YouTube. Draws the active effect on a WebGL canvas over the video.
(() => {
  'use strict';
  if (window.__shaderStudioLoaded) return;
  window.__shaderStudioLoaded = true;

  const log = (...a) => console.log('[Shader Studio]', ...a);

  const state = { enabled: true, activeId: SS.DEFAULT_EFFECTS[0].id, effects: null };
  let ready = false;
  let rt = null;            // current renderer
  let appliedCode = null;

  // ---------- which code is active ----------
  function currentCode() {
    const list = state.effects && state.effects.length ? state.effects : SS.DEFAULT_EFFECTS;
    const fx = list.find((e) => e.id === state.activeId) || list[0];
    return fx.code;
  }

  function applyCode() {
    if (!rt) return;
    const code = currentCode();
    if (code === appliedCode && rt.prog) return;
    if (rt.setCode(code)) {
      appliedCode = code;
      return;
    }
    if (!rt.prog) {
      // nothing valid yet: fall back to the first built-in effect
      rt.setCode(SS.DEFAULT_EFFECTS[0].code);
      appliedCode = null;
    }
  }

  // ---------- audio analysis ----------
  function ensureAudio(video) {
    if (video.__ssAudio) return video.__ssAudio;
    if (video.__ssAudio === null) return null;
    // Wait for a user gesture so routing the video through Web Audio never mutes it.
    const ua = navigator.userActivation;
    if (ua && !ua.hasBeenActive) return null;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaElementSource(video);
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      an.smoothingTimeConstant = 0.6;
      src.connect(an);
      an.connect(ctx.destination); // keep the sound audible
      const resume = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, resume, true));
      video.addEventListener('play', resume);
      resume();
      video.__ssAudio = { an, data: new Uint8Array(an.frequencyBinCount) };
    } catch (e) {
      log('Audio analysis unavailable (effects still run):', e);
      video.__ssAudio = null;
    }
    return video.__ssAudio;
  }

  const A = { bass: 0, mid: 0, treble: 0, beat: 0, avg: 0.3, spin: 0 };
  const band = (d, a, b) => {
    let s = 0;
    for (let i = a; i < b; i++) s += d[i];
    return s / ((b - a) * 255);
  };
  const follow = (cur, target, up, down) => cur + (target - cur) * (target > cur ? up : down);

  // ---------- renderer ----------
  function createRenderer(video, player) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;pointer-events:none;z-index:10;';
    player.appendChild(canvas);

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) {
      canvas.remove();
      log('WebGL not available');
      return null;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const r = { video, player, canvas, gl, prog: null, u: {}, drawn: false, failed: false, videoHidden: false };

    r.setCode = (code) => {
      const res = SS.compile(gl, code);
      if (res.error) {
        log('Effect has an error:\n' + res.error);
        return false;
      }
      if (r.prog) gl.deleteProgram(r.prog);
      r.prog = res.program;
      gl.useProgram(r.prog);
      const loc = gl.getAttribLocation(r.prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      r.u = {};
      for (const n of SS.UNIFORMS) r.u[n] = gl.getUniformLocation(r.prog, n);
      gl.uniform1i(r.u.uVideo, 0);
      return true;
    };

    // a new video (next track) may be readable again
    video.addEventListener('loadstart', () => { r.failed = false; });
    return r;
  }

  function destroy(r) {
    try {
      r.canvas.remove();
      r.video.style.opacity = '';
    } catch (e) { /* ignore */ }
  }

  function setVideoHidden(r, hidden) {
    if (r.videoHidden === hidden) return;
    r.videoHidden = hidden;
    r.video.style.opacity = hidden ? '0' : '';
  }

  // ---------- main loop ----------
  let last = performance.now();
  const t0 = last;

  function frame() {
    requestAnimationFrame(frame);
    const r = rt;
    if (!r) return;

    if (!state.enabled || r.failed || !r.prog) {
      r.canvas.style.display = 'none';
      setVideoHidden(r, false);
      return;
    }
    r.canvas.style.display = '';
    const { video, player, canvas, gl, u } = r;
    if (video.readyState < 2) return;

    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    // audio
    const audio = ensureAudio(video);
    if (audio && !video.paused) {
      audio.an.getByteFrequencyData(audio.data);
      const d = audio.data;
      const b = band(d, 1, 5), m = band(d, 5, 40), t = band(d, 40, 140);
      A.bass = follow(A.bass, b, 0.7, 0.12);
      A.mid = follow(A.mid, m, 0.5, 0.1);
      A.treble = follow(A.treble, t, 0.5, 0.1);
      A.avg = A.avg * 0.97 + b * 0.03;
      if (b > A.avg * 1.35 && b > 0.55) A.beat = 1;
    } else {
      A.bass *= 0.9; A.mid *= 0.9; A.treble *= 0.9;
    }
    A.beat *= 0.88;
    A.spin += dt * (0.2 + A.bass * 1.4);

    // fit the canvas exactly over the video
    const pr = player.getBoundingClientRect();
    const vr = video.getBoundingClientRect();
    if (vr.width < 2 || vr.height < 2) return;
    canvas.style.left = vr.left - pr.left + 'px';
    canvas.style.top = vr.top - pr.top + 'px';
    canvas.style.width = vr.width + 'px';
    canvas.style.height = vr.height + 'px';
    const w = Math.round(vr.width * devicePixelRatio);
    const h = Math.round(vr.height * devicePixelRatio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    } catch (err) {
      r.failed = true; // e.g. DRM-protected video can't be read by WebGL
      log('Cannot read this video into WebGL:', err);
      return;
    }

    gl.uniform2f(u.uResolution, w, h);
    gl.uniform1f(u.uTime, (now - t0) / 1000);
    gl.uniform1f(u.uSpin, A.spin);
    gl.uniform1f(u.uBass, A.bass);
    gl.uniform1f(u.uMid, A.mid);
    gl.uniform1f(u.uTreble, A.treble);
    gl.uniform1f(u.uBeat, A.beat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!r.drawn) {
      r.drawn = true;
      log('first frame drawn');
    }
    setVideoHidden(r, true); // hide the original only after a good draw
  }

  // ---------- attach to YouTube's player (it is a single-page app) ----------
  function ensure() {
    if (!ready) return;
    const player = document.querySelector('#movie_player');
    const video = player && player.querySelector('video.html5-main-video');
    if (!player || !video) return;
    if (rt && rt.video === video && rt.canvas.isConnected) return;
    if (rt) destroy(rt);
    rt = createRenderer(video, player);
    appliedCode = null;
    if (rt) applyCode();
  }

  // ---------- settings ----------
  chrome.storage.local.get(['enabled', 'activeId', 'effects']).then((s) => {
    if (typeof s.enabled === 'boolean') state.enabled = s.enabled;
    if (s.activeId) state.activeId = s.activeId;
    if (Array.isArray(s.effects)) state.effects = s.effects;
    ready = true;
    ensure();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.enabled) state.enabled = changes.enabled.newValue !== false;
    if (changes.activeId && changes.activeId.newValue) state.activeId = changes.activeId.newValue;
    if (changes.effects && Array.isArray(changes.effects.newValue)) state.effects = changes.effects.newValue;
    applyCode();
  });

  // Alt+E toggles the effect
  window.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyE') {
      e.preventDefault();
      chrome.storage.local.set({ enabled: !state.enabled });
    }
  }, true);

  setInterval(ensure, 800);
  requestAnimationFrame(frame);
  log('loaded');
})();
