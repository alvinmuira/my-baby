import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;
const LIGHT = norm([-0.35, 0.55, 0.78]);

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function buildLilyGeometry() {
  let seedState = 20261110;
  const rand = () => {
    seedState = (seedState * 1664525 + 1013904223) >>> 0;
    return seedState / 4294967296;
  };
  const rnd = (a, b) => a + rand() * (b - a);
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix3 = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  const palette = {
    crimson: [0.82, 0.07, 0.27],
    pink: [0.95, 0.33, 0.52],
    pale: [1.0, 0.86, 0.91],
    deep: [0.46, 0.01, 0.14],
    nectar: [0.9, 0.82, 0.22],
    backPink: [0.8, 0.42, 0.55],
    backGreen: [0.66, 0.7, 0.34],
    wiltY: [0.88, 0.76, 0.26],
    wiltP: [0.74, 0.4, 0.5],
    leafD: [0.1, 0.26, 0.08],
    leafL: [0.32, 0.52, 0.18],
  };

  const pts = [];
  const hair = [];
  const conn = [];
  const surfSamples = [];

  const put = (arr, p, c, v, s, flag) => {
    arr.push(p[0], p[1], p[2], c[0], c[1], c[2], v[0], v[1], v[2], s, flag);
  };

  const frame = (center, axis) => {
    const Z = norm(axis);
    let X = cross([0, 1, 0], Z);
    if (Math.hypot(...X) < 1e-3) X = [1, 0, 0];
    X = norm(X);
    const Y = cross(Z, X);
    return {
      pt: (p) => [
        center[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
        center[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
        center[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
      ],
      dir: (p) => [
        X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
        X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
        X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
      ],
    };
  };

  const petalSurface = (o) => {
    const N = 140;
    const R = new Float32Array(N + 1);
    const Zt = new Float32Array(N + 1);
    const PH = new Float32Array(N + 1);
    let r = 0.03 * o.L;
    let z = 0;

    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ph = o.phi0 + o.a1 * u + o.a2 * u * u * u;
      R[i] = r;
      Zt[i] = z;
      PH[i] = ph;
      r += (Math.sin(ph) * o.L) / N;
      z += (Math.cos(ph) * o.L) / N;
    }

    const ca = Math.cos(o.az);
    const sa = Math.sin(o.az);
    const width = (u) =>
      o.W * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.78)), 0.72);

    function pos(u, v) {
      const uc = clamp(u, 0, 1);
      const f = uc * N;
      const i = Math.min(N - 1, f | 0);
      const t = f - i;
      const rr = R[i] + (R[i + 1] - R[i]) * t;
      const zz = Zt[i] + (Zt[i + 1] - Zt[i]) * t;
      const ph = PH[i] + (PH[i + 1] - PH[i]) * t;
      const w = width(uc);
      const nr = -Math.cos(ph);
      const nz = Math.sin(ph);
      const tw = o.tw * uc;
      const ct = Math.cos(tw);
      const st = Math.sin(tw);
      const off =
        w *
        (-o.k * v * v +
          o.ruf *
            Math.sin(uc * o.fr + o.ph + v * 1.3) *
            v *
            v *
            smooth(0.15, 0.6, uc) +
          o.ruf *
            0.5 *
            Math.sin(uc * o.fr * 2.3 + o.ph * 2 - v * 2.0) *
            Math.abs(v) *
            v *
            v *
            uc -
          0.1 * Math.exp(-(v * v) / 0.02));
      const sv = v * w;
      const sideAmt = sv * ct - off * st;
      const nAmt = sv * st + off * ct;
      const rad = rr + nr * nAmt;
      const zloc = zz + nz * nAmt;
      const tang = sideAmt + o.bend * uc * uc * o.L;
      return [ca * rad - sa * tang, sa * rad + ca * tang, zloc];
    }

    function inner(u) {
      const i = Math.round(clamp(u, 0, 1) * N);
      const ph = PH[i];
      return [-Math.cos(ph) * ca, -Math.cos(ph) * sa, Math.sin(ph)];
    }

    return { pos, width, inner };
  };

  const addPetal = (fr, o, mode, nPts, nHair) => {
    const S = petalSurface(o);
    const spots = [];
    if (mode !== "leaf") {
      for (let i = 0; i < (mode === "lily" ? 110 : 40); i++) {
        spots.push([
          0.07 + 0.62 * Math.pow(rand(), 1.25),
          rnd(-0.8, 0.8),
          rnd(0.004, 0.011) * o.L,
        ]);
      }
    }

    for (let i = 0; i < nPts; i++) {
      const u = Math.pow(rand(), 0.85);
      const v = rnd(-1, 1);
      const av = Math.abs(v);
      const P = S.pos(u, v);
      const e = 0.004;
      const Pu = S.pos(u + e, v);
      const Pv = S.pos(u, v + e);

      let nl = norm(
        cross(
          [Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]],
          [Pv[0] - P[0], Pv[1] - P[1], Pv[2] - P[2]]
        )
      );
      const ni = S.inner(u);
      if (nl[0] * ni[0] + nl[1] * ni[1] + nl[2] * ni[2] < 0) {
        nl = [-nl[0], -nl[1], -nl[2]];
      }

      let n = fr.dir(nl);
      const W = fr.pt(P);
      const front = n[2] > 0;
      if (!front) n = [-n[0], -n[1], -n[2]];

      let c;
      if (mode === "leaf") {
        c = mix3(palette.leafD, palette.leafL, 0.25 + 0.5 * rand() * u);
        if (av < 0.06) c = mix3(c, palette.leafL, 0.6);
      } else if (mode === "wilt") {
        c = mix3(
          palette.wiltY,
          palette.wiltP,
          smooth(0.25, 0.9, av) * 0.8 + 0.15 * Math.sin(u * 9 + v * 3)
        );
        c = mix3(c, palette.pale, smooth(0.86, 1, av) * 0.8);
      } else if (front) {
        c = mix3(palette.crimson, palette.pink, smooth(0.3, 0.85, av));
        if (av < 0.12 && u > 0.25) c = mix3(c, palette.deep, 0.35 * (1 - av / 0.12));
        c = mix3(
          c,
          palette.pale,
          Math.max(smooth(0.8, 1.0, av), smooth(0.86, 1, u) * 0.6)
        );
        const nect =
          (1 - smooth(0.12, 0.5, u)) *
          (1 - smooth(0.08, 0.3 + 0.2 * (1 - u), av));
        c = mix3(c, palette.nectar, nect);
      } else {
        c = mix3(
          palette.backPink,
          palette.backGreen,
          (1 - smooth(0.0, 0.35, av)) * 0.75
        );
        c = mix3(c, palette.pale, smooth(0.8, 1, av) * 0.7);
      }

      if (mode !== "leaf" && (front || mode === "wilt")) {
        const w = S.width(u);
        for (let s = 0; s < spots.length; s++) {
          const sp = spots[s];
          const du = (u - sp[0]) * o.L;
          const dv = (v - sp[1]) * w;
          if (du * du * 0.5 + dv * dv < sp[2] * sp[2]) {
            c = mix3(c, palette.deep, mode === "lily" ? 0.9 : 0.5);
            break;
          }
        }
      }

      const diff = Math.max(
        0,
        n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]
      );
      let sh =
        (0.36 + 0.8 * diff) *
        (0.55 + 0.45 * smooth(0, 0.3, u)) *
        (0.84 + 0.3 * rand());
      if (rand() < 0.04) sh *= 1.5;

      c = [
        Math.min(1, c[0] * sh),
        Math.min(1, c[1] * sh),
        Math.min(1, c[2] * sh),
      ];
      put(pts, W, c, [0, 0, 0], rand(), 0);
      if (i % 14 === 0) surfSamples.push(W);
    }

    for (let i = 0; i < nHair; i++) {
      const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
      const v = rand() < 0.5 ? -1 : 1;
      const P = S.pos(u, v);
      const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.3);
      let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
      d = norm([
        d[0] + rnd(-0.45, 0.45),
        d[1] + rnd(-0.45, 0.45),
        d[2] + rnd(-0.45, 0.45),
      ]);
      const len =
        o.L *
        rnd(0.025, 0.075) *
        (rand() < 0.08 ? 2.2 : 1) *
        (mode === "leaf" ? 0.6 : 1);
      const W = fr.pt(P);
      const V = fr.dir(d).map((x) => x * len);
      const base =
        mode === "leaf"
          ? [0.45, 0.6, 0.3]
          : mode === "wilt"
          ? [0.95, 0.88, 0.6]
          : [0.97, 0.8, 0.86];
      const tip = mode === "leaf" ? [0.7, 0.8, 0.55] : [1, 0.95, 0.96];
      const s = rand();
      put(hair, W, base, V, s, 0);
      put(hair, W, tip, V, s, 1);
    }
  };

  const petalOpts = (L, az, inner, droop) => ({
    L: L * rnd(0.9, 1.06),
    W: L * (inner ? rnd(0.2, 0.235) : rnd(0.15, 0.18)),
    az,
    phi0: droop ? rnd(0.05, 0.25) : rnd(0.7, 0.9),
    a1: droop ? rnd(0.3, 0.7) : rnd(0.9, 1.25),
    a2: droop ? rnd(0.2, 1.2) : rnd(1.2, 2.3),
    tw: rnd(-1.0, 1.0),
    bend: rnd(-0.18, 0.18),
    k: rnd(0.22, 0.4),
    ruf: rnd(0.16, 0.3),
    fr: rnd(16, 26),
    ph: rnd(0, TAU),
  });

  const addStamens = (fr, L) => {
    const base = rnd(0, TAU);
    for (let i = 0; i < 7; i++) {
      const pist = i === 6;
      const a = pist ? rnd(0, TAU) : base + (i * TAU) / 6 + rnd(-0.25, 0.25);
      const len = L * (pist ? 0.78 : rnd(0.55, 0.68));
      const spread = pist ? 0.12 : rnd(0.28, 0.42);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const at = (t) => {
        const rad = spread * len * t * t;
        const z = len * t * (1 - 0.15 * t);
        return [ca * rad, sa * rad, z];
      };

      for (let k = 0; k < 520; k++) {
        const t = rand();
        const p = at(t);
        const j = 0.007 * L;
        const c = pist
          ? [0.72, 0.8, 0.42]
          : mix3([0.8, 0.86, 0.36], [0.97, 0.8, 0.2], t);
        const sh = rnd(0.7, 1.15);
        put(
          pts,
          fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]),
          c.map((x) => Math.min(1, x * sh)),
          [0, 0, 0],
          rand(),
          0
        );
      }

      const tip = at(1);
      const t0 = at(0.96);
      const ax = norm([tip[0] - t0[0], tip[1] - t0[1], tip[2] - t0[2]]);
      const side = norm(cross(ax, [ca, sa, 0.3]));

      for (let k = 0; k < (pist ? 160 : 420); k++) {
        const s = rnd(-1, 1);
        const th = rnd(0, TAU);
        const rr = (pist ? 0.022 : 0.02) * L * Math.sqrt(1 - s * s);
        const along = pist ? ax : side;
        const o2 = cross(along, pist ? side : ax);
        const hl = (pist ? 0.02 : 0.075) * L;
        const p = [0, 1, 2].map(
          (q) =>
            tip[q] +
            along[q] * s * hl +
            (o2[q] * Math.cos(th) +
              (pist ? side[q] : ax[q]) * Math.sin(th)) *
              rr
        );
        const c = pist
          ? [0.45, 0.5, 0.22]
          : mix3([0.55, 0.2, 0.05], [0.9, 0.5, 0.15], rand());
        put(pts, fr.pt(p), c, [0, 0, 0], rand(), 0);
      }
    }
  };

  const addLily = (center, axis, L, opts = {}) => {
    const fr = frame(center, axis);
    const base = rnd(0, TAU);
    const droop = Boolean(opts.wilt);
    const n = opts.n || 15000;
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 3; i++) {
        const az = base + (i * TAU) / 3 + (k ? TAU / 6 : 0) + rnd(-0.12, 0.12);
        addPetal(
          fr,
          petalOpts(L, az, k === 1, droop),
          droop ? "wilt" : "lily",
          k ? n : (n * 0.8) | 0,
          droop ? 400 : 700
        );
      }
    }
    if (!droop) addStamens(fr, L);
  };

  const addLeaf = (origin, axis, az, L) => {
    const fr = frame(origin, axis);
    addPetal(
      fr,
      {
        L,
        W: L * 0.13,
        az,
        phi0: rnd(0.9, 1.3),
        a1: rnd(0.2, 0.6),
        a2: rnd(0, 0.5),
        tw: rnd(-0.5, 0.5),
        bend: rnd(-0.1, 0.1),
        k: 0.5,
        ruf: 0.05,
        fr: 9,
        ph: rnd(0, TAU),
      },
      "leaf",
      6500,
      160
    );
  };

  const addBud = (center, axis, L) => {
    const fr = frame(center, axis);
    for (let i = 0; i < 9000; i++) {
      const s = rand();
      const th = rnd(0, TAU);
      const rib = Math.cos(3 * th);
      const rad =
        0.17 * L * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.8) * (1 + 0.1 * rib);
      const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
      let n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.25 - s * 0.5]));
      if (n[2] < 0) n = n.map((x) => -x);
      let c = mix3([0.28, 0.46, 0.14], [0.88, 0.84, 0.3], smooth(0.05, 0.55, s));
      if (rib < -0.75) c = mix3(c, [0.3, 0.4, 0.1], 0.6);
      const sh =
        (0.3 +
          0.8 *
            Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) *
        rnd(0.85, 1.15);
      put(pts, p, c.map((x) => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
      if (i % 14 === 0) surfSamples.push(p);
      if (i % 22 === 0) {
        const d = fr
          .dir(
            norm([
              Math.cos(th) + rnd(-0.4, 0.4),
              Math.sin(th) + rnd(-0.4, 0.4),
              rnd(-0.3, 0.5),
            ])
          )
          .map((x) => x * L * rnd(0.02, 0.05));
        const sv = rand();
        put(hair, p, [0.9, 0.88, 0.5], d, sv, 0);
        put(hair, p, [1, 1, 0.85], d, sv, 1);
      }
    }
  };

  const addStem = (a, ctrl, b, rad) => {
    for (let i = 0; i < 4200; i++) {
      const t = rand();
      const m = 1 - t;
      const th = rnd(0, TAU);
      const c = [0, 1, 2].map(
        (q) => m * m * a[q] + 2 * m * t * ctrl[q] + t * t * b[q]
      );
      const n = [Math.cos(th), 0, Math.sin(th)];
      const p = [c[0] + n[0] * rad, c[1], c[2] + n[2] * rad];
      const sh =
        (0.25 +
          0.75 *
            Math.max(0, n[0] * LIGHT[0] + Math.abs(n[2]) * LIGHT[2])) *
        rnd(0.8, 1.15);
      put(pts, p, [0.22 * sh, 0.42 * sh, 0.13 * sh], [0, 0, 0], rand(), 0);
      if (i % 40 === 0) surfSamples.push(p);
    }
  };

  const root = [0.12, -2.5, -0.35];
  const flowers = [
    { c: [-0.52, 0.8, 0.0], a: [-0.72, 0.28, 0.63], L: 1.15 },
    { c: [0.52, 0.18, 0.28], a: [0.3, 0.02, 0.95], L: 1.2 },
    { c: [-0.6, -0.85, 0.12], a: [-0.42, -0.5, 0.75], L: 1.18 },
  ];
  const wilt = { c: [0.78, -0.8, -0.1], a: [0.22, -0.95, 0.2], L: 0.95 };
  const bud = { c: [0.34, 1.2, -0.3], a: [0.25, 0.95, 0.15], L: 0.72 };

  for (const f of [...flowers, wilt, bud]) {
    const ax = norm(f.a);
    const back = [
      f.c[0] - ax[0] * 0.7,
      f.c[1] - ax[1] * 0.7 - 0.3,
      f.c[2] - ax[2] * 0.7,
    ];
    addStem(f.c, back, root, 0.032);
  }

  addLeaf([0.05, 0.75, -0.3], [0.2, 0.9, 0.3], 0.3, 0.9);
  addLeaf([0.1, -0.2, -0.3], [-0.1, 0.9, 0.3], 2.6, 0.85);
  addLeaf([0.2, -0.5, -0.35], [0.5, 0.7, 0.3], 0.0, 0.95);
  addLeaf([0.1, -1.4, -0.3], [-0.5, 0.6, 0.4], 3.3, 0.8);
  addLeaf([0.55, 0.9, -0.4], [0.6, 0.6, 0.2], 0.4, 0.7);
  addBud(bud.c, bud.a, bud.L);
  addLily(wilt.c, wilt.a, wilt.L, { wilt: true, n: 9000 });
  for (const f of flowers) addLily(f.c, f.a, f.L);

  const bins = new Map();
  const bh = 0.022;
  surfSamples.forEach((p, idx) => {
    const k = Math.floor(p[1] / bh);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(idx);
  });

  let made = 0;
  let guard = 0;
  while (made < 6000 && guard++ < 200000) {
    const a = surfSamples[(rand() * surfSamples.length) | 0];
    const row = bins.get(Math.floor(a[1] / bh) + ((rand() * 3) | 0) - 1);
    if (!row) continue;
    const b = surfSamples[row[(rand() * row.length) | 0]];
    const dx = Math.abs(a[0] - b[0]);
    if (dx < 0.25 || dx > 1.3) continue;
    const z = Math.min(a[2], b[2]) - rnd(0.2, 0.5);
    const g = rnd(0.3, 0.9);
    const col = [g, g * 0.95, g * 0.93];
    put(conn, [a[0], a[1], z], col, [0, 0, 0], rand(), 0);
    put(conn, [b[0], b[1], z], col, [0, 0, 0], rand(), 0);
    made++;
  }

  return { pts, hair, conn };
}

const VERTEX_SHADER = `
attribute vec3 aPos, aCol, aVec;
attribute vec2 aSF;
uniform mat3 uR;
uniform float uT, uF, uAsp, uScale, uPs, uAlpha, uBias, uHair;
varying vec4 vC;

vec3 flow(vec3 p, float t){
  return vec3(
    sin(p.y*1.9 + t*0.55) + 0.6*sin(p.z*3.1 + p.x*1.3 + t*0.37),
    sin(p.x*2.2 + t*0.47 + 1.7) + 0.6*sin(p.z*2.7 - t*0.41 + p.y*0.9),
    sin(p.x*2.9 + p.y*1.1 + t*0.43) + 0.6*sin(p.y*2.5 - t*0.52)
  );
}

void main(){
  float s = aSF.x, tip = aSF.y;
  vec3 p = aPos;
  p += 0.045 * flow(p, uT);
  p += 0.012 * flow(p*3.7 + 4.0, uT*1.9);
  p += 0.0035 * vec3(sin(uT*2.3 + s*90.0), cos(uT*2.9 + s*70.0), sin(uT*1.7 + s*50.0));
  vec3 hv = aVec * uHair * (0.7 + 0.5*sin(uT*1.4 + s*40.0));
  hv += length(aVec) * 0.4 * vec3(sin(uT*2.1 + s*61.0), cos(uT*1.7 + s*47.0), sin(uT*1.3 + s*29.0));
  p += tip * hv;
  vec3 q = uR * (p * uScale);
  float w = 6.0 - q.z;
  gl_Position = vec4(q.x*uF/uAsp, (q.y + 0.18)*uF, (-q.z*0.15 - uBias)*w, w);
  gl_PointSize = uPs * 6.0 / w;
  vC = vec4(aCol, uAlpha * (1.0 - 0.45*tip));
}`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec4 vC;
void main(){
  gl_FragColor = vC;
}`;

export default function LilyBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const gl = cv.getContext("webgl", {
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const compileShader = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aCol: gl.getAttribLocation(prog, "aCol"),
      aVec: gl.getAttribLocation(prog, "aVec"),
      aSF: gl.getAttribLocation(prog, "aSF"),
    };

    const uniforms = {
      uR: gl.getUniformLocation(prog, "uR"),
      uT: gl.getUniformLocation(prog, "uT"),
      uF: gl.getUniformLocation(prog, "uF"),
      uAsp: gl.getUniformLocation(prog, "uAsp"),
      uScale: gl.getUniformLocation(prog, "uScale"),
      uPs: gl.getUniformLocation(prog, "uPs"),
      uAlpha: gl.getUniformLocation(prog, "uAlpha"),
      uBias: gl.getUniformLocation(prog, "uBias"),
      uHair: gl.getUniformLocation(prog, "uHair"),
    };

    const { pts, hair, conn } = buildLilyGeometry();

    const makeBuffer = (arr) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return { b, count: arr.length / 11 };
    };

    const buffers = {
      pts: makeBuffer(pts),
      hair: makeBuffer(hair),
      conn: makeBuffer(conn),
    };

    const bindBuffer = (item) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, item.b);
      const stride = 44;
      if (loc.aPos !== -1) {
        gl.enableVertexAttribArray(loc.aPos);
        gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
      }
      if (loc.aCol !== -1) {
        gl.enableVertexAttribArray(loc.aCol);
        gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, stride, 12);
      }
      if (loc.aVec !== -1) {
        gl.enableVertexAttribArray(loc.aVec);
        gl.vertexAttribPointer(loc.aVec, 3, gl.FLOAT, false, stride, 24);
      }
      if (loc.aSF !== -1) {
        gl.enableVertexAttribArray(loc.aSF);
        gl.vertexAttribPointer(loc.aSF, 2, gl.FLOAT, false, stride, 36);
      }
    };

    let width = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    let height = window.visualViewport ? window.visualViewport.height : window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      cv.style.width = `${width}px`;
      cv.style.height = `${height}px`;
      cv.width = Math.max(1, Math.floor(width * dpr));
      cv.height = Math.max(1, Math.floor(height * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    resize();

    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    window.visualViewport?.addEventListener("resize", resize);

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e) => {
      mouse.tx = (e.clientX / (width || 1)) * 2 - 1;
      mouse.ty = (e.clientY / (height || 1)) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointerMove);

    let simTime = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const renderLoop = (now) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      simTime += dt;

      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      const ay = Math.sin(simTime * 0.23) * 0.1 + mouse.x * 0.28;
      const ax = Math.sin(simTime * 0.17 + 1) * 0.04 + mouse.y * 0.16;
      const cy = Math.cos(ay);
      const sy = Math.sin(ay);
      const cx = Math.cos(ax);
      const sx = Math.sin(ax);
      const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];

      const asp = cv.width / Math.max(1, cv.height);
      const isPortrait = asp < 1.0;
      const focal = isPortrait
        ? Math.max(2.45, Math.min(3.0, (6 * asp) / 1.15))
        : Math.min(3.0, (6 * asp) / 1.8);
      const portraitScale = isPortrait ? 1.18 : 1.0;

      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);

      gl.uniformMatrix3fv(uniforms.uR, false, R);
      gl.uniform1f(uniforms.uT, simTime);
      gl.uniform1f(uniforms.uF, focal);
      gl.uniform1f(uniforms.uAsp, asp);
      gl.uniform1f(uniforms.uScale, portraitScale);
      gl.uniform1f(
        uniforms.uPs,
        Math.max(1.8, (Math.min(cv.height, cv.width * 1.2) / 900) * 2.6)
      );
      gl.uniform1f(uniforms.uHair, 1.0 + 0.45 * Math.sin(simTime * 0.55));

      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.uniform1f(uniforms.uAlpha, 0.85);
      gl.uniform1f(uniforms.uBias, 0);
      bindBuffer(buffers.pts);
      gl.drawArrays(gl.POINTS, 0, buffers.pts.count);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniform1f(uniforms.uAlpha, 0.2);
      bindBuffer(buffers.conn);
      gl.drawArrays(gl.LINES, 0, buffers.conn.count);
      gl.uniform1f(uniforms.uAlpha, 0.7);
      gl.uniform1f(uniforms.uBias, 0.004);
      bindBuffer(buffers.hair);
      gl.drawArrays(gl.LINES, 0, buffers.hair.count);

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      gl.deleteBuffer(buffers.pts.b);
      gl.deleteBuffer(buffers.hair.b);
      gl.deleteBuffer(buffers.conn.b);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 w-screen h-[100dvh] z-[5] opacity-90"
      aria-hidden="true"
    />
  );
}