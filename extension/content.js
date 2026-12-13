// Runs on www.youtube.com only. Draws the chosen effect over the video and/or an
// ambient glow behind it. Everything happens locally: no network access, no remote code.
(() => {
  'use strict';
  if (window.__shaderStudioLoaded) return;
  window.__shaderStudioLoaded = true;

  const log = (...a) => console.log('[Shader Studio]', ...a);
  const CYCLE = ['both', 'effect', 'ambient', 'off'];
  const MODE_NAMES = { both: 'Effect + Ambient', effect: 'Effect only', ambient: 'Ambient only', off: 'Off' };

  const state = {
    mode: 'both',
    perf: 'balanced',
    flashes: true,
    activeId: SS.DEFAULT_EFFECTS[0].id,
    effects: null,
    ambient: { ...SS.DEFAULT_AMBIENT }
  };
  const P = () => SS.PERF[state.perf] || SS.PERF.balanced;

  let ready = false;
  let rt = null;            // current renderer (one per video element)
  let appliedCode = null;

  // ---------- which code is active ----------
  function currentCode() {
    const list = state.effects && state.effects.length ? state.effects : SS.DEFAULT_EFFECTS;
    return SS.pickActive(list, state.activeId).code;
  }

  function applyCode() {
    if (!rt || !rt.gl) return;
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

  // ---------- audio analysis (in memory only; the sound is never recorded or sent anywhere) ----------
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
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.6;
      src.connect(an);
      an.connect(ctx.destination); // keep the sound audible
      const resume = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, resume, true));
      video.addEventListener('play', resume);
      resume();
      video.__ssAudio = { ctx, an, data: new Uint8Array(an.frequencyBinCount) };
    } catch (e) {
      log('Audio analysis unavailable (effects still run):', e);
      video.__ssAudio = null;
    }
    return video.__ssAudio;
  }

  // What the effects can hear. bass / mid / treble / beat / spin are the original
  // variables; level, the 64-band spectrum and the flash are for visualizer effects.
  const A = { bass: 0, mid: 0, treble: 0, beat: 0, avg: 0.3, spin: 0, flash: 0, burstT: -1e9, burstId: 0 };
  const spectrum = SSAudio.createSpectrum();
  const flashGov = SSAudio.createFlashGovernor();

  // average of the FFT bytes between two frequencies, 0..1
  const bandMean = (d, binHz, f0, f1) => {
    const a = Math.max(1, Math.round(f0 / binHz));
    const b = Math.min(d.length, Math.max(a + 1, Math.round(f1 / binHz)));
    let s = 0;
    for (let i = a; i < b; i++) s += d[i];
    return s / ((b - a) * 255);
  };
  const follow = (cur, target, up, down) => cur + (target - cur) * (target > cur ? up : down);

  function updateAudio(video, dt, now, wantAudio) {
    const audio = wantAudio ? ensureAudio(video) : null;
    const live = !!audio && !video.paused && audio.ctx.state === 'running';
    if (live) {
      audio.an.getByteFrequencyData(audio.data);
      const d = audio.data;
      const binHz = audio.ctx.sampleRate / audio.an.fftSize;
      const b = bandMean(d, binHz, 94, 469);
      const m = bandMean(d, binHz, 469, 3750);
      const t = bandMean(d, binHz, 3750, 13125);
      A.bass = follow(A.bass, b, 0.7, 0.12);
      A.mid = follow(A.mid, m, 0.5, 0.1);
      A.treble = follow(A.treble, t, 0.5, 0.1);
      A.avg = A.avg * 0.97 + b * 0.03;
      if (b > A.avg * 1.35 && b > 0.55) A.beat = 1;
      // a "burst" for show effects: on a strong beat, at least 1.5 s after the last one;
      // if 2.5 s pass in loud music without one, the next rising hit will do (3.5 s at the latest)
      const gap = now - A.burstT;
      const strong = b > A.avg * 1.35 && b > 0.55;
      const rising = b > (A.prevB || 0) + 0.02 && b > A.avg && spectrum.level > 0.2;
      if (gap >= 1500 && (strong || (gap >= 2500 && rising) || (gap >= 3500 && spectrum.level > 0.2))) { A.burstT = now; A.burstId++; }
      A.prevB = b;
      // a full-screen flash needs a stronger hit, and the governor limits how often one may fire
      if (state.flashes && b > A.avg * 1.5 && b > 0.62) flashGov.trigger(now);
      spectrum.update(d, audio.ctx.sampleRate, audio.an.fftSize, dt);
    } else {
      A.bass *= 0.9; A.mid *= 0.9; A.treble *= 0.9;
      spectrum.update(null, 48000, 1024, dt);
    }
    A.beat *= 0.88;
    A.spin += dt * (0.2 + A.bass * 1.4);
    A.flash = state.flashes ? flashGov.update(now) : 0;
    return audio;
  }

  // ---------- renderer (WebGL is only created once an effect is actually shown) ----------
  const BLIT_VERT = `attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const BLIT_FRAG = `precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(uTex, vUv).rgb, 1.0); }`;

  function setTexParams(gl) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  function makeTarget(gl, w, h) {
    gl.activeTexture(gl.TEXTURE3); // a spare unit, so the video and spectrum bindings stay untouched
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    setTexParams(gl);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, complete };
  }

  function createRenderer(video, player) {
    const r = {
      video, player, canvas: null, gl: null, prog: null, u: {}, usage: SS.usage(''),
      blit: null, blitTex: null, videoTex: null, specTex: null, feedback: null, noFeedback: false,
      needClear: false, hintShown: false,
      drawn: false, failed: false, videoHidden: false, lastRender: 0
    };

    r.initGL = () => {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;pointer-events:none;z-index:10;';
      player.appendChild(canvas);
      const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
      if (!gl) {
        canvas.remove();
        log('WebGL not available');
        return false;
      }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.activeTexture(gl.TEXTURE0);
      r.videoTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, r.videoTex);
      setTexParams(gl);
      gl.activeTexture(gl.TEXTURE1);
      r.specTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, r.specTex);
      setTexParams(gl);

      // the tiny program that copies the feedback buffer to the screen
      const mk = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const bp = gl.createProgram();
      gl.attachShader(bp, mk(gl.VERTEX_SHADER, BLIT_VERT));
      gl.attachShader(bp, mk(gl.FRAGMENT_SHADER, BLIT_FRAG));
      gl.bindAttribLocation(bp, 0, 'aPos');
      gl.linkProgram(bp);
      r.blit = bp;
      r.blitTex = gl.getUniformLocation(bp, 'uTex');

      r.canvas = canvas;
      r.gl = gl;
      return true;
    };

    r.setCode = (code) => {
      const gl = r.gl;
      const res = SS.compile(gl, code);
      if (res.error) {
        log('Effect has an error:\n' + res.error);
        return false;
      }
      if (r.prog) gl.deleteProgram(r.prog);
      r.prog = res.program;
      r.usage = SS.usage(code);
      gl.useProgram(r.prog);
      r.u = {};
      for (const n of SS.UNIFORMS) r.u[n] = gl.getUniformLocation(r.prog, n);
      gl.uniform1i(r.u.uVideo, 0);
      gl.uniform1i(r.u.uSpectrum, 1);
      gl.uniform1i(r.u.uPrev, 2);
      r.needClear = true;      // a new effect starts from a black picture
      if (!r.usage.feedback) r.freeFeedback();
      return true;
    };

    r.freeFeedback = () => {
      const gl = r.gl, f = r.feedback;
      if (!gl || !f) return;
      for (const t of f.t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      r.feedback = null;
    };

    // two pictures the size of the canvas: the effect reads one and draws into the other
    r.ensureFeedback = (w, h) => {
      const gl = r.gl;
      let f = r.feedback;
      if (f && f.w === w && f.h === h) return f;
      r.freeFeedback();
      f = { w, h, cur: 0, t: [makeTarget(gl, w, h), makeTarget(gl, w, h)] };
      if (!f.t[0].complete || !f.t[1].complete) {
        r.noFeedback = true;
        log('This graphics card cannot draw into a texture; effects that need a trail show without it.');
        for (const t of f.t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
        return null;
      }
      r.feedback = f;
      r.needClear = false;
      return f;
    };

    r.clearFeedback = () => {
      const gl = r.gl, f = r.feedback;
      if (!f) return;
      gl.clearColor(0, 0, 0, 1);
      for (const t of f.t) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    // a new video (next track) may be readable again
    video.addEventListener('loadstart', () => { r.failed = false; });
    return r;
  }

  function destroy(r) {
    try {
      if (r.canvas) r.canvas.remove();
      r.video.style.opacity = '';
    } catch (e) { /* ignore */ }
  }

  function setVideoHidden(r, hidden) {
    if (r.videoHidden === hidden) return;
    r.videoHidden = hidden;
    r.video.style.opacity = hidden ? '0' : '';
  }

  function hideEffect(r) {
    if (r.canvas && r.canvas.style.display !== 'none') r.canvas.style.display = 'none';
    setVideoHidden(r, false);
  }

  // ---------- ambient glow behind the player ----------
  // A tiny 64x36 canvas holds the current picture; CSS stretches and blurs it
  // behind the video, so the glow follows whatever is on screen.
  let amb = null;
  const AMB_CSS = `html[data-ss-ambient] body,
html[data-ss-ambient] ytd-app,
html[data-ss-ambient] ytd-page-manager,
html[data-ss-ambient] ytd-watch-flexy,
html[data-ss-ambient] #content { background: transparent !important; }
html[data-ss-ambient] { background-color: var(--ss-bg, #0f0f0f) !important; }`;

  // The page's own background colour (dark or light theme), read before we make it transparent.
  function pageBackground() {
    const els = [document.querySelector('ytd-app'), document.body, document.documentElement];
    for (const el of els) {
      if (!el) continue;
      const c = getComputedStyle(el).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c)) return c;
    }
    return null;
  }

  function ensureAmbient() {
    if (amb && amb.canvas.isConnected) return amb;
    if (!document.getElementById('shader-studio-ambient-style')) {
      const st = document.createElement('style');
      st.id = 'shader-studio-ambient-style';
      st.textContent = AMB_CSS;
      document.head.appendChild(st);
    }
    const canvas = document.createElement('canvas');
    canvas.id = 'shader-studio-ambient';
    canvas.width = 64;
    canvas.height = 36;
    canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:-1;display:none;';
    document.body.appendChild(canvas);
    amb = { canvas, ctx: canvas.getContext('2d'), last: 0, look: '' };
    return amb;
  }

  function hideAmbient() {
    if (amb && amb.canvas.style.display !== 'none') amb.canvas.style.display = 'none';
  }

  function ambientOff() {
    hideAmbient();
    const root = document.documentElement;
    if (root.hasAttribute('data-ss-ambient')) root.removeAttribute('data-ss-ambient');
  }

  function updateAmbient(r, source, now) {
    if (document.fullscreenElement) { // the video fills the screen, no room for a glow
      ambientOff();
      return;
    }
    const cfg = state.ambient;
    const root = document.documentElement;
    const a = ensureAmbient();
    const vr = r.video.getBoundingClientRect();
    if (vr.width < 2 || vr.height < 2 || vr.bottom < 0 || vr.top > innerHeight) {
      hideAmbient();
      return;
    }
    if (!root.hasAttribute('data-ss-ambient')) {
      const bg = pageBackground();
      if (bg) root.style.setProperty('--ss-bg', bg);
      root.setAttribute('data-ss-ambient', '');
    }
    const spread = Math.min(vr.width, vr.height) * (0.1 + cfg.size * 0.5);
    const s = a.canvas.style;
    s.display = '';
    s.left = vr.left - spread + 'px';
    s.top = vr.top - spread + 'px';
    s.width = vr.width + spread * 2 + 'px';
    s.height = vr.height + spread * 2 + 'px';
    const look = 'blur(' + Math.round(spread * 0.6) + 'px) saturate(' + cfg.saturation + ')|' + cfg.intensity;
    if (look !== a.look) {
      a.look = look;
      s.filter = look.split('|')[0];
      s.opacity = String(cfg.intensity);
    }
    const interval = r.video.paused ? 250 : 1000 / P().ambFps; // a paused video barely changes
    if (now - a.last > interval) {
      a.last = now;
      try { a.ctx.drawImage(source, 0, 0, 64, 36); } catch (e) { /* ignore */ }
    }
  }

  // ---------- small on-screen label (mode changes, hints) ----------
  let toastTimer = null;
  function showToast(text, ms) {
    const player = rt && rt.player;
    if (!player) return;
    let t = player.querySelector('.ss-toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'ss-toast';
      t.style.cssText = 'position:absolute;top:14px;left:14px;z-index:60;padding:7px 12px;' +
        'background:rgba(0,0,0,.72);color:#fff;border-radius:8px;font:500 13px system-ui,sans-serif;' +
        'pointer-events:none;transition:opacity .3s;opacity:0;';
      player.appendChild(t);
    }
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.style.opacity = '0'; }, ms || 1400);
  }

  // ---------- main loop ----------
  let last = performance.now();
  const t0 = last;

  function frame() {
    requestAnimationFrame(frame);
    const r = rt;
    if (!r) return;

    const effectOn = state.mode === 'effect' || state.mode === 'both';
    const ambientOn = state.mode === 'ambient' || state.mode === 'both';
    const now = performance.now();

    if (!ambientOn) ambientOff();
    if (document.hidden) return; // tab in the background: do no work

    const video = r.video;

    // no effect: plain video, plus the glow if wanted
    if (!effectOn || r.failed) {
      hideEffect(r);
      if (ambientOn) {
        if (video.readyState >= 2) updateAmbient(r, video, now);
        else hideAmbient();
      }
      return;
    }

    // effect on
    if (video.readyState < 2) return;
    const vr = video.getBoundingClientRect();
    if (vr.width < 2 || vr.height < 2 || vr.bottom < 0 || vr.top > innerHeight) return; // off screen: no work

    if (!r.gl) {
      if (!r.initGL()) {
        r.failed = true;
        return;
      }
      applyCode();
    }
    if (!r.prog) return;

    // frame-rate cap (a paused video only needs a slow refresh)
    const gap = 1000 / (video.paused ? 15 : P().fps) - 3;
    if (now - r.lastRender < gap) return;
    r.lastRender = now;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    const U = r.usage;
    const audio = updateAudio(video, dt, now, U.audio);
    if (U.audio && !audio && video.__ssAudio === undefined && !video.paused && !r.hintShown) {
      r.hintShown = true; // the browser only allows sound analysis after a click or key press
      showToast('Click the page once to start the music reaction', 4000);
    }

    // fit the canvas exactly over the video, at the chosen render resolution
    const { player, canvas, gl, u } = r;
    const pr = player.getBoundingClientRect();
    canvas.style.display = '';
    canvas.style.left = vr.left - pr.left + 'px';
    canvas.style.top = vr.top - pr.top + 'px';
    canvas.style.width = vr.width + 'px';
    canvas.style.height = vr.height + 'px';
    const k = P().scale * devicePixelRatio;
    const cap = Math.min(1, 1920 / (vr.width * k));
    const w = Math.max(2, Math.round(vr.width * k * cap));
    const h = Math.max(2, Math.round(vr.height * k * cap));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    gl.useProgram(r.prog);

    // the video is only uploaded if the effect actually reads it
    if (U.video) {
      try {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, r.videoTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      } catch (err) {
        r.failed = true; // e.g. DRM-protected video can't be read by WebGL
        log('Cannot read this video into WebGL:', err);
        return;
      }
    }
    if (U.spectrum) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, r.specTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, SSAudio.BANDS, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, spectrum.bytes);
    }

    gl.uniform2f(u.uResolution, w, h);
    gl.uniform1f(u.uTime, (now - t0) / 1000);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uSpin, A.spin);
    gl.uniform1f(u.uBass, A.bass);
    gl.uniform1f(u.uMid, A.mid);
    gl.uniform1f(u.uTreble, A.treble);
    gl.uniform1f(u.uBeat, A.beat);
    gl.uniform1f(u.uLevel, spectrum.level);
    gl.uniform1f(u.uFlash, A.flash);
    gl.uniform1f(u.uBurstAge, Math.min((now - A.burstT) / 1000, 99));
    gl.uniform1f(u.uBurstId, A.burstId);

    const fb = U.feedback && !r.noFeedback ? r.ensureFeedback(w, h) : null;
    if (fb) {
      if (r.needClear) { r.clearFeedback(); r.needClear = false; }
      // draw into one picture while reading the other, then copy the new one to the screen
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fb.t[1 - fb.cur].tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.t[fb.cur].fb);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(r.blit);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, fb.t[fb.cur].tex);
      gl.uniform1i(r.blitTex, 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      fb.cur = 1 - fb.cur;
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (ambientOn) updateAmbient(r, canvas, now); // right after drawing, while the frame is still readable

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
    if (rt && rt.video === video && rt.player === player && player.isConnected) return;
    if (rt) destroy(rt);
    rt = createRenderer(video, player);
    appliedCode = null;
  }

  // ---------- settings (chrome.storage.local: stays on this device, never synced) ----------
  const KEYS = ['mode', 'perf', 'flashes', 'activeId', 'effects', 'ambient', 'enabled'];

  chrome.storage.local.get(KEYS).then((s) => {
    state.mode = SS.resolveMode(s);
    if (SS.PERF[s.perf]) state.perf = s.perf;
    state.flashes = s.flashes !== false;
    if (s.ambient) state.ambient = { ...SS.DEFAULT_AMBIENT, ...s.ambient };
    if (s.activeId) state.activeId = s.activeId;
    if (Array.isArray(s.effects)) state.effects = SS.syncEffects(s.effects).effects;
    ready = true;
    ensure();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.mode && SS.MODES.includes(changes.mode.newValue) && changes.mode.newValue !== state.mode) {
      state.mode = changes.mode.newValue;
      showToast(MODE_NAMES[state.mode]);
    }
    if (changes.perf && SS.PERF[changes.perf.newValue]) state.perf = changes.perf.newValue;
    if (changes.flashes) {
      state.flashes = changes.flashes.newValue !== false;
      if (!state.flashes) flashGov.reset();
    }
    if (changes.ambient) state.ambient = { ...SS.DEFAULT_AMBIENT, ...(changes.ambient.newValue || {}) };
    if (changes.activeId && changes.activeId.newValue) state.activeId = changes.activeId.newValue;
    if (changes.effects && Array.isArray(changes.effects.newValue)) state.effects = SS.syncEffects(changes.effects.newValue).effects;
    applyCode();
  });

  // Alt+E cycles: Effect + Ambient -> Effect only -> Ambient only -> Off
  window.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyE') {
      e.preventDefault();
      const next = CYCLE[(CYCLE.indexOf(state.mode) + 1) % CYCLE.length];
      chrome.storage.local.set({ mode: next });
    }
  }, true);

  setInterval(ensure, 800);
  requestAnimationFrame(frame);
  log('loaded');
})();
