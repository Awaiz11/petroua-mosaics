/* Petroua: every stone on the page. No library: one WebGL2 program lays about nine thousand small stones, and the graphics chip moves them. */
(() => {
const stay = window.stay = window.stay || {}; Object.assign(stay, { story: stay.story || 0, hidden: false });
const canvas = document.getElementById('stage'); if (!canvas) return;
const asked = new URLSearchParams(location.search).get('q'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const coarse = (() => { const g = document.createElement('canvas').getContext('webgl'); if (!g) return false; const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /HD Graphics|SwiftShader|llvmpipe|Basic Render|Mali-(4|T)|Adreno \(TM\) [345]/.test(n); })(), weak = asked === null && coarse, few = phone || weak;
const gl = canvas.getContext('webgl2', { antialias: !weak, alpha: false, powerPreference: 'high-performance' });
if (!gl) { document.documentElement.classList.add('flat'); return; }

/* ---------- small maths ---------- */
const { sin, cos, PI, abs, min, max, sqrt, atan2, floor, hypot, round, exp, sign } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, spread = (a = 1) => (rnd() - .5) * 2 * a, any = l => l[rnd() * l.length | 0];
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); }, noise = (x, y) => { const i = floor(x), j = floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const mult = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const lookAt = (e, c, up = [0, 1, 0]) => { const z = unit(sub(e, c)), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const lens = (fov, asp, n, f, sx, sy) => { const k = 1 / Math.tan(fov * PI / 360); return new Float32Array([k / asp, 0, 0, 0, 0, k, 0, 0, -sx * 2, -sy * 2, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const flatLens = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const along = (pts, u) => { /* smooth value from [at, value] pairs */ let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const [a, x] = pts[i], [b, y] = pts[i + 1]; return mix(x, y, ss(0, 1, (u - a) / (b - a)) * .6 + clamp((u - a) / (b - a)) * .4); };

/* ---------- stones ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const COL = {}; for (const k in stay.col) COL[k] = stay.col[k];
for (const k in COL) COL[k] = hex(COL[k]);
const N = few ? 7600 : 9600;
/* how each stone shines: 0 limestone, .5 marble, .8 glass, 1 gold leaf */
const Heap = () => ({ n: 0, p: new Float32Array(N * 4), q: new Float32Array(N * 4), s: new Float32Array(N * 4), c: new Uint8Array(N * 4) });
/* no small arrays in here: it runs forty thousand times, and the browser would have to stop and sweep up after it */
const put = (h, p, T, Nn, sx, sy, sz, col, shine = .3, kind = 0) => { if (h.n >= N) return; const i = h.n++ * 4; let nx = Nn[0], ny = Nn[1], nz = Nn[2], l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; const dt = T[0] * nx + T[1] * ny + T[2] * nz; let a = T[0] - nx * dt, b = T[1] - ny * dt, c = T[2] - nz * dt; l = 1 / (sqrt(a * a + b * b + c * c) || 1); a *= l; b *= l; c *= l;
  const g = b * nz - c * ny, j = c * nx - a * nz, k = a * ny - b * nx, d = nx, e = ny, f = nz, tr = a + e + k; let x, y, z, w; /* basis to quaternion */
  if (tr > 0) { const s = .5 / sqrt(tr + 1); w = .25 / s; x = (f - j) * s; y = (g - c) * s; z = (b - d) * s; } else if (a > e && a > k) { const s = 2 * sqrt(1 + a - e - k); w = (f - j) / s; x = .25 * s; y = (d + b) / s; z = (g + c) / s; } else if (e > k) { const s = 2 * sqrt(1 + e - a - k); w = (g - c) / s; x = (d + b) / s; y = .25 * s; z = (j + f) / s; } else { const s = 2 * sqrt(1 + k - a - e); w = (b - d) / s; x = (g + c) / s; y = (j + f) / s; z = .25 * s; }
  const P = h.p, Q = h.q, S = h.s, C = h.c; P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; P[i + 3] = kind; Q[i] = x; Q[i + 1] = y; Q[i + 2] = z; Q[i + 3] = w; S[i] = sx; S[i + 1] = sy; S[i + 2] = sz; S[i + 3] = rnd(); const v = .78 + rnd() * .36, warm = spread(9); C[i] = clamp(col[0] * v + warm, 6, 250); C[i + 1] = clamp(col[1] * v, 6, 250); C[i + 2] = clamp(col[2] * v - warm, 6, 250); C[i + 3] = shine * 255; };
/* rows of stones round a tube: at(u) gives the middle, size(u, a) the radius, a = 0 on top */
const tube = (h, t, from, to, len, at, size, paint, kind = 0, thick = .05, cover = .93) => { const rows = round(len / t); for (let r = 0; r < rows; r++) { const u = mix(from, to, (r + .5) / rows), e = (to - from) / rows * .5; let per = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, p = size(u, a), q = size(u, a + TAU / 24); per += hypot(...sub(at(u, p), at(u, q))); } const n = max(3, round(per / t)), off = rnd(); for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU - PI, d = PI / n, P = at(u, size(u, a)), A = at(u, size(u, a - d)), B = at(u, size(u, a + d)), F = at(u + e, size(u + e, a)), K = at(u - e, size(u - e, a)), T = sub(B, A), L = sub(F, K), w = hypot(...T), l = hypot(...L); if (w < .004) continue; const nn = unit(cross(L, T)); const [col, shine] = paint(u, a > PI ? a - TAU : a); put(h, sub(P, mul(nn, thick * .5)), T, nn, w * cover, thick, l * cover, col, shine, kind); } } };
/* fill a drawn outline with rows, on both faces of a thin plate */
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const smooth = P => { for (let k = 0; k < 2; k++) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; }); return P; };
const plate = (h, P, t, map, thick, paint, kind) => { P = smooth(P); const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys); for (let y = y0 + t * .4; y < y1; y += t) { const off = rnd() * t; for (let x = x0 - off; x < x1; x += t) if (inside(P, x, y)) for (const f of [1, -1]) { const m = map(x, y, f * thick * .5); put(h, m.p, m.t, mul(m.n, f), t * .92, thick * .9, t * .92, ...paint(x, y), kind); } } };

/* ---------- the pictures ---------- */
const BIG = 3.1; const PROFILE = { h: [[0, .022], [.03, .045], [.09, .062], [.115, .10], [.145, .175], [.20, .245], [.3, .325], [.40, .345], [.52, .315], [.66, .225], [.80, .135], [.92, .08], [1, .055]], w: [[0, .02], [.04, .045], [.1, .06], [.14, .14], [.22, .235], [.34, .30], [.46, .285], [.6, .205], [.76, .105], [.9, .045], [1, .032]], c: [[0, -.135], [.1, -.10], [.15, -.02], [.25, .015], [.45, .02], [.7, .02], [1, .05]] };
const dolphin = (h, t, k, kind) => { /* s runs from the nose back; x forward, y up, z to the side */
  const L = BIG * k, at = (u, c) => [(.45 - u) * L, (c[0] + along(PROFILE.c, u)) * k, c[1] * k], size = (u, a) => { const y = cos(a), z = sin(a), H = along(PROFILE.h, u) * (y < 0 ? .92 : 1), W = along(PROFILE.w, u); return [y * H, z * W]; };
  tube(h, t, .004, .985, L, at, size, (u, a) => { const b = abs(a) + .16 * sin(u * 7 + 1.2) + spread(.05), e = hypot((u - .178) * L / k, (abs(a) - 1.42) * .2); if (e < .036) return [COL.basalt, .9]; if (e < .078) return [COL.chalk, .6]; if (u < .13 && abs(abs(a) - 1.75) < .22) return [COL.jasper, .5]; if (b < 1.0) return [any([COL.smalt, COL.night, COL.smalt, COL.smalt]), .82]; if (b < 1.2) return [COL.gold, 1]; if (b < 1.5) return [any([COL.sea, COL.deep, COL.sea]), .8]; if (b < 1.8) return [any([COL.verdigris, COL.sea, COL.verdigris]), .8]; if (b < 2.05) return [COL.ice, .7]; return [any([COL.chalk, COL.chalk, COL.pearl, COL.bone]), .4]; }, kind, .045 * k);
  const fin = () => [any([COL.night, COL.smalt]), .82];
  plate(h, [[-.02, .24], [-.10, .42], [-.30, .60], [-.40, .60], [-.36, .44], [-.42, .22]].map(p => [p[0] * k, p[1] * k]), t * .95, (x, y, o) => ({ p: [x, y, o], n: [0, 0, 1], t: [1, 0, 0] }), .05 * k, fin, kind);
  for (const f of [1, -1]) { plate(h, [[.62, .16], [.50, .30], [.26, .56], [.10, .66], [.16, .44], [.34, .18]].map(p => [p[0] * k, p[1] * k]), t * .95, (x, y, o) => ({ p: [x, (-.10 * k - (y - .16 * k) * .62) + o, f * y * .86], n: [0, .85, f * .52], t: [1, 0, 0] }), .045 * k, fin, kind);
    plate(h, [[-1.60, 0], [-1.68, .20], [-1.90, .46], [-2.10, .58], [-2.04, .34], [-1.90, .10], [-1.84, 0]].map(p => [p[0] * k, p[1] * k]), t * .95, (x, y, o) => ({ p: [x, .03 * k + o, f * (y + .01)], n: [0, 1, 0], t: [1, 0, 0] }), .045 * k, fin, kind); } };
const ragged = (x, z, rx, rz, s) => hypot(x / rx, z / rz) * (1 + .13 * (noise(atan2(z / rz, x / rx) * 1.6 + 9 + s, s) - .5) + .10 * (noise(x * 1.3 + s, z * 1.3) - .5));
const water = (h, t, rx, rz, z0, paint, s = 3, top = N) => { for (let z = -rz; z < rz; z += t) { let x = -rx * 1.05 + rnd() * t; while (x < rx * 1.05) { const w = t * (.78 + rnd() * .5), X = x + w / 2, bend = .22 * sin(X * .95 + z * .8) + .10 * sin(X * 2.1 - z * .6 + 1), sl = .209 * cos(X * .95 + z * .8) + .21 * cos(X * 2.1 - z * .6 + 1), Z = z + bend, e = ragged(X, Z, rx, rz, s); x += w; if (e > 1 || h.n >= top || e > .87 && rnd() < (e - .87) / .13) continue; const [c, sh] = paint(X, Z, e); put(h, [X, .012, Z + z0], [1, 0, sl], [spread(.05), 1, spread(.05)], w * .92, .05, t * .92, c, sh, 1); } } };
const loose = (h, n, rx, rz, z0, cols, kind = 0) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 1.02 + rnd() ** 2 * .42, w = .09 + rnd() * .06; put(h, [cos(a) * rx * r, .022, sin(a) * rz * r + z0], [cos(i), 0, sin(i)], [spread(.12), 1, spread(.12)], w, .05, w * (.8 + rnd() * .4), any(cols), rnd() * .8, kind); } };
const seaPaint = (x, z) => { const v = sin(z * 3.1 + 1.1 * sin(x * .9 + .4) + .5 * sin(x * 2.3)), r = rnd(); if (v > .86) return [r < .6 ? COL.chalk : r < .85 ? COL.pearl : COL.ice, .35]; if (v > .62) return [r < .7 ? COL.ice : COL.verdigris, .7]; if (v > .15) return [r < .55 ? COL.verdigris : r < .9 ? COL.sea : COL.ice, .82]; if (v > -.4) return [r < .6 ? COL.sea : COL.deep, .85]; if (v > -.8) return [r < .55 ? COL.deep : COL.smalt, .85]; return [r < .7 ? COL.smalt : COL.night, .85]; };
const SEA = [4.7, 3.1, -.2, .75], pic = {};
pic.sea = () => { const h = Heap(), t = few ? .112 : .092; dolphin(h, few ? .066 : .056, 1, 2); dolphin(h, few ? .056 : .048, .66, 3); /* splash: x = turn, y = speed, z = which leap and end */ for (let i = 0; i < 200; i++) put(h, [rnd() * TAU, .7 + rnd() * .9, (i % 4)], [1, 0, 0], [0, 1, 0], .05 + rnd() * .04, .035, .05 + rnd() * .03, any([COL.chalk, COL.ice, COL.chalk, COL.sea]), .8, 4); loose(h, 90, SEA[0], SEA[1], SEA[2], [COL.sea, COL.ice, COL.smalt, COL.chalk, COL.gold]); water(h, t, SEA[0], SEA[1], SEA[2], seaPaint); for (let i = 0; i < h.n; i++) if (h.p[i * 4 + 3] < 1.5) h.p[i * 4] += SEA[3]; return h; };

const blobs = [[-.10, 2.62, -.05, .74], [-1.02, 2.40, .18, .62], [1.06, 2.52, -.12, .66], [-.58, 3.10, -.22, .52], [.52, 3.20, .02, .58], [-1.72, 1.98, -.10, .42], [1.80, 2.02, .20, .46], [.22, 2.42, .70, .50], [.42, 2.34, -.66, .46], [-1.30, 2.92, -.10, .36], [1.36, 3.06, .10, .38], [-.72, 2.10, .66, .38], [1.02, 1.98, .62, .36]];
const trunk = { at: (u, c) => [.20 * sin(u * 3.1) * u + c[0], u * 1.60, .14 * sin(u * 2.4 + 1) - .1 + c[1]], size: (u, a) => { const R = mix(.40, .30, u) + .42 * exp(-u * 8) + .16 * ss(.70, 1, u); return [cos(a), sin(a)].map(x => x * R * (1 + .22 * cos(3 * a + u * 6.5) + .12 * cos(5 * a - u * 9) + .06 * cos(9 * a + u * 14))); } };
const limb = (A, B, r0, r1, sag) => { const d = unit(sub(B, A)), X = unit(cross(d, abs(d[2]) > .8 ? [1, 0, 0] : [0, 0, 1])), Y = cross(X, d); return { len: hypot(...sub(B, A)), at: (u, c) => add(add(A, mul(sub(B, A), u)), add([0, -sag * sin(u * PI), 0], add(mul(X, c[0]), mul(Y, c[1])))), size: (u, a) => [cos(a), sin(a)].map(x => x * mix(r0, r1, u) * (1 + .12 * cos(3 * a + u * 4))) }; };
const limbs = () => { const top = trunk.at(.94, [0, 0]); return blobs.slice(0, 9).map(b => limb(top, [b[0], b[1] - b[3] * .3, b[2]], .14, .045, .06)); };
pic.olive = () => { const h = Heap(), t = few ? .125 : .108, tt = few ? .098 : .084, [cx, cz, rx, rz] = OLIVE;
  const bark = (u, a) => { const v = cos(3 * a + u * 6.5) * .5 + cos(5 * a - u * 9) * .25 + spread(.45); return [v > .45 ? COL.sand : v > .1 ? COL.grey : v > -.3 ? COL.umber : any([COL.basalt, COL.umber]), .15]; };
  tube(h, tt * .86, 0, 1, 1.75, trunk.at, trunk.size, bark, 0, .05, .94); limbs().forEach(l => tube(h, tt * .74, .02, .96, l.len, l.at, l.size, bark, 0, .04, .92));
  /* fallen olives and a basket's worth of loose stones */ for (let i = 0; i < 46; i++) { const a = rnd() * TAU, q = .55 + rnd() * 1.5; put(h, [cos(a) * q * 1.2 + cx, .06 + .30 * exp(-((q * 1.2 / rx) ** 2) * 4.5), sin(a) * q * .8 + cz], [cos(i), 0, sin(i)], [spread(.5), 1, spread(.5)], .06, .06, .075, any([COL.plum, COL.olive, COL.basalt, COL.moss]), .85, 0); }
  loose(h, 60, rx, rz, cz, [COL.leaf, COL.ochre, COL.silver, COL.clay, COL.moss]);
  /* the ground is laid in rings round the trunk */ for (let q = .46; q < 1.1 * rx; q += t) { let a = rnd(); const end = a + TAU; while (a < end) { const e = hypot(cos(a) * 1, sin(a) * rz / rx) * q, w = t * (.8 + rnd() * .5) / max(.2, e), b = a + w / 2; a += w; const x = cos(b) * q, z = sin(b) * q * rz / rx, k = ragged(x, z, rx, rz, 11); if (k > 1 || k > .86 && rnd() < (k - .86) / .14) continue; const v = sin(q * 3.4 + 1.4 * noise(x * .8 + 5, z * .8) * 3), g = rnd(); const c = v > .55 ? (g < .6 ? COL.sand : COL.bone) : v > .05 ? (g < .6 ? COL.ochre : COL.sand) : v > -.45 ? (g < .55 ? COL.olive : COL.leaf) : v > -.8 ? (g < .6 ? COL.clay : COL.ochre) : (g < .6 ? COL.moss : COL.umber); put(h, [x + cx, .012, z + cz], [-sin(b), 0, cos(b) * rz / rx], [spread(.05), 1, spread(.05)], w * e * .92, .05, t * .9, c, .22 + .3 * (g > .8), 1); } }
  /* leaves: long thin slips of green stone and glass */ const room = N - h.n, all = blobs.reduce((x, b) => x + b[3] ** 2, 0); for (const b of blobs) { const n = floor(room * b[3] ** 2 / all); for (let i = 0; i < n; i++) { let d, p, tries = 0; do { d = unit([spread(), spread(.8) + .22, spread()]); p = [b[0] + d[0] * b[3], b[1] + d[1] * b[3] * .84, b[2] + d[2] * b[3]].map((x, j) => x + spread(.07)); } while (++tries < 5 && blobs.some(o => o !== b && hypot(p[0] - o[0], (p[1] - o[1]) / .84, p[2] - o[2]) < o[3] * .9)); if (rnd() < .045) { put(h, add(p, [0, -.05, 0]), [1, 0, 0], d, .062, .062, .08, any([COL.plum, COL.basalt, COL.olive]), .9, 5); continue; } const nn = unit(add(d, [spread(.7), spread(.5) + .25, spread(.7)])), T = unit(add(cross(nn, [spread(), spread(), spread()]), [0, -.35, 0])), q = d[1] + spread(.5); put(h, p, T, nn, .155 + rnd() * .06, .022, .052 + rnd() * .018, q > .45 ? any([COL.silver, COL.leaf, COL.silver]) : q > -.1 ? any([COL.leaf, COL.olive, COL.silver]) : any([COL.olive, COL.moss, COL.moss]), rnd() < .5 ? .8 : .3, 5); } } return h; };
const OLIVE = [0, 0, 3.7, 2.6], DUSK = [0, -.35, 5.4, 3.0];
/* Aphrodite's rock, west of Paphos, with the sun going down behind it */
const boulder = (x, z, r, tall, sd, lean = 0) => { const crag = (u, a) => { const c = cos(a), s = sin(a); let k = 0; for (let i = 0; i < 7; i++) { const b = hash(i, sd) * TAU, w = .62 + hash(i + 9, sd) * .42 - u * (.10 + hash(i + 5, sd) * .42), d = c * cos(b) + s * sin(b); if (d > .05) k = max(k, d / w); } /* flat broken faces */ return 1 / max(.62, k) * (1 + .13 * (noise(c * 3 + sd, s * 3 + u * 7) - .5) - .10 * ss(.62, .8, noise(c * 2.2 + sd * 3, s * 2.2 + 4)) - .05 * (floor(u * 6 + noise(c * 2, s * 2 + sd) * 1.4) % 2)); }; return { len: tall * 1.2, at: (u, c) => [x + c[0] + lean * u * u, -.12 + u * tall, z + c[1]], size: (u, a) => { const k = r * (1 - .38 * u) * (u > .86 ? sqrt(max(.0004, 1 - ((u - .86) / .14) ** 2)) : 1) * crag(u, a); return [cos(a) * k, sin(a) * k * .82]; } }; };
const rocks = [boulder(-.72, .05, .66, 1.62, 3, .16), boulder(-1.62, .46, .40, .78, 8, -.06), boulder(.36, .86, .27, .44, 15), boulder(-2.25, .95, .24, .30, 27), boulder(3.0, -.35, .34, .52, 22)];
const R0 = 1.18; pic.dusk = () => { const h = Heap(), t = few ? .108 : .09;
  rocks.forEach((b, j) => tube(h, t * .80, 0, .985, b.len, b.at, b.size, (u, a) => { const y = u * [1.62, .78, .44, .30, .52][j]; if (y < .2 + spread(.05)) return [any([COL.umber, COL.basalt, COL.moss]), .75]; const v = noise(a * 1.5 + j * 7, u * 9) + spread(.26); return [v > .74 ? COL.chalk : v > .52 ? COL.bone : v > .36 ? COL.pearl : v > .2 ? COL.grey : any([COL.umber, COL.clay, COL.grey]), .12]; }, 0, .055, .95));
  const [X, Y, Z] = SUNC; for (let q = t * .4; q < R0; q += t * .82) { const n = max(4, round(TAU * q / (t * .82))), off = rnd(); for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU, k = q / R0, d = [cos(a), sin(a), 0], z = .26 * sqrt(1 - k * k); const c = k > .93 ? [COL.jasper, .6] : k > .84 ? [COL.gold, 1] : k > .74 ? [any([COL.orange, COL.jasper, COL.orange]), .75] : k > .50 ? [rnd() < .8 ? COL.gold : COL.sun, 1] : k > .42 ? [COL.orange, .75] : [rnd() < .7 ? COL.sun : COL.gold, 1]; put(h, [X + d[0] * q, Y + d[1] * q, Z + z], [-d[1], d[0], 0], [d[0] * k * .32, d[1] * k * .32, 1], TAU * q / n * .94, .06, t * .78, ...c, 6); } }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, long = i % 2 ? .58 : .84, d = [cos(a), sin(a), 0], p = [-d[1], d[0], 0]; for (let q = .08; q < long; q += t * .8) { const w = (i % 2 ? .20 : .25) * (1 - q / long) + .03, n = max(1, round(w / (t * .74))), wav = i % 2 ? 0 : .045 * sin(q * 11); for (let j = 0; j < n; j++) { const l = (j + .5) / n * w - w / 2 + wav; put(h, [X + d[0] * (R0 + q) + p[0] * l, Y + d[1] * (R0 + q) + p[1] * l, Z + .02], p, [0, 0, 1], w / n * .92, .055, t * .76, i % 2 ? any([COL.orange, COL.jasper]) : any([COL.gold, COL.sun, COL.gold]), i % 2 ? .75 : 1, 6); } } }
  loose(h, 70, DUSK[2], DUSK[3], DUSK[1], [COL.plum, COL.orange, COL.rose, COL.gold, COL.smalt, COL.chalk]);
  water(h, t, DUSK[2], DUSK[3], DUSK[1], (x, z) => { const v = sin(z * 3.0 + 1.0 * sin(x * .9 + .4) + .5 * sin(x * 2.3)), q = rnd(), glow = exp(-(((x - X) / (.55 + .12 * (z + 3))) ** 2)); if (q < glow * .82) return v > 0 ? [any([COL.gold, COL.sun]), 1] : [any([COL.orange, COL.rose, COL.gold]), .85]; if (v > .8) return [q < .7 ? COL.rose : COL.chalk, .6]; if (v > .35) return [q < .6 ? COL.plum : COL.rose, .82]; if (v > -.3) return [q < .6 ? COL.smalt : COL.plum, .85]; return [q < .6 ? COL.night : COL.smalt, .85]; }, 17); return h; };

/* ---------- floors ---------- */
const HOUSE = [0, 0, 2.7, 1.86], room = ({ w = 4, d = 3 } = {}) => { const a = clamp(w / d, .45, 2.4), X = min(2.7, 1.95 * a), Z = min(1.95, X / a); HOUSE[2] = Z * a; HOUSE[3] = Z; STOPS[4].bed = [0, 0, HOUSE[2] + .13, HOUSE[3] + .13]; }; const wrap = (x, n) => x - n * floor(x / n), PAL = stay.palettes, DESIGN = stay.designs;
const laid = (name, palette) => { const h = Heap(); h.lies = 1; const f = DESIGN[name], P = PAL[palette].map(c => COL[c]), [, , X, Z] = HOUSE, t = few ? .072 : .0615, S = [.35, .6, .75, .75, .6], edge = .27; const paintAt = (x, z) => { const e = min(X - abs(x), Z - abs(z)); if (e < t * 1.05) return { c: 1, a: 0 }; if (e < edge - t) return { c: wrap(floor((abs(z) > Z - edge && X - abs(x) > Z - abs(z) ? x : z) / (t * 2)), 2) ? 3 : 0, a: 0 }; if (e < edge) return { c: 1, a: 0 }; return f(x + 20.0, z + 20.0); };
  loose(h, 90, X * 1.12, Z * 1.16, 0, P); for (let i = 0; i < h.n; i++) h.p[i * 4 + 1] = .04; const nx = round(2 * X / t), nz = round(2 * Z / t); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) / nx * 2 * X - X, z = (j + .5) / nz * 2 * Z - Z, q = paintAt(x + spread(.008), z + spread(.008)); let a = q.a || 0; a = wrap(a + PI / 4, PI / 2) - PI / 4; const k = 1 - .16 * abs(sin(2 * a)), w = t * (.95 - rnd() * .07) * k, l = t * (.95 - rnd() * .07) * k; a += spread(.05); put(h, [x + spread(.004), .02, z + spread(.004)], [cos(a), 0, sin(a)], [spread(.03), 1, spread(.03)], w, .05, l, P[q.c], S[q.c] * (.6 + rnd() * .6), 0); } return h; };
pic.floor = () => { room(stay.floor); return laid(stay.floor?.design || 'waves', stay.floor?.palette || 'harbour'); };

/* ---------- a name: rows of stones that follow the letters ---------- */
const PLATE = { w: 4.3, h: 1.5, y: .95 }; const INK = stay.inks, GROUND = stay.grounds;
const pad = document.createElement('canvas'); const plaque = ({ text = 'Petroua', ink = 'smalt', ground = 'chalk' } = {}) => { const h = Heap(), px = 110, W2 = round(PLATE.w * px), H2 = round(PLATE.h * px), t = (few ? .068 : .058) * px; pad.width = W2; pad.height = H2; const g = pad.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let fs = 118; const font = () => g.font = '800 ' + fs + 'px "Commissioner", "Segoe UI", sans-serif'; font(); const word = text.trim() || 'Petroua', wid = g.measureText(word).width; if (wid > W2 - 72) { fs = max(40, fs * (W2 - 72) / wid); font(); } const m = g.measureText(word), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent; g.fillText(word, W2 / 2, H2 / 2 + (up - dn) / 2);
  const A = g.getImageData(0, 0, W2, H2).data, n = W2 * H2, inn = new Float32Array(n), out = new Float32Array(n); for (let i = 0; i < n; i++) { const on = A[i * 4 + 3] > 127; inn[i] = on ? 1e4 : 0; out[i] = on ? 0 : 1e4; }
  const field = d => { const s = 1.4142; for (let y = 1; y < H2; y++) for (let x = 1; x < W2 - 1; x++) { const i = y * W2 + x; d[i] = min(d[i], d[i - 1] + 1, d[i - W2] + 1, d[i - W2 - 1] + s, d[i - W2 + 1] + s); } for (let y = H2 - 2; y >= 0; y--) for (let x = W2 - 2; x > 0; x--) { const i = y * W2 + x; d[i] = min(d[i], d[i + 1] + 1, d[i + W2] + 1, d[i + W2 + 1] + s, d[i + W2 - 1] + s); } }; field(inn); field(out);
  const used = new Uint8Array(n), free = (x, y, a, w, l, k = .80) => { const c = cos(a), s = sin(a); let bad = 0, all = 0; for (let u = -k; u <= k + .01; u += k / 2) for (let v = -k; v <= k + .01; v += k / 2) { const X = round(x + (u * c * w - v * s * l) / 2), Y = round(y + (u * s * w + v * c * l) / 2); all++; if (X < 0 || Y < 0 || X >= W2 || Y >= H2 || used[Y * W2 + X]) bad++; } return bad / all < .08; }, take = (x, y, a, w, l) => { const c = cos(a), s = sin(a); for (let u = -w / 2; u <= w / 2; u += .7) for (let v = -l / 2; v <= l / 2; v += .7) { const X = round(x + u * c - v * s), Y = round(y + u * s + v * c); if (X >= 0 && Y >= 0 && X < W2 && Y < H2) used[Y * W2 + X] = 1; } };
  const lay = (x, y, a, w, l, cols, shine) => { take(x, y, a, w * .98, l * .98); put(h, [(x - W2 / 2) / px, PLATE.y - (y - H2 / 2) / px, .075], [cos(a), -sin(a), 0], [spread(.04), spread(.04), 1], w / px * .93, .05, l / px * .93, COL[any(cols)], shine, 0); };
  const e = t * 1.0; for (let x = e / 2; x < W2; x += e) for (const y of [e / 2, H2 - e / 2]) lay(x, y, 0, e, e, floor(x / e) % 4 < 2 ? INK[ink] : GROUND[ground], .7); for (let y = e * 1.5; y < H2 - e; y += e) for (const x of [e / 2, W2 - e / 2]) lay(x, y, 0, e, e, floor(y / e) % 4 < 2 ? INK[ink] : GROUND[ground], .7);
  const walk = (d, level, cols, shine, wide) => { for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) { const i = y * W2 + x; if (abs(d[i] - level) > .55 || used[i]) continue; const gx = d[i + 2] - d[i - 2] + (d[i + 2 + W2] - d[i - 2 + W2] + d[i + 2 - W2] - d[i - 2 - W2]) * .5, gy = d[i + 2 * W2] - d[i - 2 * W2] + (d[i + 1 + 2 * W2] - d[i + 1 - 2 * W2] + d[i - 1 + 2 * W2] - d[i - 1 - 2 * W2]) * .5; let a = atan2(gy, gx) + PI / 2; for (const w of [wide, wide * .72, wide * .5]) if (free(x, y, a, w, t * .9)) { lay(x, y, a, w, t * .96, cols, shine); break; } } };
  for (let k = .5; k < 6; k++) walk(inn, k * t, INK[ink], ink === 'gold' ? 1 : .82, t * 1.02); walk(out, t * .55, GROUND[ground], .4, t * 1.02); walk(out, t * 1.58, GROUND[ground], .4, t * 1.02);
  for (const [w, l] of [[t, t], [t * .7, t], [t * .5, t * .62]]) for (let y = e + t / 2; y < H2 - e; y += l < t ? 2 : t) for (let x = e + t / 2; x < W2 - e; x += w < t ? 2 : t * .25) if (!used[round(y) * W2 + round(x)] && free(x, y, 0, w, l)) lay(x, y, spread(.05), w, l, GROUND[ground], .3 + rnd() * .3);
  loose(h, 120, 2.9, 1.3, .75, [...INK[ink], ...GROUND[ground]].map(c => COL[c])); return h; };
pic.name = () => plaque(stay.plate);

/* ---------- programs ---------- */
const COMMON = `#version 300 es
precision highp float;precision highp sampler2DShadow;
uniform mat4 vp,lp;uniform vec3 eye,sd,sc,sky,gnd,bgA,bgB;uniform float t,m,cut;uniform vec4 bed,bed2;uniform vec2 px;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
uniform sampler2D nz;
#define tx(p) texture(nz,(p)*.00390625)
uniform float swell,hill,square;
vec3 sw3(vec2 p){vec2 b=(p-bed.xy)/bed.zw;float e=length(b),a=swell*(1.-smoothstep(.45,.98,e)),l=hill*exp(-e*e*4.5)*(1.-smoothstep(.8,1.,e));vec3 up=vec3(l,-9.*l*b/bed.zw);if(a<=.0005)return up;vec3 q=vec3(p.x*1.25+p.y*.45-t*1.25,p.x*.6-p.y*1.1-t*.85+1.7,p.x*2.6+p.y*1.7-t*2.1),s=sin(q)*vec3(.5,.36,.13),c=cos(q)*vec3(.5,.36,.13);return up+a*vec3(.62+s.x+s.y+s.z,c.x*1.25+c.y*.6+c.z*2.6,c.x*.45-c.y*1.1+c.z*1.7);}
vec2 leap(float k){float T=k<.5?7.4:6.1;return vec2(fract(t/T+(k<.5?.30:.76)),T);}
/* a leap: the middle of the body goes round a circle that is half under the sea */
void ring(float k,float a,out vec3 o,out vec3 f,out vec3 u,out vec3 s,out float R){R=k<.5?2.35:1.62;vec3 c=k<.5?vec3(.35,-.92,-.35):vec3(-1.45,-.72,.95);f=normalize(k<.5?vec3(-.93,0.,.36):vec3(-.97,0.,.22));s=vec3(-f.z,0.,f.x);u=f*sin(a)+vec3(0.,cos(a),0.);o=c;f=f*cos(a)-vec3(0.,sin(a),0.);}
`;
const PLACE = `
void place(vec4 P,vec4 Q,vec4 S,vec3 k,out vec3 c,out vec3 o){float w=P.w;c=P.xyz;o=qr(Q,k*S.xyz);if(w<.5)return;
 if(w<1.5){vec3 h=sw3(c.xz);c.y+=h.x;o.y+=dot(h.yz,o.xz);return;}
 if(w<3.5){float id=w-2.;vec3 C,f,u,s;float R;vec2 q=leap(id);float mid=mix(-1.95,1.95,q.x),bend=c.x,tail=clamp((.2-bend)/1.6,0.,1.5);c.y+=sin(t*5.2-bend*1.4)*.075*tail*tail;ring(id,mid+bend/2.35*(id<.5?1.:1.45),C,f,u,s,R);c=C+u*(R+c.y)+s*c.z;o=f*o.x+u*o.y+s*o.z;return;}
 if(w<4.5){float id=floor(c.z*.5),end=c.z-id*2.;vec2 q=leap(id);vec3 C,f,u,s;float R;ring(id,0.,C,f,u,s,R);float wl=acos(clamp(-C.y/R,-1.,1.)),at=end<.5?-wl-.35:wl-.55,when=(at+1.95)/3.9;float z=mod(q.x-when,1.)*q.y-S.w*.55;vec3 b=C+f*R*sin(end<.5?-wl:wl);b.y=.12;if(z<0.||z>1.1){c=vec3(0.,-3.,0.);o*=0.;return;}
  float sp=c.y,a=c.x;c=b+vec3(cos(a),0.,sin(a))*(.22+z*sp*.62)+vec3(0.,z*sp*2.6-z*z*2.9,0.)+f*z*.5;o=qr(normalize(vec4(sin(a)*sin(z*5.),cos(a)*sin(z*4.),sin(a*2.)*sin(z*5.),cos(z*5.)+1.01)),o)*(1.-z*.7);if(c.y<0.)o*=0.;return;}
 if(w<5.5){float a=sin(t*1.1+c.x*1.7+c.z*1.3)+.5*sin(t*2.3+S.w*40.);c+=vec3(.022,.008,.014)*a;o=qr(normalize(vec4(.05*a,.03*a,.05*sin(t*1.7+S.w*30.),1.)),o);return;}
 {float a=t*.04;vec2 r=vec2(cos(a),sin(a));vec3 d=c-vec3(${'SUNC'});c=vec3(d.x*r.x-d.y*r.y,d.x*r.y+d.y*r.x,d.z)+vec3(${'SUNC'});o.xy=mat2(r.x,r.y,-r.y,r.x)*o.xy;}
}`;
const SUNC = [1.15, 1.42, -1.9];
const LIGHT = `
uniform sampler2DShadow sm;uniform float soft;
float lit(vec3 s){if(s.x<.002||s.x>.998||s.y<.002||s.y>.998)return 1.;float b=.0016;vec2 r=vec2(soft);
#ifdef LITE
return(texture(sm,vec3(s.xy+r*vec2(-.45,-.35),s.z-b))+texture(sm,vec3(s.xy+r*vec2(.45,.35),s.z-b)))*.5;
#else
return(texture(sm,vec3(s.xy+r*vec2(-.6,-.2),s.z-b))+texture(sm,vec3(s.xy+r*vec2(.2,-.6),s.z-b))+texture(sm,vec3(s.xy+r*vec2(.6,.2),s.z-b))+texture(sm,vec3(s.xy+r*vec2(-.2,.6),s.z-b)))*.25;
#endif
}
vec3 paper(vec2 u){float v=length((u-vec2(.62,.62))*vec2(1.,.8));return mix(bgA,bgB,smoothstep(.0,1.05,v));}
vec3 film(vec3 c){c=max(c,0.)*.82;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(c,vec3(.4545));return c+(h2(gl_FragCoord.xy+t)-.5)*.012;}
`;
const STONE_V = COMMON + PLACE.replace(/SUNC/g, SUNC.map(x => x.toFixed(2)).join(',')) + `
layout(location=0)in vec3 k;
layout(location=2)in vec4 P0;layout(location=3)in vec4 Q0;layout(location=4)in vec4 S0;layout(location=5)in vec4 C0;
layout(location=6)in vec4 P1;layout(location=7)in vec4 Q1;layout(location=8)in vec4 S1;layout(location=9)in vec4 C1;
out vec3 vL,vW,vS;out vec2 vZ;flat out vec4 vC;flat out float vR;
void main(){vec3 kk=k;vec2 g=sign(k.xz);float r=S0.w;kk.xz+=(vec2(h1(r*91.7+g.x*3.1+g.y*7.7),h1(r*57.3+g.x*5.3+g.y*2.9))-.5)*.15;
 vec3 a,oa;float K=0.;vec3 c,o;vec4 S=S0;vec4 C=C0;
 if(m>0.){float d=fract(r*7.31)*.45+.55*smoothstep(-6.,6.,P0.w>1.5?0.:P0.x);K=clamp(m*1.75-d*.75,0.,1.);K=K*K*(3.-2.*K);}
 if(K<1.)place(P0,Q0,S0,kk,a,oa);
 if(K>0.){vec3 b,ob;place(P1,Q1,S1,kk,b,ob);if(K>=1.){c=b;o=ob;}else{float w=sin(K*3.14159);c=mix(a,b,K);vec3 z=vec3(sin(r*40.+c.y),1.3+r*1.5,cos(r*31.+c.x))*w;c+=z*vec3(.9,1.,.7);c.xz+=vec2(sin(c.y*1.6+t*.6+r*3.),cos(c.y*1.3+t*.5+r*2.))*w*.45;o=mix(oa,ob,K);vec4 q=normalize(vec4(normalize(vec3(sin(r*70.),cos(r*50.),sin(r*30.)))*sin(w*(1.6+r*2.4)),cos(w*(1.6+r*2.4))));o=qr(q,o);}
  S=mix(S0,S1,K);C=mix(C0,C1,smoothstep(.35,.65,K));}
 else{c=a;o=oa;}
 vec3 w=c+o;vW=w;vL=k;vC=C;vR=r;vZ=S.xz;vec4 s=lp*vec4(w,1.);vS=s.xyz*.5+.5;
#ifdef SHADOW
 gl_Position=s;
#else
 gl_Position=vp*vec4(w,1.);
#endif
}`;
const STONE_F = COMMON + LIGHT + `
in vec3 vL,vW,vS;in vec2 vZ;flat in vec4 vC;flat in float vR;out vec4 O;
void main(){vec3 V=normalize(eye-vW),N=normalize(cross(dFdx(vW),dFdy(vW)));N*=sign(dot(N,V));vec3 al=vC.rgb*vC.rgb;float sh=vC.a,gold=step(.95,sh);
 float up=step(.4995,vL.y);vec2 e=(.5-abs(vL.xz))*vZ;float foot=length(fwidth(vL.xz*vZ)),near=1.-smoothstep(.006,.03,foot);
 /* cut faces: rounded, chipped rim, veins that run one way, and a slightly different tilt for every stone */
 vec3 X=normalize(cross(vec3(.3,.2,.93),N)),Y=cross(N,X);float a=h1(vR*31.)-.5,b=h1(vR*77.)-.5;vec2 lo=vL.xz*vZ;vec4 n1=tx(lo*46.+vR*6100.);float rough=n1.r;
 float ed=min(e.x,e.y)+(rough-.5)*mix(.020,.007,sh),rim=(1.-smoothstep(0.,.013,ed))*up*near;vec2 ot=e.x<e.y?vec2(sign(vL.x),0.):vec2(0.,sign(vL.z));
 vec3 W=vec3(0.);W+=X*a+Y*b;N=normalize(N+W*(.12+.20*sh)+(X*ot.x+Y*ot.y)*rim*.55+(X*(rough-.5)+Y*(n1.g-.5))*near*up*mix(.34,.10,sh));
 float ca=cos(vR*44.),sa=sin(vR*44.);vec2 v2=vec2(lo.x*ca-lo.y*sa,lo.x*sa+lo.y*ca);float vein=tx(v2*vec2(11.,62.)+vR*9700.).b,spot=
#ifdef LITE
n1.a;
#else
tx(lo*170.+vR*3100.).a;
#endif

 al*=mix(1.,(.66+.52*vein)*(.90+.20*spot),near*(1.-.62*sh));al*=1.+rim*mix(.35,.05,sh);
 float dirt=(1.-up)*smoothstep(.15,-.5,vL.y);al=mix(al,vec3(.30,.28,.24),dirt*.55);
 float ao=mix(smoothstep(-.75,.45,vL.y),1.,up);
 float nl=max(dot(N,sd),0.),s=nl>0.?lit(vS):0.;vec3 amb=mix(gnd,sky,N.y*.5+.5);
 vec3 c=al*(amb*ao+sc*nl*s)*(1.-gold*.6);
 vec3 R=reflect(-V,N),H=normalize(V+sd);float fr=pow(1.-max(dot(N,V),0.),5.);
 float pw=mix(9.,240.,sh*sh);vec3 sp=sc*pow(max(dot(N,H),0.),pw)*s*(pw+8.)*.020*mix(.05,.8,sh);
 /* what a glassy stone mirrors: a dark floor, a bright room, and one tall window */
 float win=smoothstep(.10,.16,R.y)*(1.-smoothstep(.62,.72,R.y))*smoothstep(.10,.16,abs(fract(R.x*1.35+R.z*.4+.2)-.5))*1.5;vec3 env=mix(gnd*.55,sky*1.1,smoothstep(-.2,.5,R.y))+win*sky*1.2;
 vec3 f0=mix(vec3(.04),al*1.9+.02,gold);c+=(sp*mix(vec3(1.),al*3.,gold)+env*(f0+(1.-f0)*fr*.8)*mix(.10,1.,sh)*ao)*(1.-rim*.35);
 O=vec4(film(c),1.);}`;
const BED_V = COMMON + `
layout(location=0)in vec3 k;layout(location=1)in vec3 nn;uniform float body;uniform float fade;out vec3 vN,vW,vS;
void main(){vec3 w=k,n=nn;if(body<.5){w.y=sw3(k.xz).x-.012;}
 else if(body<2.5){float id=body-1.;vec3 C,f,u,s;float R;vec2 q=leap(id);float mid=mix(-1.95,1.95,q.x);float b=k.x,tail=clamp((.2-b)/1.6,0.,1.5);w=k*vec3(1.,fade,fade);w.y+=sin(t*5.2-b*1.4)*.075*tail*tail;ring(id,mid+b/2.35*(id<.5?1.:1.45),C,f,u,s,R);w=C+u*(R+w.y)+s*w.z;n=f*nn.x+u*nn.y+s*nn.z;}
 else{w=k-nn*(1.-fade)*.6;}
 vN=n;vW=w;vec4 s=lp*vec4(w,1.);vS=s.xyz*.5+.5;
#ifdef SHADOW
 gl_Position=s;
#else
 gl_Position=vp*vec4(w,1.);
#endif
}`;
const BED_F = COMMON + LIGHT + `
in vec3 vN,vW,vS;uniform float body;uniform vec3 mortar,clay;out vec4 O;
void main(){vec3 N=normalize(vN);vec2 uv=gl_FragCoord.xy*px;
 if(body>.5){float nl=max(dot(N,sd),0.);float ft=tx(vW.xy*34.+vW.z*21.).r*tx(vW.zy*19.+7.).g*2.6;O=vec4(film(clay*clay*(body>2.5?.35+ft:1.)*(mix(gnd,sky,N.y*.5+.5)*.55+sc*nl*lit(vS)*.8)),1.);return;}
 vec2 p=vW.xz;vec2 q=(p-bed.xy)/bed.zw;float e0=mix(length(q),max(abs(q.x),abs(q.y)),square),M=0.,edge=0.,e=2.,g=tx(p*17.).b;
 if(e0<1.25&&cut>0.){vec4 a=tx(p*4.+90.),b=tx(p*1.1+30.);g=g*.2+tx(p*1.7).r*.5+a.g*.3;e=e0+((b.r-.5)*.16+(a.r-.5)*.05)*(1.-square*.8);M=(1.-smoothstep(1.02,1.05,e))*cut;edge=smoothstep(.99,1.03,e)*(1.-smoothstep(1.03,1.10,e))*cut;vec4 u=tx(p*6.),v=tx(p*6.+vec2(.6,0.)),w=tx(p*6.+vec2(0.,.6));N=normalize(vec3((v.r-u.r)*M*.35+q.x*edge*.8,1.,(w.r-u.r)*M*.35+q.y*edge*.8));}
 vec3 pp=paper(uv);float s=lit(vS);float nl=max(dot(N,sd),0.)/max(sd.y,.05);
 vec3 lightK=mix(vec3(1.),sc/max(max(sc.r,sc.g),sc.b),.25);float amb=.60;vec3 paperC=pp*(amb+(1.-amb)*s)*mix(vec3(1.),vec3(.86,.9,1.),1.-s);
 vec3 mo=mortar*mortar*(sky*.62+sc*nl*sd.y*s)*(.80+.40*g)*mix(1.,.34,smoothstep(1.0,.86,e));vec3 c=mix(paperC*(.985+.03*g),mo,M);
 float d=length(p-bed.xy);c=mix(c,pp,smoothstep(7.5,15.,d)*(1.-M));O=vec4(M>.5?film(c):pow(c,vec3(.4545))+(h2(gl_FragCoord.xy+t)-.5)*.010,1.);}`;
const BACK_V = `#version 300 es
precision highp float;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.99999,1.);}`, BACK_F = COMMON + LIGHT + 'out vec4 O;void main(){O=vec4(pow(paper(gl_FragCoord.xy*px),vec3(.4545))+(h2(gl_FragCoord.xy+t)-.5)*.010,1.);}', NONE_F = '#version 300 es\nprecision lowp float;void main(){}';
const EDGE_F = `#version 300 es
precision highp float;uniform sampler2D pic;uniform vec2 px;out vec4 O;
float Y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec2 u=gl_FragCoord.xy*px;vec3 c=texture(pic,u).rgb;float m=Y(c),a=Y(texture(pic,u+px*vec2(-.5,-.5)).rgb),b=Y(texture(pic,u+px*vec2(.5,-.5)).rgb),d=Y(texture(pic,u+px*vec2(-.5,.5)).rgb),e=Y(texture(pic,u+px*vec2(.5,.5)).rgb);
 float lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));if(hi-lo<max(.035,hi*.09)){O=vec4(c,1.);return;}
 vec2 g=vec2(-((a+b)-(d+e)),(a+d)-(b+e));float k=1./(min(abs(g.x),abs(g.y))+max((a+b+d+e)*.02,.004));g=clamp(g*k,-6.,6.)*px;
 vec3 p=.5*(texture(pic,u+g*(-.1667)).rgb+texture(pic,u+g*.1667).rgb),q=p*.5+.25*(texture(pic,u-g*.5).rgb+texture(pic,u+g*.5).rgb);float w=Y(q);O=vec4(w<lo||w>hi?p:q,1.);}`;
const par = gl.getExtension('KHR_parallel_shader_compile'), make = (v, f, def = few ? 'LITE' : '') => { const p = gl.createProgram(); for (const [ty, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(ty); gl.shaderSource(s, def ? src.replace('#version 300 es', '#version 300 es\n#define ' + def) : src); gl.compileShader(s); gl.attachShader(p, s); p['s' + ty] = s; } gl.linkProgram(p); return { p, u: null }; };
const progs = { stone: make(STONE_V, STONE_F), stoneS: make(STONE_V, NONE_F, 'SHADOW'), bed: make(BED_V, BED_F), bedS: make(BED_V, NONE_F, 'SHADOW'), back: make(BACK_V, BACK_F), ...(weak ? { edge: make(BACK_V, EDGE_F) } : {}) };
const linked = o => { if (o.u) return true; if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) { console.error('scene', gl.getProgramInfoLog(o.p), gl.getShaderInfoLog(o.p['s' + gl.VERTEX_SHADER]), gl.getShaderInfoLog(o.p['s' + gl.FRAGMENT_SHADER])); throw 0; } o.u = {}; for (let i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(o.p, i); o.u[a.name] = [gl.getUniformLocation(o.p, a.name), a.type]; } return true; };

/* ---------- buffers ---------- */
const buf = (d, tgt = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(tgt, b); gl.bufferData(tgt, d, gl.STATIC_DRAW); return b; }, attr = (l, b, n, ty = gl.FLOAT, nor = false, div = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, ty, nor, 0, 0); gl.vertexAttribDivisor(l, div); };
/* a stone is eight corners; which way a face looks is worked out per pixel. The bottom comes last, and is only drawn while stones fly */
const cube = (() => { const v = []; for (const y of [.5, -.5]) for (const [x, z] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) v.push(x, y, z); return { v: buf(new Float32Array(v)), i: buf(new Uint16Array([0, 3, 2, 0, 2, 1, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]), gl.ELEMENT_ARRAY_BUFFER) }; })();
const noisy = (() => { const n = 256, d = new Uint8Array(n * n * 4); for (let i = 0; i < d.length; i++) d[i] = rnd() * 256; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; })();
const load = h => { for (let i = h.n * 4; i < N * 4; i += 4) { h.p[i] = spread(4); h.p[i + 1] = -2; h.p[i + 2] = spread(3); h.q[i + 3] = 1; } return { p: buf(h.p), q: buf(h.q), s: buf(h.s), c: buf(h.c), n: h.n, cast: h.cast }; };
/* put both heaps in the same left-to-right order, so stones travel a sensible way */
const order = h => { const B = 512, at = new Int32Array(h.n), num = new Int32Array(B * 2 + 1), o = Heap(); let cast = 0; for (let i = 0; i < h.n; i++) { const q = i * 4, k = h.p[q + 3], flat = k === 1 || h.lies && h.p[q + 1] < .035; if (!flat) cast++; const x = (k > 1.5 && k < 4.5 ? h.p[q] * .8 : h.p[q]) + spread(1.1); at[i] = (flat ? B : 0) + clamp((x + 8) * 32 | 0, 0, B - 1); num[at[i] + 1]++; } for (let b = 0; b < B * 2; b++) num[b + 1] += num[b];
  for (let i = 0; i < h.n; i++) { const t = num[at[i]]++ * 4, q = i * 4; for (let k = 0; k < 4; k++) { o.p[t + k] = h.p[q + k]; o.q[t + k] = h.q[q + k]; o.s[t + k] = h.s[q + k]; o.c[t + k] = h.c[q + k]; } } o.n = h.n; o.cast = cast; return o; };
const pairs = {}, heaps = {}; const pair = (a, b) => pairs[a + b] ||= (() => { const v = gl.createVertexArray(); gl.bindVertexArray(v); attr(0, cube.v, 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube.i); [heaps[a], heaps[b]].forEach((h, i) => { attr(2 + i * 4, h.p, 4, gl.FLOAT, false, 1); attr(3 + i * 4, h.q, 4, gl.FLOAT, false, 1); attr(4 + i * 4, h.s, 4, gl.FLOAT, false, 1); attr(5 + i * 4, h.c, 4, gl.UNSIGNED_BYTE, true, 1); }); gl.bindVertexArray(null); return v; })();
const solid = (v, n, ix) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); attr(0, buf(new Float32Array(v)), 3); attr(1, buf(new Float32Array(n)), 3); const i = buf(new Uint32Array(ix), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { a, c: ix.length }; };
/* the clay under the stones, so no gap shows daylight */
const core = (from, to, rows, cols, at, size, k = .93) => { const v = [], n = [], ix = []; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const u = mix(from, to, r / rows), a = c / cols * TAU, s = size(u, a).map(x => x * k), P = at(u, s), A = at(u, size(u, a - .05).map(x => x * k)), B = at(u, size(u, a + .05).map(x => x * k)), F = at(u + .004, size(u + .004, a).map(x => x * k)); v.push(...P); n.push(...unit(cross(sub(F, P), sub(B, A)))); if (r < rows && c < cols) { const i = r * (cols + 1) + c, j = i + cols + 1; ix.push(i, j, i + 1, i + 1, j, j + 1); } } return { v, n, ix }; };
const join = L => { const v = [], n = [], ix = []; for (const o of L) { const b = v.length / 3; v.push(...o.v); n.push(...o.n); ix.push(...o.ix.map(i => i + b)); } return solid(v, n, ix); };
const cores = {}; const whale = k => core(.004, .985, 44, 14, (u, c) => [(.45 - u) * BIG * k, (c[0] + along(PROFILE.c, u)) * k, c[1] * k], (u, a) => { const y = cos(a), z = sin(a); return [y * along(PROFILE.h, u) * (y < 0 ? .92 : 1), z * along(PROFILE.w, u)]; }, .9);
const floorMesh = (() => { const v = [], n = [], ix = [], nx = 90, nz = 60, X = 22, Z = 16, warp = u => sign(u) * (abs(u) * .32 + abs(u) ** 3 * .68); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { v.push(warp(i / nx * 2 - 1) * X, 0, warp(j / nz * 2 - 1) * Z); n.push(0, 1, 0); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } } return solid(v, n, ix); })();

/* ---------- shadows ---------- */
let SM = 0, smT, smF; const shadowSize = s => { if (s === SM) return; SM = s; if (smT) gl.deleteTexture(smT); smT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, smT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, s, s); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b); smF ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, smT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };

/* a small chip cannot afford four samples a pixel. It draws once, then softens only the edges, and only while no stones are flying: in the air nobody sees them */
let pF = null, pT = null, pD = null, pW = 0, pH = 0; const plainTo = (w, h) => { if (!weak) return null; if (pF && pW === w && pH === h) return pF; if (pT) { gl.deleteTexture(pT); gl.deleteRenderbuffer(pD); } pF ||= gl.createFramebuffer(); pT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [x, y] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, x, y); pD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, pD); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, pF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pT, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pD); gl.bindFramebuffer(gl.FRAMEBUFFER, null); pW = w; pH = h; return pF; };

/* ---------- light and camera for each stop ---------- */
const lin = h => hex(h).map(x => (x / 255) ** 2.2);
const dayS = { sun: [.52, .62, .34], sc: [3.1, 2.82, 2.35], sky: [.46, .58, .70], gnd: [.20, .23, .24], mortar: hex('#cbc5b6').map(x => x / 255), clay: hex('#8d897c').map(x => x / 255), hill: 0, square: 0, cut: 1 };
const STOPS = [
  { ...dayS, pic: 'sea', eye: [-.6, 1.75, 9.4], at: [0, 1.24, 0], fov: 32, sx: .165, a: lin('#cfe9ef'), b: lin('#a4cfdb'), bed: [SEA[3], SEA[2], SEA[0], SEA[1]], swell: .30, tall: { eye: [-.8, 2.7, 12.6], at: [.05, .9, 0], sy: .215 } },
  { ...dayS, pic: 'sea', eye: [2.7, 1.35, 4.7], at: [.30, .98, -.2], fov: 32, sx: -.19, a: lin('#cfe9ef'), b: lin('#93c4d3'), bed: [SEA[3], SEA[2], SEA[0], SEA[1]], swell: .34, tall: { eye: [2.4, 2.0, 7.2], at: [.1, .6, -.2], sy: .20 } },
  { ...dayS, pic: 'olive', eye: [-1.6, 2.45, 9.6], at: [0, 1.80, 0], fov: 32, sx: .19, sun: [-.50, .74, .44], sc: [3.3, 3.05, 2.5], sky: [.50, .56, .56], gnd: [.26, .25, .17], a: lin('#eef0c9'), b: lin('#c9d29a'), mortar: hex('#c9bfa3').map(x => x / 255), clay: hex('#3b4424').map(x => x / 255), bed: OLIVE, swell: 0, hill: .30, tall: { eye: [-1.8, 3.2, 14.4], at: [0, 1.55, 0], sy: .205 } },
  { ...dayS, pic: 'dusk', eye: [-1.1, 1.5, 9.9], at: [.1, 1.34, 0], fov: 32, sx: .175, sun: [.62, .40, .52], sc: [3.6, 2.05, 1.25], sky: [.52, .40, .52], gnd: [.30, .17, .18], a: lin('#ffc79a'), b: lin('#e88a78'), mortar: hex('#c7a698').map(x => x / 255), clay: hex('#7d6a60').map(x => x / 255), bed: DUSK, swell: .20, tall: { eye: [-1.0, 2.5, 14.2], at: [.25, 1.1, 0], sy: .215 } },
  { ...dayS, pic: 'floor', eye: [-.9, 6.6, 6.0], at: [0, 0, .10], fov: 33, sx: -.185, sun: [-.55, .60, -.30], a: lin('#eceff0'), b: lin('#cdd6d8'), bed: [0, 0, 2.83, 1.99], swell: 0, square: 1, tall: { eye: [-.5, 15.4, 11.2], at: [0, 0, 0], sy: .265 } },
  { ...dayS, pic: 'name', eye: [-1.0, 1.55, 9.4], at: [0, .86, 0], fov: 32, sx: -.19, sun: [-.42, .62, .66], a: lin('#2c5aa0'), b: lin('#1a3468'), sky: [.42, .54, .74], gnd: [.16, .20, .30], bed: [0, .4, .5, .5], cut: 0, swell: 0, tall: { eye: [-.8, 2.3, 18.6], at: [0, .85, 0], sy: .255 } },
];

/* ---------- frame ---------- */
let W = 0, H = 0, share = 1, full = 1, cur = null, last = 0, time = 2.2, ready = 0, frames = 0; const RUNGS = [[1, 2048, 1], [.86, 2048, 1], [.74, 1536, 2], [.64, 1024, 2], [.55, 1024, 2]]; /* what to do when a chip cannot keep up: first a smaller picture, then the same picture every second refresh */ const LEVELS = [[0, 0], [1, 0], [2, 0], [2, 1], [4, 1]], base = weak ? 2 : phone ? 1 : 0; let level = base, half = 0, odd = 0, rung = asked !== null ? clamp(+asked | 0, 0, 4) : base;
const size = () => { full = min(devicePixelRatio || 1, phone ? 2 : 1.75); W = innerWidth; H = innerHeight; const k = full * RUNGS[rung][0]; const w = round(W * k), h = round(H * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } shadowSize(RUNGS[rung][1]); canvas.dataset.quality = rung; frames = 0; };
let lastW = 0; addEventListener('resize', () => { if (phone && innerWidth === lastW && abs(innerHeight - H) < 130) return; lastW = innerWidth; size(); });
let resting = false; /* leaves that only sway look the same at every second refresh */ let held = ''; const mouse = { x: 0, y: 0, a: 0, b: 0 }; if (!phone) addEventListener('pointermove', e => { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; }, { passive: true });
const blend = (a, b, k) => typeof a === 'number' ? mix(a, b, k) : a.map((x, i) => mix(x, b[i], k));
const U = {}; const use = o => { gl.useProgram(o.p); for (const k in o.u) { const [l, ty] = o.u[k], v = U[k]; if (v === undefined) continue; if (ty === gl.FLOAT) gl.uniform1f(l, v); else if (ty === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (ty === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (ty === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (ty === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v); } return o.u; };
const beds = (o, A, B, m) => { const u = o.u, one = (name, body, fade) => { const c = cores[name]; if (!c || fade < .02) return; gl.uniform1f(u.body[0], body); if (u.fade) gl.uniform1f(u.fade[0], fade); gl.bindVertexArray(c.a); gl.drawElements(gl.TRIANGLES, c.c, gl.UNSIGNED_INT, 0); }; for (const [p, f] of A === B ? [[A, 1]] : [[A, 1 - ss(.1, .4, m)], [B, ss(.72, .98, m)]]) { if (p === 'sea') { one('big', 1, f); one('small', 2, f); } else one(p.replace(/[xyz]$/, ''), 3, f); } };
/* a picture that the visitor changes lives in two slots; the stones fly from one to the other */
const slots = {}; const slot = p => slots[p] || p; let swap = null;
const change = (p, h, sec = 1.5) => { const old = slot(p), next = ['x', 'y', 'z'].map(k => p + k).find(k => k !== old && (!swap || k !== swap.from)); for (const k in pairs) if (k.includes(next)) { gl.deleteVertexArray(pairs[k]); delete pairs[k]; } if (heaps[next]) for (const k of 'pqsc') gl.deleteBuffer(heaps[next][k]); heaps[next] = load(order(h)); slots[p] = next; if (heaps[old]) swap = { from: swap && swap.m < .5 ? swap.from : old, to: next, m: 0, sec }; };
stay.setFloor = f => { stay.floor = f; if (heaps.floor) change('floor', pic.floor()); }; stay.setPlate = async p => { stay.plate = p; await document.fonts?.load('800 80px Commissioner', p.text || 'Petroua').catch(() => {}); if (stay.plate === p && heaps.name) change('name', pic.name(), 1.3); }; stay.arrive = p => { if (heaps.dusk && heaps[slot(p)] && !calm) swap = { from: 'dusk', to: slot(p), m: .12, sec: 2.4 }; };
const draw = now => { const dt = min(.05, last ? (now - last) / 1000 : .016); last = now; if (!calm) time += dt; if (stay.freeze !== undefined) time = stay.freeze;
  const goal = min(stay.story, !heaps.olive || !cores.olive ? 1.05 : !cores.dusk ? 2.05 : !cores.name || !heaps.name ? 3.05 : 9); stay.all = !later.length && !!heaps.name; if (cur === null) cur = goal; cur = stay.freeze !== undefined || calm ? goal : mix(cur, goal, 1 - exp(-dt * 6)); if (abs(cur - goal) < .0006) cur = goal;
  if (goal > 3.5 && cur < 3.5 || goal < 3.5 && cur > 3.5) cur = goal; const i = min(STOPS.length - 2, floor(cur)), f = cur - i, k = ss(0, 1, f), A = STOPS[i], B = STOPS[i + 1], tall = W / H < 1, g = {}; let from = slot(A.pic), to = slot(B.pic), m = from === to ? 0 : clamp((f - .12) / .76); if (swap) { swap.m = calm ? 1 : min(1, swap.m + dt / swap.sec); if (swap.m >= 1) swap = null; else { from = swap.from; to = swap.to; m = swap.m; } }
  for (const n of ['sun', 'sc', 'sky', 'gnd', 'a', 'b', 'mortar', 'clay', 'bed', 'swell', 'hill', 'square', 'cut', 'fov', 'sx']) g[n] = blend(A[n], B[n], k); const ta = tall ? { ...A, ...A.tall } : A, tb = tall ? { ...B, ...B.tall } : B; let eye = blend(ta.eye, tb.eye, k), at = blend(ta.at, tb.at, k); const sy = tall ? blend(ta.sy || 0, tb.sy || 0, k) : 0, sx = tall ? 0 : g.sx * clamp((W / H - .8) / .5, 0, 1);
  const narrow = tall ? 1 : max(1, 1.62 / (W / H)) * (cur > 3.5 ? max(1, 1.6 / (W / H)) ** .7 : 1); eye = add(at, mul(sub(eye, at), narrow)); mouse.a = mix(mouse.a, calm ? 0 : mouse.x, .04); mouse.b = mix(mouse.b, calm ? 0 : mouse.y, .04); { const d = sub(eye, at), r = mouse.a * .10, c = cos(r), s = sin(r); eye = add(at, [d[0] * c + d[2] * s, d[1] - mouse.b * .22, -d[0] * s + d[2] * c]); }
  const sd = unit(g.sun), reach = max(6.2, hypot(g.bed[2], g.bed[3]) * .98), L = mult(flatLens(reach, reach, 1, 30), lookAt(add(mul(sd, 14), [0, .6, 0]), [0, .6, 0]));
  Object.assign(U, { vp: mult(lens(g.fov, W / H, .2, 60, sx, sy), lookAt(eye, at)), lp: L, eye, sd, sc: g.sc, sky: g.sky, gnd: g.gnd, bgA: g.a, bgB: g.b, t: time, m, cut: g.cut, bed: g.bed, swell: g.swell, hill: g.hill, square: g.square, px: [1 / canvas.width, 1 / canvas.height], mortar: g.mortar, clay: g.clay, sm: 0, nz: 1, soft: 1.6 / 1024 });
  if (m >= 1) { from = to; m = U.m = 0; } { /* a finished floor or plate stands still, so there is nothing to redraw */ const key = from + eye.map(x => x.toFixed(4)); if (frames > 6 && !swap && m === 0 && /^(floor|name)/.test(from) && key === held && stay.freeze === undefined) return; held = key; } const vao = pair(from, m > 0 ? to : from), count = max(heaps[from].n, m > 0 ? heaps[to].n : 0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  const every = RUNGS[rung][2] * (few && m === 0 && cur === goal && /olive|dusk/.test(from) ? 2 : 1); if (frames < 3 || frames % every === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); use(progs.stoneS); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, m > 0 ? count : heaps[from].cast); use(progs.bedS); beds(progs.bedS, from, m > 0 ? to : from, m); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); U.keep = L; } else U.lp = U.keep;
  const fb = m === 0 ? plainTo(canvas.width, canvas.height) : null; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noisy); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, smT); gl.clear(gl.DEPTH_BUFFER_BIT);
  use(progs.bed); beds(progs.bed, from, m > 0 ? to : from, m);
  use(progs.stone); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, count);
  gl.useProgram(progs.bed.p); gl.uniform1f(progs.bed.u.body[0], 0); gl.bindVertexArray(floorMesh.a); gl.drawElements(gl.TRIANGLES, floorMesh.c, gl.UNSIGNED_INT, 0);
  gl.depthFunc(gl.LEQUAL); use(progs.back); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); if (fb) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, pT); U.pic = 0; use(progs.edge); gl.drawArrays(gl.TRIANGLES, 0, 3); } resting = weak && m === 0 && cur === goal && cur > .5; frames++; };

/* watch every refresh. One long gap means nothing: changing the picture's size makes one by itself. Only act when most refreshes are late, or when long gaps keep coming */
let seenAt = 0, slowN = 0, gaps = 0, seen = 0, calmFor = 0, tried = 0, wait0 = 0; const pace = now => { const d = now - seenAt; seenAt = now; if (asked !== null || later.length || now < wait0 || d > 1500) { seen = slowN = gaps = 0; return; } if (d > 24) slowN++; if (d > 90) gaps++; if (++seen < 180) return; const bad = slowN > 60 || gaps > 3, fine = slowN < 6; seen = slowN = gaps = 0; const to = l => { level = l; calmFor = 0; wait0 = now + 1600; const was = rung; [rung, half] = LEVELS[l]; if (rung !== was) size(); canvas.dataset.half = half; }; if (bad) { calmFor = 0; if (level < LEVELS.length - 1) to(level + 1); } else if (!fine) calmFor = 0; else if (++calmFor > 5 && level === 3 && base < 3 && tried < 2) { tried++; to(2); } };

/* ---------- start ---------- */
/* draw a pair of pictures once, onto a single pixel, so the graphics driver does its first-time work now and not in the middle of a scroll */
const prime = (a, b, l) => () => { const A = slot(a), B = slot(b); if (!heaps[A] || !heaps[B]) return; gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); for (const m of [0, .5]) { U.m = m; gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.viewport(0, 0, SM, SM); use(progs.stoneS); gl.bindVertexArray(pair(A, m ? B : A)); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, N); use(progs.bedS); beds(progs.bedS, A, m ? B : A, m); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.bindTexture(gl.TEXTURE_2D, smT); use(progs.stone); gl.bindVertexArray(pair(A, m ? B : A)); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, N); use(progs.bed); beds(progs.bed, A, m ? B : A, m); } gl.disable(gl.SCISSOR_TEST); if (l) stay.warm = 1; };
const steps = [() => heaps.sea = load(order(pic.sea())), () => { cores.big = join([whale(1)]); cores.small = join([whale(.66)]); }, () => size()];
const later = [() => heaps.olive = load(order(pic.olive())), () => { cores.olive = join([core(0, 1, 22, 18, trunk.at, trunk.size, .9), ...limbs().map(l => core(.02, .96, 8, 8, l.at, l.size, .86)), ...blobs.map(b => core(.02, .98, 10, 14, (u, c) => [b[0] + c[0], b[1] - cos(u * PI) * b[3] * .66 * .84, b[2] + c[1]], (u, a) => [cos(a), sin(a)].map(x => x * sin(u * PI) * b[3] * .84)))]); },
  () => heaps.dusk = load(order(pic.dusk())), () => { const [X, Y, Z] = SUNC; cores.dusk = join([...rocks.map(b => core(0, .985, 18, 22, b.at, b.size, .94)), core(.02, 1, 6, 40, (u, c) => [X + c[0], Y - c[1], Z - .06 + .26 * sqrt(max(0, 1 - u * u))], (u, a) => [cos(a), sin(a)].map(x => x * u * R0), 1)]); },
  () => heaps.floor = load(order(pic.floor())), () => (document.fonts ? document.fonts.load('800 80px Commissioner', 'Petroua') : Promise.resolve()).finally(() => { heaps.name = load(order(pic.name())); }), () => { const { w, h, y } = PLATE, a = w / 2 + .05, b = h / 2 + .05, v = [], n = [], ix = []; const face = (N3, P) => { const i = v.length / 3; P.forEach(p => { v.push(...p); n.push(...N3); }); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }; const q = (x, yy, z) => [x * a, y + yy * b, z ? .055 : -.10]; face([0, 0, 1], [q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)]); face([0, 1, 0], [q(-1, 1, 1), q(1, 1, 1), q(1, 1, 0), q(-1, 1, 0)]); face([1, 0, 0], [q(1, -1, 1), q(1, -1, 0), q(1, 1, 0), q(1, 1, 1)]); face([-1, 0, 0], [q(-1, -1, 0), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, 0)]); face([0, 0, -1], [q(1, -1, 0), q(-1, -1, 0), q(-1, 1, 0), q(1, 1, 0)]); cores.name = solid(v, n, ix); }, prime('sea', 'olive'), prime('olive', 'dusk'), prime('dusk', 'floor'), prime('dusk', 'name', 1)];
const wait = o => !par || o.u || gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR);
let calmDown = 12; const frame = now => { requestAnimationFrame(frame); if (document.hidden || stay.pause) return; if (stay.hidden && ready) { if (later.length) later.shift()(); return; } if (steps.length) { const a = performance.now(); steps.shift()(); return stay.log?.push('step ' + (performance.now() - a | 0)); } if (ready && later.length && !calmDown--) { later.shift()(); calmDown = 5; } if (!ready) { if (!Object.values(progs).every(wait)) return; stay.log?.push('compiled at ' + (now | 0)); const a0 = performance.now(); Object.values(progs).forEach(linked); stay.log?.push('link ' + (performance.now() - a0 | 0) + ' parallel ' + !!par); ready = 1; last = 0; draw(now); canvas.classList.add('on'); return; } pace(now); if ((half || resting) && (odd ^= 1)) return; draw(now); };
stay.quality = n => { rung = n; size(); }; stay.stones = () => heaps[STOPS[0].pic]?.n; requestAnimationFrame(frame);
})();
