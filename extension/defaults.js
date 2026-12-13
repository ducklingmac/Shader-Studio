// The 6 built-in effects. Each one is just: vec3 customEffect(vec2 uv) { ... }
// Users can edit these in the popup (and reset them), or add their own.
SS.DEFAULT_EFFECTS = [
  {
    id: 'kaleidoscope',
    name: 'Kaleidoscope',
    builtin: true,
    code: `// Mirrored slices of the middle of the video that slowly turn around.
vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = uv - 0.5;
    p.x *= aspect;
    float radius = length(p);
    float segment = PI / 3.0;
    float angle = mod(atan(p.y, p.x) + uTime * 0.2, segment);
    angle = abs(angle - segment * 0.5);
    p = radius * vec2(cos(angle), sin(angle));
    p.x /= aspect;
    vec2 mirrored = 1.0 - abs(1.0 - mod(p + 0.5, 2.0));
    return pick(mirrored);
}
`
  },
  {
    id: 'concert',
    name: 'Concert LED Wall',
    builtin: true,
    code: `// Big-concert screen: bass zoom pulse, beat flash + RGB split,
// stage light beams and colour cycling. Reacts to the music.
vec3 hueShift(vec3 c, float h) {
    const vec3 k = vec3(0.57735);
    float ca = cos(h), sa = sin(h);
    return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}

vec2 foldUV(vec2 uv, float zoom) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = uv - 0.5;
    p.x *= aspect;
    p *= zoom;
    float radius = length(p);
    float segment = PI / 3.0;
    float angle = mod(atan(p.y, p.x) + uSpin, segment);
    angle = abs(angle - segment * 0.5);
    p = radius * vec2(cos(angle), sin(angle));
    p.x /= aspect;
    return p + 0.5;
}

vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // bass pulse zoom
    float zoom = 1.0 - uBass * 0.30 - uBeat * 0.10;
    vec2 m = foldUV(uv, zoom);

    // RGB split on beats
    float ca = 0.003 + uBeat * 0.02;
    vec3 col;
    col.r = pick(m + vec2(ca, 0.0)).r;
    col.g = pick(m).g;
    col.b = pick(m - vec2(ca, 0.0)).b;

    // colour cycling
    col = hueShift(col, uTime * 0.25 + uTreble * 1.2);

    // stage light beams
    vec2 q = uv - 0.5;
    q.x *= aspect;
    float a = atan(q.y, q.x);
    float rr = length(q);
    float beam = pow(max(0.0, cos(a * 12.0 - uSpin * 2.0)), 30.0);
    beam *= (0.12 + uMid * 1.3) * exp(-rr * 1.6);
    vec3 bc = 0.5 + 0.5 * cos(6.28318 * (uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
    col += bc * beam;

    // glow, strobe, soft vignette
    col *= 1.0 + uBass * 0.3;
    col += uBeat * 0.18;
    col *= 0.65 + 0.35 * (1.0 - smoothstep(0.25, 1.0, rr));
    return col;
}
`
  },
  {
    id: 'ripple',
    name: 'Water Ripple',
    builtin: true,
    code: `// Circular waves spread out from the centre; the bass makes them stronger.
vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = uv - 0.5;
    p.x *= aspect;
    float d = length(p);
    float wave = sin(d * 40.0 - uTime * 3.0 + uBass * 6.0);
    vec2 dir = normalize(p + vec2(0.00001));
    vec2 offset = dir * wave * (0.012 + uBass * 0.03) / (1.0 + d * 4.0);
    offset.x /= aspect;
    vec3 col = pick(uv + offset);
    col += wave * 0.04 * (0.5 + uBass);
    return col;
}
`
  },
  {
    id: 'beamer',
    name: 'Beamer Kaleido',
    builtin: true,
    code: `// Beamer Kaleido (music): neon beads and petals in a 4, 6, 8 or 12-way mirror
// on black. On a strong beat (1.5 to 2.5 seconds apart) a burst plays: thin lines at the edge, a star
// in the middle, a dense pattern with turning colours, then it shrinks into tiny blue
// stars and goes dark. Quiet music = long black gaps. Where colours overlap they turn
// white. The video is hidden. Needs sound: click the page once.
vec3 hsv(float h, float s, float v) {
    vec3 k = clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    return v * mix(vec3(1.0), k, s);
}
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float win(float a, float t0, float t1, float f) {
    return smoothstep(t0, t0 + f, a) * (1.0 - smoothstep(t1 - f, t1, a));
}

vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float f60 = uDt * 60.0;

    // the picture sinks slowly into the centre and fades
    float sc = 1.0 + (0.012 + uBass * 0.02) * f60;
    vec3 col = trail((p * sc) / vec2(aspect, 1.0) + 0.5, pow(0.92, f60));

    // burst clock: a burst starts on a strong beat (at least 1.5 s after the last one)
    float age = uBurstAge;
    float id = uBurstId;

    // this burst's mirror count and colour
    float pick4 = floor(hash1(id * 3.7) * 4.0);
    float N = 4.0;
    if (pick4 > 0.5) N = 6.0;
    if (pick4 > 1.5) N = 8.0;
    if (pick4 > 2.5) N = 12.0;
    float hue0 = hash1(id * 5.3);

    // only loud music makes a burst (silence adds nothing)
    float gate = smoothstep(0.06, 0.22, uLevel) * (0.55 + 0.45 * uLevel);

    // a slightly bulging lens, then fold into N mirrored wedges
    vec2 pl = p / (1.0 + 0.35 * dot(p, p));
    float r = length(pl);
    float seg = 6.28318 / N;
    float a = mod(atan(pl.y, pl.x) + uSpin * 0.15, seg);
    a = abs(a - seg * 0.5);
    vec2 f = r * vec2(cos(a), sin(a));

    vec3 e = vec3(0.0);

    // 1. thin lines at the edge
    float w1 = win(age, 0.0, 0.4, 0.08);
    float line = smoothstep(0.007, 0.0, a * r) + smoothstep(0.007, 0.0, (seg * 0.5 - a) * r);
    e += vec3(0.5, 0.9, 1.0) * line * smoothstep(0.3, 0.5, r) * w1 * 1.5;

    // 2. a star in the middle
    float w2 = win(age, 0.08, 0.6, 0.1);
    float R = mix(0.26, 0.05, smoothstep(0.0, seg * 0.5, a));
    float star = smoothstep(0.012, 0.0, r - R);
    e += (vec3(1.0) * star + hsv(hue0, 0.8, 1.0) * exp(-r * 7.0) * 0.5) * w2;

    // 3. dense beads and petals with turning colours
    float w3 = win(age, 0.3, 1.2, 0.2);
    vec2 g = f * 10.0 - vec2(age * 1.5, 0.0);
    vec2 cell = fract(g) - 0.5;
    vec2 cid = floor(g);
    float sb = spec(clamp(r * 1.3 + hash2(cid) * 0.15, 0.0, 1.0));
    float rad = (0.14 + 0.32 * sb) * (1.0 + 0.5 * uBeat);
    float bead = smoothstep(rad, rad * 0.3, length(cell));
    float fr = fract(r * 4.0 - age * 0.6) - 0.5;
    float lat = (a - seg * 0.25) * r * 9.0 / max(seg, 0.1);
    float petal = smoothstep(0.3, 0.0, length(vec2(fr * 0.8, lat)));
    float turn = age * 0.7;
    e += hsv(hue0 + r * 0.8 + turn, 1.0, 1.0) * bead * 0.85 * w3;
    e += hsv(hue0 + 0.5 + r * 0.5 + turn, 1.0, 1.0) * petal * 0.8 * w3;

    // 4. tiny blue stars while it shrinks away
    float w4 = win(age, 1.0, 1.5, 0.15);
    vec2 sp = p * 16.0;
    vec2 sc2 = floor(sp);
    vec2 off = (vec2(hash2(sc2 + 1.7), hash2(sc2 + 3.1)) - 0.5) * 0.6;
    float dot2 = smoothstep(0.09, 0.0, length(fract(sp) - 0.5 - off));
    float on = step(0.82, hash2(sc2 + id)) * step(length(p), 0.45);
    float tw = 0.6 + 0.4 * sin(uTime * 30.0 + hash2(sc2) * 6.28);
    e += vec3(0.25, 0.55, 1.0) * dot2 * on * tw * w4 * 1.4;

    // drifting particles: each has its own speed and direction and wanders a little
    float tt = uTime * 0.5 + uSpin * 0.5;
    float pt = 0.0;
    vec3 pc = vec3(0.0);
    for (int i = 0; i < 36; i++) {
        float fi = float(i);
        float h1 = hash1(fi * 1.31 + 0.7);
        float h2 = hash1(fi * 2.17 + 3.1);
        float h3 = hash1(fi * 3.71 + 5.9);
        float speed = 0.05 + 0.5 * h2 * h2;
        float dist = fract(h3 + tt * speed) * 0.95;
        float dir = h1 * 6.28318 + 0.8 * sin(tt * (0.5 + h2) + fi);
        vec2 pos = dist * vec2(cos(dir), sin(dir));
        pos += 0.03 * vec2(sin(tt * 2.0 * h3 + fi), cos(tt * 1.7 * h1 + fi));
        float size = 0.006 + 0.01 * h3 + 0.012 * uBeat;
        float dd = length(p - pos);
        float glow = size * size / (dd * dd + size * size * 0.25);
        float fade = smoothstep(0.0, 0.1, dist) * (1.0 - smoothstep(0.7, 0.95, dist));
        pt += glow * fade;
        pc += hsv(hue0 + h1 + tt * 0.1, 0.8, 1.0) * glow * fade;
    }
    e += pc * 0.35;

    // where colours overlap they burn white
    e += vec3(1.0) * smoothstep(0.08, 0.5, min(e.r, min(e.g, e.b)));

    col += e * gate;
    col += vec3(0.9, 0.95, 1.0) * uFlash * 0.3;
    return col;
}
`
  },
  {
    id: 'spectrumtunnel',
    name: 'Spectrum Tunnel',
    builtin: true,
    code: `// Spectrum Tunnel (music): a ring of frequency bars is born in the centre and
// rushes toward you along the tunnel walls. Bass makes the rush faster and
// sends out rings. Low notes at the top, high notes at the bottom, left and
// right mirror each other. The video is hidden; silence = black.
// Needs sound: click the page once.
vec3 palette(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float f60 = uDt * 60.0;

    // the trail streams outward (toward you) and twists a little
    float ang = 0.003 * f60 * (0.4 + uLevel * 1.2);
    float sc = 1.0 - (0.010 + uBass * 0.045) * f60;
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p * sc;
    vec3 col = trail(vec2(q.x / aspect, q.y) + 0.5, pow(0.955, f60));

    float r = length(p);
    float a = atan(p.x, p.y);
    float fx = abs(a) / PI;

    // 32 bars around the tunnel, each one fed by its own frequency
    const float bars = 32.0;
    float k = floor(fx * bars);
    float cellA = fract(fx * bars) - 0.5;
    float s = spec((k + 0.5) / bars);
    float R0 = 0.09;
    float len = 0.01 + s * 0.035 + uBass * 0.02;
    float inBar = step(R0, r) * step(r, R0 + len) * smoothstep(0.42, 0.30, abs(cellA));
    col += palette(fx * 0.85 + uTime * 0.04) * inBar * smoothstep(0.03, 0.15, s) * 0.42;

    // a bass hit sends a bright ring down the tunnel
    float ring = step(R0, r) * step(r, R0 + 0.02) * smoothstep(0.85, 0.98, uBeat);
    col += palette(uTime * 0.1 + 0.3) * ring * 1.0;
    col += palette(uTime * 0.1) * exp(-r * r * 400.0) * uBass * 0.05;
    return col;
}
`
  },
  {
    id: 'geometry',
    name: 'Rotating Geometry',
    builtin: true,
    code: `// Rotating Geometry (music): glowing neon cubes (ray-marched wireframes) that
// turn faster and swell with the bass. Silence = black.
// Needs sound: click the page once.
vec3 palette(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

vec3 rotate3(vec3 p, vec3 a) {
    float c = cos(a.x), s = sin(a.x);
    p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
    c = cos(a.y); s = sin(a.y);
    p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
    c = cos(a.z); s = sin(a.z);
    return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

// distance to the 12 edges of a box
float boxFrame(vec3 p, vec3 b, float e) {
    p = abs(p) - b;
    vec3 q = abs(p + e) - e;
    float d1 = length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0);
    float d2 = length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0);
    float d3 = length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0);
    return min(min(d1, d2), d3);
}

vec3 customEffect(vec2 uv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    vec3 ro = vec3(0.0, 0.0, -4.6);
    vec3 rd = normalize(vec3(p, 1.7));

    float swell = 1.0 + 0.35 * uBass + 0.12 * uBeat;
    float k = 1.0 / swell;
    vec3 spin1 = vec3(uSpin * 0.7, uSpin * 1.0, uSpin * 0.3);
    vec3 spin2 = vec3(-uSpin * 0.5, uSpin * 0.8, -uSpin * 0.9);

    // a ray that misses the shapes cannot light anything: skip the work
    float closest = length(ro - rd * dot(ro, rd));
    if (closest > 1.4 * swell) return vec3(0.0);

    // rotate the ray once, instead of rotating the point at every step
    vec3 o1 = rotate3(ro, spin1) * k;
    vec3 v1 = rotate3(rd, spin1) * k;
    vec3 o2 = rotate3(ro, spin2) * (k * 1.8);
    vec3 v2 = rotate3(rd, spin2) * (k * 1.8);

    vec3 glow = vec3(0.0);
    float t = 2.8;
    for (int i = 0; i < 40; i++) {
        vec3 pos = ro + rd * t;
        float d1 = boxFrame(o1 + v1 * t, vec3(0.68), 0.035) / k;
        float d2 = boxFrame(o2 + v2 * t, vec3(0.8), 0.03) / (k * 1.8);
        float d = min(d1, d2);
        float step1 = max(d * 0.8, 0.07);
        float w = step1 * 0.008 / (d * d + 0.0015);
        vec3 c1 = palette(0.55 + pos.y * 0.2 + uTime * 0.05);
        vec3 c2 = palette(0.05 + pos.x * 0.2 + uTime * 0.05);
        glow += mix(c2, c1, step(d1, d2)) * w;
        t += step1;
    }

    vec3 col = vec3(1.0) - exp(-max(glow - 0.09, 0.0) * (0.5 + uLevel * 0.8));  // hot cores go white
    return col * smoothstep(0.03, 0.2, uLevel);
}
`
  }
];
