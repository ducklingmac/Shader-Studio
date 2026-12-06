// The 5 built-in effects. Each one is just: vec3 customEffect(vec2 uv) { ... }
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
    id: 'glitch',
    name: 'Glitch / VHS',
    builtin: true,
    code: `// Horizontal bands jump sideways, colours split, scanlines on top.
// Beats make the glitch much heavier.
float hash(float n) {
    return fract(sin(n * 91.345) * 47453.5453);
}

vec3 customEffect(vec2 uv) {
    float t = floor(uTime * 12.0);
    float band = floor(uv.y * 24.0);
    float rnd = hash(band + t);
    float hit = step(0.9 - uBeat * 0.5, rnd);
    float shift = (hash(band * 3.1 + t) - 0.5) * 0.12 * (hit + uBeat);
    float split = 0.004 + uBeat * 0.015 + hit * 0.01;

    vec3 col;
    col.r = pick(uv + vec2(shift + split, 0.0)).r;
    col.g = pick(uv + vec2(shift, 0.0)).g;
    col.b = pick(uv + vec2(shift - split, 0.0)).b;

    // scanlines
    col *= 0.92 + 0.08 * sin(uv.y * uResolution.y * 1.5);
    return col;
}
`
  },
  {
    id: 'neon',
    name: 'Neon Edges',
    builtin: true,
    code: `// Edge detection (Sobel): the video turns into glowing, colour-shifting outlines.
float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 customEffect(vec2 uv) {
    vec2 px = 1.5 / uResolution;
    float tl = luma(pick(uv + px * vec2(-1.0,  1.0)));
    float t  = luma(pick(uv + px * vec2( 0.0,  1.0)));
    float tr = luma(pick(uv + px * vec2( 1.0,  1.0)));
    float l  = luma(pick(uv + px * vec2(-1.0,  0.0)));
    float r  = luma(pick(uv + px * vec2( 1.0,  0.0)));
    float bl = luma(pick(uv + px * vec2(-1.0, -1.0)));
    float b  = luma(pick(uv + px * vec2( 0.0, -1.0)));
    float br = luma(pick(uv + px * vec2( 1.0, -1.0)));

    float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
    float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
    float edge = clamp(length(vec2(gx, gy)) * 2.0, 0.0, 1.0);

    vec3 neon = 0.5 + 0.5 * cos(6.28318 * (uTime * 0.1 + uv.x * 0.5 + vec3(0.0, 0.33, 0.67)));
    vec3 base = pick(uv) * 0.15;
    return base + neon * edge * (1.2 + uBass * 1.5);
}
`
  }
];
