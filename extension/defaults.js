// The 3 built-in effects. Each one is just: vec3 customEffect(vec2 uv) { ... }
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
  }
];
