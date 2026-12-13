// Shared by the content script and the popup.
// Wraps a user's customEffect() in a full fragment shader and compiles it.
var SS = (function () {
  const VERT = `attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

  // Everything an effect can use. User code is pasted right after this.
  const HEADER = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uVideo;
uniform sampler2D uSpectrum;
uniform sampler2D uPrev;
uniform vec2 uResolution;
uniform float uTime;
uniform float uDt;
uniform float uSpin;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uBeat;
uniform float uLevel;
uniform float uFlash;
uniform float uBurstAge;
uniform float uBurstId;
varying vec2 vUv;
#define PI 3.14159265359
vec3 pick(vec2 uv) {
  uv = 1.0 - abs(1.0 - mod(uv, 2.0));
  return texture2D(uVideo, uv).rgb;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 pickCell(vec2 uv, float cells) {
  vec2 g = vec2(cells, max(cells * uResolution.y / max(uResolution.x, 1.0), 1.0));
  return pick((floor(uv * g) + 0.5) / g);
}
float spec(float x) {
  return texture2D(uSpectrum, vec2(clamp(x, 0.0, 1.0), 0.5)).r;
}
vec3 prev(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec3(0.0);
  return texture2D(uPrev, uv).rgb;
}
vec3 trail(vec2 uv, float keep) {
  return max(prev(uv) * keep - 0.006, 0.0);
}
`;

  const FOOTER = `
void main() { gl_FragColor = vec4(clamp(customEffect(vUv), 0.0, 1.0), 1.0); }`;

  const HEADER_LINES = HEADER.split('\n').length - 1;

  const UNIFORMS = ['uVideo', 'uSpectrum', 'uPrev', 'uResolution', 'uTime', 'uDt', 'uSpin',
    'uBass', 'uMid', 'uTreble', 'uBeat', 'uLevel', 'uFlash', 'uBurstAge', 'uBurstId'];

  // What an effect needs, found by looking at its code (comments ignored).
  // The page script only does the work an effect asks for: no video upload if it
  // never calls pick(), no audio analysis if it uses no sound variable, and no
  // feedback buffer unless it reads prev() or trail().
  function usage(code) {
    const s = String(code).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    return {
      video: /\b(pick|pickCell)\s*\(/.test(s),
      spectrum: /\bspec\s*\(/.test(s),
      feedback: /\b(prev|trail)\s*\(/.test(s),
      audio: /\b(uBass|uMid|uTreble|uBeat|uSpin|uLevel|uFlash|uBurstAge|uBurstId)\b|\bspec\s*\(/.test(s)
    };
  }

  // Shift GLSL error line numbers so they match the user's own code.
  function mapErrors(log) {
    return log
      .replace(/\u0000/g, '')
      .replace(/(ERROR|WARNING):\s*(\d+):(\d+):/g, (m, kind, file, line) => {
        const n = parseInt(line, 10) - HEADER_LINES;
        return n >= 1 ? `${kind}: line ${n}:` : `${kind}: (built-in header):`;
      })
      .trim();
  }

  function compile(gl, code) {
    if (!gl) return { error: 'WebGL is not available.' };
    if (!/vec3\s+customEffect\s*\(\s*vec2\s+\w+\s*\)/.test(code)) {
      return { error: 'Your code must define:  vec3 customEffect(vec2 uv) { ... }' };
    }
    const make = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(sh) || 'Unknown shader error';
        gl.deleteShader(sh);
        return { error: type === gl.FRAGMENT_SHADER ? mapErrors(info) : info };
      }
      return { shader: sh };
    };
    const v = make(gl.VERTEX_SHADER, VERT);
    if (v.error) return { error: v.error };
    const f = make(gl.FRAGMENT_SHADER, HEADER + code + '\n' + FOOTER);
    if (f.error) {
      gl.deleteShader(v.shader);
      return { error: f.error };
    }
    const program = gl.createProgram();
    gl.attachShader(program, v.shader);
    gl.attachShader(program, f.shader);
    gl.bindAttribLocation(program, 0, 'aPos'); // every program reads its corner from slot 0
    gl.linkProgram(program);
    gl.deleteShader(v.shader);
    gl.deleteShader(f.shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) || 'Link error';
      gl.deleteProgram(program);
      return { error: info };
    }
    return { program };
  }

  // Ambient glow behind the player: the only glow settings users get.
  const DEFAULT_AMBIENT = { intensity: 0.8, size: 0.5, saturation: 1.4 };

  // What is running: nothing, only the glow, only the effect, or both.
  const MODES = ['off', 'ambient', 'effect', 'both'];
  function resolveMode(s) {
    s = s || {};
    if (MODES.includes(s.mode)) return s.mode;
    // older versions had two separate switches
    const fx = s.enabled !== false;
    const amb = !(s.ambient && s.ambient.enabled === false);
    return fx && amb ? 'both' : fx ? 'effect' : amb ? 'ambient' : 'off';
  }

  // Performance presets: render resolution, effect frame rate, glow sampling rate.
  const PERF = {
    light: { scale: 0.5, fps: 30, ambFps: 8 },
    balanced: { scale: 0.75, fps: 60, ambFps: 12 },
    high: { scale: 1, fps: 60, ambFps: 20 }
  };

  // ---------- keeping saved effects in step with the built-in list ----------
  // Built-in effects that earlier versions shipped and later versions removed.
  // The number is a hash of the original code: an untouched copy is dropped,
  // a copy the user edited is kept as a normal effect that can be deleted.
  const RETIRED = { glitch: 2972807594, neon: 340720464 };

  function hashCode(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h;
  }

  // Takes the saved list (or nothing) and returns { effects, changed }.
  function syncEffects(stored) {
    const defaults = SS.DEFAULT_EFFECTS;
    const clone = (o) => JSON.parse(JSON.stringify(o));
    if (!Array.isArray(stored) || !stored.length) {
      return { effects: defaults.map(clone), changed: true };
    }
    let changed = false;
    const out = [];
    for (const fx of stored) {
      if (!fx || typeof fx.code !== 'string') { changed = true; continue; }
      if (fx.builtin && !defaults.some((d) => d.id === fx.id)) {
        changed = true; // a built-in that is no longer shipped
        if (RETIRED[fx.id] !== undefined && hashCode(fx.code) === RETIRED[fx.id]) continue; // untouched: drop it
        out.push({ id: 'custom-' + fx.id, name: fx.name + ' (my version)', builtin: false, code: fx.code });
        continue;
      }
      out.push(fx);
    }
    for (const d of defaults) { // built-ins added by newer versions
      if (!out.some((e) => e.id === d.id)) { out.push(clone(d)); changed = true; }
    }
    return { effects: out, changed };
  }

  // The effect to use for a saved id. A retired effect the user had edited
  // lives on under the id 'custom-<old id>'; otherwise fall back to the first.
  function pickActive(list, id) {
    return list.find((e) => e.id === id) || list.find((e) => e.id === 'custom-' + id) || list[0];
  }

  return { compile, usage, UNIFORMS, DEFAULT_EFFECTS: [], DEFAULT_AMBIENT, MODES, resolveMode, PERF, syncEffects, pickActive };
})();
