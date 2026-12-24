/* The surface: a bed of square pins drawn with plain WebGL2.
   Each frame a scene writes the height and colour it wants for every pin,
   springs carry the pins there, and a wave layer on top carries ripples. */
(() => {
  'use strict';

  const root = document.documentElement;
  const canvas = document.getElementById('surface');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  const flat = () => root.classList.remove('live'); // the page reads fine without the surface
  if (!gl) return flat();

  /* ---------- colour: [top, side] pairs, index 0 is bare ground ---------- */
  const PALETTE = [
    null,
    ['#fff3dc', '#ff5a5f'], // 1 ivory on coral: the name, the lead object
    ['#ffb52e', '#d9480f'], // 2 marigold
    ['#ff6f73', '#a3123f'], // 3 coral
    ['#3fd6bd', '#00798a'], // 4 turquoise
    ['#0d7482', '#003f4d'], // 5 tile: a step up from the ground
    ['#00303d', '#001f29'], // 6 deep
  ].map(p => p && p.map(rgb));
  const LO = rgb('#002b38'), MID = rgb('#00505f'), HI = rgb('#35c9b4');

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const linear = c => c.map(v => Math.pow(v / 255, 2.2));

  /* ---------- program ---------- */
  const VERT = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
  uniform mat4 uVP; uniform ivec2 uGrid;
  uniform sampler2D uZ, uTop, uSide;
  out vec3 vPos; out vec2 vUv; out float vAo;
  flat out vec3 vNor; flat out vec4 vTop; flat out vec3 vSide; flat out float vH; flat out float vLow;
  float H(ivec2 c){ return texelFetch(uZ, clamp(c, ivec2(0), uGrid - 1), 0).r; }
  void main(){
    ivec2 c = ivec2(gl_InstanceID % uGrid.x, gl_InstanceID / uGrid.x);
    float h = H(c);
    ivec2 n = ivec2(int(aNor.x), -int(aNor.y));
    float low = aNor.z > .5 ? h : min(h, H(c + n));
    vec2 at = vec2(float(c.x) - .5 * float(uGrid.x - 1), .5 * float(uGrid.y - 1) - float(c.y));
    vPos = vec3(at + aPos.xy, mix(low, h, aPos.z));
    vAo = 1.;
    if (aNor.z > .5) {                      // each top corner darkens under taller neighbours
      ivec2 s = ivec2(aPos.x > 0. ? 1 : -1, aPos.y > 0. ? -1 : 1);
      vec4 d = vec4(H(c + ivec2(s.x, 0)), H(c + ivec2(0, s.y)), H(c + s), H(c + s * 3)) - h;
      vAo = 1. - dot(clamp(d * .35, 0., 1.), vec4(.2, .2, .16, .14));
    }
    vUv = aPos.xy + .5; vNor = aNor; vH = h; vLow = low;
    vTop = texelFetch(uTop, c, 0); vSide = texelFetch(uSide, c, 0).rgb;
    gl_Position = uVP * vec4(vPos, 1.);
  }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform ivec2 uGrid; uniform sampler2D uZ;
  uniform vec3 uLo, uMid, uHi, uEye; uniform vec2 uGlow;
  in vec3 vPos; in vec2 vUv; in float vAo;
  flat in vec3 vNor; flat in vec4 vTop; flat in vec3 vSide; flat in float vH; flat in float vLow;
  out vec4 outColor;
  const vec3 L = normalize(vec3(-.62, .52, .78));
  float H(vec2 p){
    ivec2 c = ivec2(int(floor(p.x + .5 * float(uGrid.x))), int(floor(.5 * float(uGrid.y) - p.y)));
    return texelFetch(uZ, clamp(c, ivec2(0), uGrid - 1), 0).r;
  }
  float shadow(vec3 p){                     // walk the height field toward the light
    float hit = 0.; vec3 stepv = L / length(L.xy) * .8;
    for (int i = 1; i <= 11; i++) {
      p += stepv;
      hit = max(hit, clamp((H(p.xy) - p.z) / (.25 + .09 * float(i)), 0., 1.));
    }
    return 1. - hit;
  }
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  void main(){
    vec3 ground = vH < 0. ? mix(uMid, uLo, min(-vH * .55, 1.)) : mix(uMid, uHi, min(vH * .3, 1.));
    vec3 n = vNor, c; float light;
    if (n.z > .5) {
      c = mix(ground, lin(vTop.rgb), vTop.a);
      vec2 d = min(vUv, 1. - vUv); vec2 w = max(fwidth(vUv), vec2(.001));
      float px = max(w.x, w.y);
      vec2 edge = (1. - smoothstep(w * .4, w * 1.4 + .035, d)) * sign(vUv - .5);
      n = normalize(vec3(edge * mix(.2, .34, vTop.a) * clamp(1.25 - px * 4., 0., 1.), 1.));
      float sh = shadow(vPos + vec3(0, 0, .02));
      light = .44 * vAo + .72 * max(dot(n, L), 0.) / L.z * mix(.12, 1., sh) * .78;
    } else {
      float drop = smoothstep(.25, 1.1, vH - vLow);   // small steps keep the top's colour
      c = mix(ground * .55, mix(lin(vTop.rgb) * .8, lin(vSide), drop), vTop.a);
      float up = clamp((vPos.z - vLow) / 3.5, 0., 1.);
      float sh = n.x > .5 ? 0. : shadow(vPos + n * .02);
      light = mix(.34, .95, up) * (n.x > .5 ? .62 : .8) + .5 * max(dot(n, L), 0.) * sh;
      light += .35 * smoothstep(.22, .0, vH - vPos.z) * step(.3, vH - vLow);
    }
    vec3 v = normalize(uEye - vPos);
    float spec = pow(max(dot(n, normalize(L + v)), 0.), 60.) * .05 * step(.5, vNor.z);
    float glow = exp(-dot(vPos.xy - uGlow, vPos.xy - uGlow) * .0016) * .16;
    outColor = vec4(pow(c * (light + glow) + spec * (.4 + c), vec3(1. / 2.2)), 1.);
  }`;

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Surface off:', gl.getProgramInfoLog(prog)); return flat(); }
  gl.useProgram(prog);
  const U = {};
  for (const n of ['uVP', 'uGrid', 'uZ', 'uTop', 'uSide', 'uLo', 'uMid', 'uHi', 'uEye', 'uGlow']) U[n] = gl.getUniformLocation(prog, n);

  // One pin: top plus the three sides the camera can ever see.
  const quad = (a, b, c, d, n) => [a, b, c, a, c, d].flatMap(p => [...p, ...n]);
  const m = -.5, q = .5;
  const pin = new Float32Array([
    ...quad([m, m, 1], [q, m, 1], [q, q, 1], [m, q, 1], [0, 0, 1]),
    ...quad([m, m, 0], [q, m, 0], [q, m, 1], [m, m, 1], [0, -1, 0]),
    ...quad([q, m, 0], [q, q, 0], [q, q, 1], [q, m, 1], [1, 0, 0]),
    ...quad([m, q, 0], [m, m, 0], [m, m, 1], [m, q, 1], [-1, 0, 0]),
  ]);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, pin, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  gl.uniform3fv(U.uLo, linear(LO)); gl.uniform3fv(U.uMid, linear(MID)); gl.uniform3fv(U.uHi, linear(HI));
  const tex = [0, 1, 2].map(i => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.NEAREST);
    return i;
  });
  gl.uniform1i(U.uZ, tex[0]); gl.uniform1i(U.uTop, tex[1]); gl.uniform1i(U.uSide, tex[2]);

  /* ---------- camera ---------- */
  const FOV = 20 * Math.PI / 180, TILT = 30 * Math.PI / 180;
  const cam = { dist: 1, sx: 0, sy: 0, eye: [0, 0, 1], f: [], r: [], u: [] };
  function aim() {
    const tilt = TILT + cam.sy * .05, yaw = cam.sx * .06;
    const f = [Math.sin(yaw) * Math.sin(tilt), Math.cos(yaw) * Math.sin(tilt), -Math.cos(tilt)];
    cam.eye = f.map(v => -v * cam.dist);
    cam.f = f;
    cam.r = [Math.cos(yaw), -Math.sin(yaw), 0];
    cam.u = [cam.r[1] * f[2] - cam.r[2] * f[1], cam.r[2] * f[0] - cam.r[0] * f[2], cam.r[0] * f[1] - cam.r[1] * f[0]];
  }
  function viewProjection(aspect) {
    const { r, u, f, eye } = cam, t = 1 / Math.tan(FOV / 2), near = 10, far = cam.dist * 3;
    const dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const a = (far + near) / (near - far), b = 2 * far * near / (near - far);
    const rows = [
      [r[0] * t / aspect, r[1] * t / aspect, r[2] * t / aspect, -dot(r) * t / aspect],
      [u[0] * t, u[1] * t, u[2] * t, -dot(u) * t],
      [-f[0] * a, -f[1] * a, -f[2] * a, dot(f) * a + b],
      [f[0], f[1], f[2], -dot(f)],
    ];
    return new Float32Array([0, 1, 2, 3].flatMap(c => rows.map(row => row[c])));
  }
  // Viewport fraction (0..1, top left origin) to pin coordinates on the resting surface.
  function toPin(x, y) {
    const t = Math.tan(FOV / 2), a = innerWidth / innerHeight, nx = (x * 2 - 1) * t * a, ny = (1 - y * 2) * t;
    const d = [0, 1, 2].map(i => cam.f[i] + cam.r[i] * nx + cam.u[i] * ny), k = -cam.eye[2] / d[2];
    return [cam.eye[0] + d[0] * k + (C - 1) / 2, (Rn - 1) / 2 - (cam.eye[1] + d[1] * k)];
  }

  /* ---------- pins ---------- */
  let C = 0, Rn = 0, N = 0;
  let z, vz, w, vw, tz, ti, nz, ni, colTop, colSide, outZ, outTop, outSide, box;
  let quality = 1, wide = true;

  function layout() {
    wide = innerWidth >= 900 && innerWidth > innerHeight;
    const across = Math.min(160, Math.max(74, 34 + innerWidth * .078));
    cam.dist = across / (2 * Math.tan(FOV / 2) * innerWidth / innerHeight);
    const sx = cam.sx, sy = cam.sy;
    cam.sx = cam.sy = 0; aim(); C = Rn = 1;
    const [x0, y0] = toPin(0, 0), [, y1] = toPin(0, 1);
    C = 2 * Math.ceil(Math.abs(x0) + 5); Rn = 2 * Math.ceil(Math.max(-y0, y1) + 7); N = C * Rn;
    const f = () => new Float32Array(N);
    z = f(); vz = f(); w = f(); vw = f(); tz = f(); nz = f(); outZ = f();
    ti = new Uint8Array(N); ni = new Uint8Array(N);
    colTop = new Float32Array(N * 4); colSide = new Float32Array(N * 3);
    outTop = new Uint8Array(N * 4); outSide = new Uint8Array(N * 4);
    const region = (l, t, r, b) => {
      const [tl, tr, bl, br] = [[l, t], [r, t], [l, b], [r, b]].map(p => toPin(...p));
      const x = Math.ceil(Math.max(tl[0], bl[0])), y = Math.ceil(tl[1]);
      return { x, y, w: Math.floor(Math.min(tr[0], br[0])) - x, h: Math.floor(bl[1]) - y };
    };
    const below = y => Math.max(y, 112 / innerHeight); // clear of the header
    box = {
      hero: wide ? region(.05, below(.17), .95, .68) : region(.05, below(.16), .95, .5),
      side: wide ? region(.52, below(.2), .95, .88) : region(.08, below(.15), .92, .48),
    };
    masks.clear();
    cam.sx = sx; cam.sy = sy; aim();
    size();
  }
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.3e6 / (innerWidth * innerHeight))) * quality;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* ---------- drawing with pins ---------- */
  function rect(x, y, ww, hh, i, h) {
    x = Math.round(x); y = Math.round(y);
    const x1 = Math.min(C, x + Math.round(ww)), y1 = Math.min(Rn, y + Math.round(hh));
    for (let b = Math.max(0, y); b < y1; b++) for (let a = Math.max(0, x); a < x1; a++) { nz[b * C + a] = h; ni[b * C + a] = i; }
  }
  function disc(cx, cy, r, i, h) {
    for (let b = Math.max(0, Math.floor(cy - r)); b <= Math.min(Rn - 1, cy + r); b++)
      for (let a = Math.max(0, Math.floor(cx - r)); a <= Math.min(C - 1, cx + r); a++)
        if ((a - cx) ** 2 + (b - cy) ** 2 <= r * r) { nz[b * C + a] = h; ni[b * C + a] = i; }
  }
  function frame(x, y, ww, hh, t, i, h) {
    rect(x, y, ww, t, i, h); rect(x, y + hh - t, ww, t, i, h); rect(x, y, t, hh, i, h); rect(x + ww - t, y, t, hh, i, h);
  }
  function line(x0, y0, x1, y1, r, i, h) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) rect(x0 + (x1 - x0) * k / n - r / 2, y0 + (y1 - y0) * k / n - r / 2, r, r, i, h);
  }

  // Text is drawn once at 4x, then sampled down to one value per pin.
  const masks = new Map(), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function mask(text, stretch, ww, hh) {
    const key = text + stretch + ww + 'x' + hh;
    if (masks.has(key)) return masks.get(key);
    const S = 4, W = Math.max(1, ww * S), H = Math.max(1, hh * S);
    pen.canvas.width = W; pen.canvas.height = H;
    pen.font = `${wide ? 800 : 650} ${stretch} 100px Anybody, sans-serif`; // thinner strokes keep small letters open
    // letters are placed one by one so the gap between them survives at this size
    let at = 0;
    const set = [...text].map(ch => {
      const m = pen.measureText(ch), x = at + m.actualBoundingBoxLeft;
      at += m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 9;
      return [ch, x, m.actualBoundingBoxAscent];
    });
    const up = Math.max(...set.map(l => l[2]));
    pen.setTransform(W / (at - 9), 0, 0, H / up, 0, H);
    for (const [ch, x] of set) pen.fillText(ch, x, 0);
    const px = pen.getImageData(0, 0, W, H).data, out = new Float32Array(ww * hh);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[(y >> 2) * ww + (x >> 2)] += px[(y * W + x) * 4 + 3] / 4080;
    masks.set(key, out);
    return out;
  }
  function text(str, stretch, x, y, ww, hh, i, h) {
    const a = mask(str, stretch, ww, hh);
    for (let r = 0; r < hh; r++) for (let c = 0; c < ww; c++) {
      if (a[r * ww + c] < .48) continue;
      const k = (y + r) * C + x + c;
      if (x + c >= 0 && x + c < C && y + r >= 0 && y + r < Rn) { nz[k] = typeof h === 'function' ? h(c / ww, r / hh) : h; ni[k] = i; }
    }
  }

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = v => { v = clamp(v); return v < .5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2; };
  const mix = (a, b, k) => a + (b - a) * k;
  // Fires once per loop, when the scene clock passes `at`.
  const passes = (s, at) => s.last < at && s.t >= at;

  /* ---------- scenes: draw(box, s) where s.t is seconds into the loop ---------- */
  const SCENES = {
    hero: {
      box: 'hero', loop: 1e9, still: 0,
      draw(b, s) {
        const gap = Math.round(b.h * .1), hh = Math.floor((b.h - gap) / 2);
        const swell = off => (x, y) => 4.6 + Math.sin(x * 7 + y * 1.5 - s.t * 1.1 + off) * .9;
        text('THARUN', 'extra-expanded', b.x, b.y, b.w, hh, 1, swell(0));
        text('VELAMAKURU', 'condensed', b.x, b.y + hh + gap, b.w, hh, 1, swell(1.4));
      },
    },

    // Date, time, confirm: the three steps of the booking flow.
    schedula: {
      box: 'side', loop: 9, still: 2.2,
      draw(b, s) {
        const t = s.t, side = Math.min(b.w, b.h), x = b.x + (b.w - side) / 2, y = b.y + (b.h - side) / 2;
        if (t < 3.2) {
          const g = 1, c = Math.floor((side - 6 * g) / 7), top = Math.round(c * .75), x0 = Math.round(b.x + (b.w - 7 * c - 6 * g) / 2);
          rect(x0, y, 7 * c + 6 * g, top, 4, 2.4);
          for (let d = 0; d < 35; d++) {
            const cx = x0 + (d % 7) * (c + g), cy = Math.round(y) + top + 2 + Math.floor(d / 7) * (c + g);
            if (d < 2 || d > 32) continue;
            const pick = d === 17, press = pick && t > 1.3 && t < 1.5;
            const busy = [4, 8, 12, 15, 22, 24, 30].includes(d);
            rect(cx, cy, c, c, pick && t > 1.5 ? 2 : busy ? 4 : 5, press ? .1 : pick && t > 1.5 ? 5 : busy ? 2 : 1.2);
          }
          if (passes(s, 1.5)) ripple(x0 + 3.5 * (c + g), y + top + 2.5 * (c + g), 9);
        } else if (t < 6) {
          const g = 2, cw = Math.floor((side - 2 * g) / 3), ch = Math.floor((side - 4 * g) / 5), x0 = Math.round(x);
          for (let d = 0; d < 15; d++) {
            const cx = x0 + (d % 3) * (cw + g), cy = Math.round(y) + Math.floor(d / 3) * (ch + g), pick = d === 7 && t > 4.5;
            const taken = [1, 3, 9, 14].includes(d);
            rect(cx, cy, cw, ch, pick ? 3 : taken ? 6 : 5, d === 7 && t > 4.3 && !pick ? .1 : pick ? 5 : taken ? -.6 : 1.4);
          }
          if (passes(s, 4.5)) ripple(x0 + side / 2, y + side / 2, 9);
        } else {
          const r = side * .42, cx = b.x + b.w / 2, cy = b.y + b.h / 2, k = ease((t - 6.3) / .7);
          disc(cx, cy, r, 4, 2.6);
          const p = [[-.45, .02], [-.12, .36], [.48, -.34]].map(v => [cx + v[0] * r, cy + v[1] * r]), th = r * .22;
          line(...p[0], mix(p[0][0], p[1][0], clamp(k * 2.4)), mix(p[0][1], p[1][1], clamp(k * 2.4)), th, 1, 5.4);
          if (k > .42) line(...p[1], mix(p[1][0], p[2][0], (k - .42) / .58), mix(p[1][1], p[2][1], (k - .42) / .58), th, 1, 5.4);
          if (passes(s, 6.9)) ripple(cx, cy, 12);
        }
      },
    },

    // Two people, one slot. The second insert gets a 409 and the next free slot.
    scheduler: {
      box: 'side', loop: 9, still: 3.4,
      draw(b, s) {
        const t = s.t, u = Math.floor(Math.min(b.w / 3.4, b.h / 2.9)), cx = Math.round(b.x + b.w / 2), y0 = Math.round(b.y + (b.h - u * 2.7) / 2);
        const slotY = y0, nextY = y0 + Math.round(u * 1.65), k = Math.round(u * .62), pad = Math.round((u - k) / 2);
        for (const y of [slotY, nextY]) { rect(cx - u / 2, y, u, u, 6, -.8); frame(cx - u / 2, y, u, u, 2, 4, 2); }
        const inX = cx - u / 2 + pad, left = b.x, right = b.x + b.w - k;
        const a = ease((t - .5) / 1.1), c = ease((t - .62) / 1.1), back = ease((t - 1.75) / .7), down = ease((t - 4.6) / 1), home = ease((t - 5.5) / .9);
        rect(mix(left, inX, a), slotY + pad, k, k, 2, a >= 1 ? 4 : 5.5);
        const bump = cx + u / 2 + 2;
        const bx = home > 0 ? mix(right, inX, home) : back > 0 ? mix(bump, right, back) : mix(right, bump, c);
        rect(bx, mix(slotY + pad, nextY + pad, down), k, k, 3, home >= 1 ? 4 : 5.5);
        if (t > 2.1 && t < 4.7) text('409', 'normal', Math.round(cx - u * .8), nextY, Math.round(u * 1.6), u, 1, 6);
        if (passes(s, 1.6)) ripple(cx, slotY + u / 2, 11);
        if (passes(s, 6.4)) ripple(cx, nextY + u / 2, 9);
      },
    },

    // The admin moves an order on; the buyer's tracker follows.
    shoplive: {
      box: 'side', loop: 9.2, still: 5.6,
      draw(b, s) {
        const t = s.t, step = Math.min(3, Math.floor(t / 1.9)), into = t - step * 1.9;
        const a = Math.round(Math.min(b.w * .62, b.h * .62)), x = Math.round(b.x + (b.w - a) / 2), y = Math.round(b.y + b.h * .02);
        const hop = t < 7.6 && into < .5 ? Math.sin(into / .5 * Math.PI) * 2.2 : 0, tape = Math.max(2, Math.round(a * .16));
        rect(x, y, a, a, 2, 4.2 + hop);
        rect(x + (a - tape) / 2, y, tape, a, 1, 4.8 + hop);
        rect(x + a * .14, y + a * .74, a * .24, a * .12, 6, 4.4 + hop);
        const g = 2, w4 = Math.floor((b.w - 3 * g) / 4), by = Math.round(b.y + b.h * .8), bh = Math.round(b.h * .15);
        for (let i = 0; i < 4; i++) rect(b.x + i * (w4 + g), by, w4, bh, i < step || (i === step && into > .35) ? (i === 3 ? 3 : 4) : 5, i < step || (i === step && into > .35) ? 3.6 : .8);
        for (let i = 0; i < 4; i++) if (passes(s, i * 1.9 + .35)) ripple(b.x + (i + .5) * (w4 + g), by + bh / 2, 9);
      },
    },

    // Blocks go up one by one; the last plot is still only a frame.
    struxaops: {
      box: 'side', loop: 11, still: 7.5,
      draw(b, s) {
        const n = 4, g = 1, a = Math.floor((Math.min(b.w, b.h) - g * (n - 1)) / n), x0 = Math.round(b.x + (b.w - n * a - (n - 1) * g) / 2), y0 = Math.round(b.y + (b.h - n * a - (n - 1) * g) / 2);
        const plan = [3, 5, 2, 1, 4, 7, 6, 2, 2, 5, 3, 4, 1, 3, 2, 0], order = [5, 6, 9, 1, 4, 10, 2, 8, 13, 11, 0, 14, 7, 12, 3, 15];
        for (let i = 0; i < 16; i++) {
          const x = x0 + (i % n) * (a + g), y = y0 + Math.floor(i / n) * (a + g), k = order.indexOf(i);
          const p = clamp((s.t - .4 - k * .42) / .35) * (s.t > 10.3 ? 0 : 1), h = plan[i];
          rect(x, y, a, a, 6, -.5);
          if (i === 15) { frame(x, y, a, a, 2, 3, 1.5 + Math.sin(s.t * 4) * .8); continue; }
          if (!p) continue;
          rect(x, y, a, a, [4, 2, 1, 3][(i * 7 + h) % 4], h + .8);
          if (h > 3) rect(x + a * .3, y + a * .3, a * .4, a * .4, [4, 2, 1, 3][(i * 7 + h) % 4], h + 2);
          if (passes(s, .4 + k * .42)) ripple(x + a / 2, y + a / 2, 5);
        }
      },
    },

    // The time where Tharun is, one ripple a second.
    clock: {
      box: 'side', loop: 1e9, still: 0,
      draw(b, s) {
        const p = ist(), hh = Math.min(Math.round(b.w * .5), Math.round(b.h * .62)), y = Math.round(b.y + (b.h - hh) / 2) - 2;
        const col = Math.max(3, Math.round(b.w * .07)), g = Math.max(2, Math.round(b.w * .03)), d = Math.floor((b.w - col - 4 * g) / 4);
        [0, 1, 3, 4].forEach(i => text(p.time[i], 'normal', b.x + i * (d + g) - (i > 2 ? d - col : 0), y, d, hh, 1, 5));
        const cx = b.x + 2 * (d + g), sq = Math.min(col, Math.round(hh * .2));
        for (const f of [.28, .62]) rect(cx + (col - sq) / 2, y + hh * f, sq, sq, 2, p.sec % 2 ? 5 : 2);
        const bar = Math.round((b.w * (p.sec + 1)) / 60);
        rect(b.x, y + hh + 4, b.w, 3, 5, .8); rect(b.x, y + hh + 4, bar, 3, 3, 3);
        if (s.sec !== p.sec) { s.sec = p.sec; ripple(b.x + bar, y + hh + 5, 4); }
      },
    },
  };

  const istFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function ist() {
    const t = istFormat.format(new Date());
    return { time: t.slice(0, 5), sec: +t.slice(6, 8) };
  }

  /* ---------- waves ---------- */
  function ripple(x, y, force, r = 2.4) {
    if (still) return;
    const R = Math.ceil(r * 2);
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
      const c = Math.round(x) + a, d = Math.round(y) + b;
      if (c > 0 && c < C - 1 && d > 0 && d < Rn - 1) vw[d * C + c] -= force * .055 * Math.exp(-(a * a + b * b) / (r * r));
    }
  }

  /* ---------- simulation, fixed 1/120 s steps ---------- */
  const LAPS = 1 / 120;
  let scene = null, front = 1e9, origin = [0, 0];
  const clock = { t: 0, last: -1 };

  function show(name, from) {
    if (scene === SCENES[name]) return;
    scene = SCENES[name];
    clock.t = 0; clock.last = -1; clock.sec = undefined;
    front = 0; origin = toPin(...from);
    if (still) settle(); else wake();
  }
  function plan() { // ask the scene for its picture, hand it to the pins the front has reached
    nz.fill(0); ni.fill(0);
    scene.draw(box[scene.box], clock);
    const f2 = front * front;
    for (let r = 0, i = 0; r < Rn; r++) for (let c = 0; c < C; c++, i++) {
      if (f2 < 1e8 && (c - origin[0]) ** 2 + (r - origin[1]) ** 2 > f2) continue;
      tz[i] = nz[i]; ti[i] = ni[i];
    }
  }
  function advance() {
    for (let r = 1; r < Rn - 1; r++) for (let i = r * C + 1, e = (r + 1) * C - 1; i < e; i++) {
      const near = w[i - 1] + w[i + 1] + w[i - C] + w[i + C], diag = w[i - C - 1] + w[i - C + 1] + w[i + C - 1] + w[i + C + 1];
      vw[i] = (vw[i] + (near * .2 + diag * .05 - w[i]) * .34) * .988;
    }
    for (let i = 0; i < N; i++) {
      w[i] = (w[i] + vw[i]) * .9985;
      vz[i] += ((tz[i] - z[i]) * 260 - vz[i] * 23) * LAPS;
      z[i] += vz[i] * LAPS;
    }
  }
  function paint(k) { // ease every pin's colour, then fill the upload buffers
    for (let i = 0, a = 0, b = 0; i < N; i++, a += 4, b += 3) {
      const p = PALETTE[ti[i]];
      if (p) {
        const j = colTop[a + 3] < .04 ? 1 : k;
        for (let n = 0; n < 3; n++) { colTop[a + n] += (p[0][n] - colTop[a + n]) * j; colSide[b + n] += (p[1][n] - colSide[b + n]) * j; }
        colTop[a + 3] += (1 - colTop[a + 3]) * k;
      } else colTop[a + 3] -= colTop[a + 3] * k;
      outTop[a] = colTop[a]; outTop[a + 1] = colTop[a + 1]; outTop[a + 2] = colTop[a + 2]; outTop[a + 3] = colTop[a + 3] * 255;
      outSide[a] = colSide[b]; outSide[a + 1] = colSide[b + 1]; outSide[a + 2] = colSide[b + 2];
      outZ[i] = z[i] + w[i];
    }
  }
  const glow = [0, 0];
  function draw() {
    aim();
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, C, Rn, 0, gl.RED, gl.FLOAT, outZ);
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, C, Rn, 0, gl.RGBA, gl.UNSIGNED_BYTE, outTop);
    gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, C, Rn, 0, gl.RGBA, gl.UNSIGNED_BYTE, outSide);
    gl.uniform2i(U.uGrid, C, Rn);
    gl.uniform3fv(U.uEye, cam.eye); gl.uniform2fv(U.uGlow, glow);
    gl.uniformMatrix4fv(U.uVP, false, viewProjection(innerWidth / innerHeight));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, N);
  }

  /* ---------- the loop ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: .5, y: .5, px: 0, py: 0, moved: false };
  let still = reduced.matches, running = 0, before = 0, owed = 0, slow = 0, covered = false;

  function tick(now) {
    running = requestAnimationFrame(tick);
    const gap = now - before; before = now;
    const dt = Math.min(gap / 1000, .05);
    // shortcut: assumes a 60 Hz or faster screen, revisit if 30 Hz displays matter
    slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 40 && quality > .5) { quality *= .8; slow = 0; size(); }

    clock.last = clock.t; clock.t += dt;
    if (clock.t > scene.loop) { clock.t -= scene.loop; clock.last = -1; }
    front += dt * (95 + front * 1.5); // speeds up, so the far corner clears before a fast scroller moves on
    cam.sx += (pointer.x * 2 - 1 - cam.sx) * .04; cam.sy += (pointer.y * 2 - 1 - cam.sy) * .04;
    if (pointer.moved) {
      const [x, y] = toPin(pointer.x, pointer.y), d = Math.hypot(x - pointer.px, y - pointer.py);
      if (d < 40) ripple(x, y, Math.min(d, 5) * .5, 2);
      pointer.px = x; pointer.py = y; pointer.moved = false;
    }
    const g = toPin(pointer.x, pointer.y);
    glow[0] += (g[0] - (C - 1) / 2 - glow[0]) * .06; glow[1] += ((Rn - 1) / 2 - g[1] - glow[1]) * .06;

    plan();
    owed = Math.min(owed + dt, .034);
    while (owed >= LAPS) { advance(); owed -= LAPS; }
    paint(1 - Math.exp(-dt * 20));
    draw();
  }
  function wake() {
    if (running || still || covered || document.hidden) return;
    before = performance.now();
    running = requestAnimationFrame(tick);
  }
  function rest() { cancelAnimationFrame(running); running = 0; }
  function settle() { // one finished picture, no motion
    rest();
    clock.t = scene.still; clock.last = 1e9; front = 1e9;
    w.fill(0); vw.fill(0); vz.fill(0); cam.sx = cam.sy = 0;
    plan(); z.set(tz); paint(1); draw();
  }

  /* ---------- which scene is on ---------- */
  const sections = [...document.querySelectorAll('[data-scene]')], visible = new Set();
  let lastY = scrollY;
  function pick() {
    const mid = innerHeight * (wide ? .5 : .36);
    const now = sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    if (now) show(now.dataset.scene, [wide ? .74 : .5, scrollY >= lastY ? 1 : 0]);
    lastY = scrollY;
  }
  const seen = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
    covered = !visible.size; // solid sections hide the surface, so stop drawing it
    if (covered) rest(); else wake();
  });

  /* ---------- pointer, and the same surface in other windows ---------- */
  const peers = new Set(), me = Math.random().toString(36).slice(2);
  const wire = 'BroadcastChannel' in window ? new BroadcastChannel('surface') : null;
  const peerNote = document.getElementById('peers');
  const say = m => wire && wire.postMessage({ ...m, id: me });
  function press(x, y) { ripple(...toPin(x, y), 26, 3); }
  function count() {
    peerNote.textContent = peers.size ? `(${peers.size + 1} open now). Press the pins in one and watch the other.` : 'and press the pins. Both move.';
  }
  if (wire) {
    // shortcut: a window that crashes never says bye, add a heartbeat if the count ever matters
    wire.onmessage = ({ data }) => {
      if (data.type === 'press') press(data.x, data.y);
      if (data.type === 'hi') say({ type: 'here' });
      if (data.type === 'bye') peers.delete(data.id); else peers.add(data.id);
      count();
    };
    addEventListener('pagehide', () => say({ type: 'bye' }));
    addEventListener('pageshow', () => say({ type: 'hi' }));
  }

  function start() {
    layout();
    show('hero', [0, .9]);
    pick();
    sections.forEach(s => seen.observe(s));

    addEventListener('scroll', pick, { passive: true });
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX / innerWidth; pointer.y = e.clientY / innerHeight; pointer.moved = true;
    }, { passive: true });
    addEventListener('pointerdown', e => {
      const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
      press(x, y); say({ type: 'press', x, y });
    });
    document.addEventListener('visibilitychange', () => document.hidden ? rest() : wake());
    setInterval(() => { if (still && !covered && scene === SCENES.clock) settle(); }, 1e4); // a paused clock still tells the time

    let queued, width = innerWidth, height = innerHeight;
    addEventListener('resize', () => {
      clearTimeout(queued);
      queued = setTimeout(() => {
        // a phone's address bar sliding away is not worth rebuilding every pin
        if (innerWidth === width && Math.abs(innerHeight - height) < 120) { size(); if (still) settle(); return; }
        width = innerWidth; height = innerHeight;
        layout(); front = 1e9;
        if (still) settle(); else { plan(); z.set(tz); paint(1); }
      }, 120);
    });
    canvas.addEventListener('webglcontextlost', () => { rest(); covered = true; flat(); });

    const toggle = document.getElementById('motion');
    const label = () => { toggle.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion'); toggle.toggleAttribute('data-still', still); };
    toggle.hidden = false; label();
    toggle.addEventListener('click', () => { still = !still; label(); if (still) settle(); else wake(); });
    reduced.addEventListener('change', () => { still = reduced.matches; label(); if (still) settle(); else wake(); });
  }

  // Pins copy the display face, so wait for it, but not forever.
  Promise.race([document.fonts.load('800 40px Anybody'), new Promise(r => setTimeout(r, 2500))]).then(start, start);
})();

/* ---------- small page behaviour that works without the surface ---------- */
(() => {
  const root = document.documentElement;
  const copy = document.getElementById('copy'), said = document.getElementById('copied');
  copy.hidden = !navigator.clipboard;
  copy.addEventListener('click', () => navigator.clipboard.writeText(copy.dataset.email).then(
    () => { said.textContent = 'Copied'; setTimeout(() => { said.textContent = ''; }, 2500); },
    () => { said.textContent = 'Copying is blocked here. Select the address instead.'; },
  ));

  // The header sits on teal most of the way, and on marigold over the band.
  new IntersectionObserver(([e]) => document.getElementById('top').classList.toggle('on-band', e.isIntersecting), { rootMargin: '-32px 0px -95% 0px' })
    .observe(document.querySelector('.band'));

  const second = document.getElementById('second');
  if (root.classList.contains('live') && 'BroadcastChannel' in window && matchMedia('(hover: hover) and (min-width: 900px)').matches) {
    document.getElementById('share').hidden = false;
    second.addEventListener('click', () => open(location.pathname, '_blank', `popup,width=${Math.round(screen.availWidth * .42)},height=${Math.round(screen.availHeight * .7)}`));
  }
})();
