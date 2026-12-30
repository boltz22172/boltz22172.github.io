/* The window on the paper's page: a kagome dimer covering that grows, turns and rearranges.
 *
 * Lattice   A cylinder of `strips` strips and `rows` rows (the YC cylinder of the paper), bond length 1.
 *           A strip is one vertical line of sites with triangles on both sides. A left-pointing triangle
 *           touches the strip before it with its tip, a right-pointing one the strip after it.
 *           One more strip, the last in the lists, joins the two ends into a torus; `strips` is odd and
 *           `rows` even, so that the ends match. On the cylinder this strip is left out.
 * State     Every site lies in one left- and one right-pointing triangle; site.left tells which of the two
 *           holds its dimer. A tip at an end of the cylinder is free if site.left names the strip left out.
 *           That is a dimer covering exactly if every left-pointing triangle has an even number of corners
 *           with left = 1, and every right-pointing one an even number with left = 0.
 * Growth    Strip by strip, each in the four steps of the paper (Sec. V B, Fig. 14):
 *             0  U_1c2t     a tip left free by the strip before takes one of its two bonds to the right
 *             1  U^H_1c1t   opposite a tip taken by the strip before, the vertical bond gets a dimer or not
 *             2  U^X_1c1t   in a right-pointing triangle, the vertical bond gets a dimer if both ends are free
 *             3  U^X_2c2t   a site on the vertical line that is still free is joined to the tip on its right
 *           Both options of step 0 and of step 1 have equal weight. In the first strip the seed U^sqrt(Psi)
 *           (Sec. V D, Fig. 17b) takes the place of step 0: a tip stays free (1/2) or takes one of its two
 *           bonds (1/4 each), and step 1 acts opposite the tips that stayed free.
 *           Every left-pointing triangle makes one two-way choice, in the first strip two, so there are
 *           2^(rows / 2 * (strips + 1)) coverings, all with the same weight.
 * Torus     The last strip joins the ends of a finished cylinder from top to bottom (App. D, Figs. 24 and 25a).
 *           Its first triangle points left and has two options: a free tip takes one of its two bonds
 *           (U_1c2t), opposite a taken one the vertical bond gets a dimer or not (U^H_1c1t). U^X_1c1t gates
 *           carry both options down, bond by bond, set by the atoms next to it. The tips that stay free at
 *           the two ends are even in number, so it always closes, and the torus has twice as many coverings.
 *           They fall into four sectors that no local move connects.
 * Loops     Around every hexagon runs one closed loop of 6, 8, 10 or 12 bonds, every other one a dimer.
 *           Moving all its dimers on by one bond gives another covering (a closed X-loop in the paper).
 */
(function () {
  'use strict';

  const HALF = Math.sqrt(3) / 2;                      // half the width of a strip
  const mod = (a, n) => ((a % n) + n) % n;
  const wrap = (a, n) => mod(a + n / 2, n) - n / 2;     // the same place on a ring of length n, -n/2 to n/2

  class Covering {
    constructor(strips, rows, random) {
      Object.assign(this, { strips, rows, random: random || Math.random, sites: [], triangles: [], hexagons: [] });
      const all = strips + 1, line = (m, r) => m % all * rows + mod(r, rows);
      const tip = (m, r) => all * rows + (m % all * rows + mod(r, rows) - m % 2) / 2;                 // r and m both even or both odd
      const site = (x, y) => this.sites.push({ x, y, left: 0, in: [] });
      this.length = 2 * HALF * all;                    // once around the torus

      for (let m = 0; m < all; m++) for (let r = 0; r < rows; r++) site((2 * m + 1 - strips) * HALF, r);
      for (let m = 0; m < all; m++) for (let r = m % 2; r < rows; r += 2) site((2 * m - strips) * HALF, r + 0.5);

      for (let m = 0; m < all; m++) for (let r = 0; r < rows; r++) {
        const left = r % 2 === m % 2, x = (2 * m + 1 - strips) * HALF;
        const t = { left, m, row: r, x, tip: x + (left ? -HALF : HALF), sites: [line(m, r), line(m, r + 1), tip(left ? m : m + 1, r)] };
        t.sites.forEach(s => { this.sites[s].in[left ? 1 : 0] = t; });
        this.triangles.push(t);
      }

      for (let m = 0; m < all; m++) for (let r = m % 2; r < rows; r += 2) {
        const ring = [line(m, r), tip(m + 1, r - 1), line(m + 1, r), line(m + 1, r + 1), tip(m + 1, r + 1), line(m, r + 1)];
        const around = ring.map((s, i) => {
          const next = this.sites[ring[(i + 1) % 6]];
          const t = this.sites[s].in.find(u => next.in.includes(u));
          return { t, outer: t.sites.find(v => v !== s && v !== ring[(i + 1) % 6]) };
        });
        this.hexagons.push({ m, row: r, x: (2 * m + 2 - strips) * HALF, y: r + 0.5, ring, around });
      }
      this.grow();
    }

    /* a new covering, each with the same probability */
    grow() {
      const s = this.sites, coin = () => this.coin();
      this.triangles.filter(t => t.left && t.m === 0).forEach(t => { s[t.sites[2]].left = coin(); });
      for (let m = 0; m < this.strips; m++) {
        const strip = this.triangles.filter(t => t.m === m);
        strip.filter(t => t.left).forEach(t => {
          const [a, b, c] = t.sites;
          s[a].left = coin();
          s[b].left = s[c].left ? 1 - s[a].left : s[a].left;
        });
        strip.filter(t => !t.left).forEach(t => {
          const [a, b, c] = t.sites;
          s[c].left = s[a].left === s[b].left ? 1 : 0;
        });
      }
      this.join(this.strips % 2);
    }

    /* the strip between the two ends, from the left-pointing triangle in row `first` on */
    join(first) {
      const s = this.sites, { strips, rows } = this;
      let left = this.coin();
      this.first = first;
      for (let k = 0; k < rows; k++) {
        const t = this.triangles[strips * rows + (first + k) % rows];
        s[t.sites[0]].left = left;
        left ^= s[t.sites[2]].left ^ (t.left ? 0 : 1);
      }
    }

    coin() { return this.random() < 0.5 ? 0 : 1; }

    /* the bond of a triangle that carries a dimer: 0 vertical, 1 and 2 slanted, -1 none */
    dimer(t) {
      const [a, b, c] = t.sites.map(i => this.sites[i].left === (t.left ? 1 : 0));
      return a && b ? 0 : a && c ? 1 : b && c ? 2 : -1;
    }

    /* the step of the growth in which a bond is decided; in the last strip one triangle after the other */
    step(t, bond) {
      if (t.m < this.strips) return 4 * t.m + (t.left ? (bond ? 0 : 1) : (bond ? 3 : 2));
      const k = mod(t.row - this.first, this.rows);
      return 4 * this.strips + 4 / this.rows * (k + (k ? [1, 0, 2][bond] / 3 : bond ? 0 : 1 / 2));
    }

    /* was this bond one of the options of a two-way choice? The last strip has one choice, seen in all its triangles */
    option(t, bond) {
      const open = this.sites[t.sites[2]].left === (t.left ? 1 : 0);      // is its tip free for this triangle?
      return (t.left || t.m === this.strips) && (bond ? t.m === 0 || open : !open);
    }

    /* the closed loop around a hexagon as a list of sites; the first two are joined by a dimer */
    loop(h) {
      const out = [], joined = [];
      h.around.forEach(({ t, outer }, i) => {
        const bond = this.dimer(t), pair = bond < 0 ? [] : Covering.ENDS[bond].map(e => t.sites[e]);
        out.push(h.ring[i]);
        joined.push(pair.includes(h.ring[i]));
        if (pair.includes(outer)) { out.push(outer); joined.push(!pair.includes(h.ring[i])); }
      });
      return joined[0] ? out : out.slice(1).concat(out[0]);
    }

    flip(h) {
      h.ring.forEach(i => { this.sites[i].left ^= 1; });
    }

    /* log2 of the number of coverings once `strips` strips have grown; the last one doubles it */
    entropy(strips) {
      return this.rows / 2 * (Math.min(strips, this.strips) + 1) + (strips > this.strips ? 1 : 0);
    }
  }
  Covering.ENDS = [[0, 1], [0, 2], [1, 2]];

  /* ------------------------------------------------------------------------------------------------- */

  const VIEW = {                                       // the three shapes, and from where they are seen
    flat: { roll: 0, bend: 0, yaw: 0, pitch: 0, tilt: 0 },
    cylinder: { roll: 1, bend: 0, yaw: -0.44, pitch: 0, tilt: -0.1 },
    torus: { roll: 1, bend: 1, yaw: -2.75, pitch: 0.87, tilt: 0 },
  };
  const DISTANCE = 42;                                 // from the eye to the middle, in bond lengths
  const PLUMP = 1.7;                                   // radius of the torus over radius of its tube
  const STEP_MS = 95, BACK_MS = 550, FLIP_MS = 620, ROLL_MS = 1500, BEND_MS = 2400, HOLD_MS = 800, JOIN_MS = 4200;

  const gate = (sup, sub) => '<i class="gate"><i>U</i><i><sup>' + sup + '</sup><sub>' + sub + '</sub></i></i>';
  const power = n => '2<span class="visually-hidden"> to the power </span><sup>' + n + '</sup>';
  const WORDS = {
    start: torus => ['All atoms in the ground state', 'Press play: the state grows ' + (torus ? 'strip by strip around the ring.' : 'from left to right, strip by strip.')],
    growing: n => [n ? power(n) + ' coverings so far' : 'Growing the state', 'Each dot is an atom on a bond. An excited atom is a dimer, drawn as a red bar.'],
    done: (n, view) => ['One of ' + power(n) + ' coverings', view === 'torus' ? 'They form four topological sectors. Click a hexagon to move within a sector, or drag to turn the torus.'
      : 'The state is their equal superposition. Click a hexagon to reach another' + (view === 'cylinder' ? ', or drag to turn the cylinder.' : touch.matches ? '.' : ', or drag to see the rest.')],
    loop: n => ['A loop of ' + n + ' bonds', 'Click to shift its ' + ['three', 'four', 'five', 'six'][n / 2 - 3] + ' dimers by one bond, onto the hollow bars.'],
    step: (strip, step, ring) => [                       // left and right change sides on the ring, so it has words of its own
      'Strip ' + strip + ', step ' + (step + 1) + ': ' + [strip === 1 ? gate('√Ψ', '') : gate('', '1c2t'), gate('H', '1c1t'), gate('X', '1c1t'), gate('X', '2c2t')][step],
      [strip === 1 ? 'Every tip at the ' + (ring ? 'start' : 'left end') + ' stays free or gets a dimer on one of its two bonds, with weights ½, ¼ and ¼.'
        : 'Every tip left free by strip ' + (strip - 1) + ' gets a dimer on one of its two bonds ' + (ring ? 'in strip ' + strip : 'to the right') + ', with equal weight.',
        'Opposite every tip ' + (strip === 1 ? 'that stayed free' : 'taken by strip ' + (strip - 1)) + ', the ' + (ring ? '' : 'vertical ') + 'bond gets a dimer or stays empty, with equal weight.',
        ring ? 'In every triangle that points onward, the bond opposite its tip gets a dimer if both ends are still free.' : 'In every right-pointing triangle, the vertical bond gets a dimer if both of its ends are still free.',
        'Every site on the ' + (ring ? 'line of strip ' + strip : 'vertical line') + ' that is still free gets a dimer to the tip ' + (ring ? 'ahead of it.' : 'on its right.')][step],
    ],
    apart: ['The two ends come together', 'One strip between them is still empty: its atoms are in the ground state.'],
    join: strip => ['Strip ' + strip + ' joins the ends', 'Its first triangle has two options of equal weight. Each fixes the rest, from top to bottom.'],
    link: (strip, k, open) => ['Strip ' + strip + ', triangle ' + (k + 1) + ': ' + (k ? gate('X', '1c1t') : open ? gate('', '1c2t') : gate('H', '1c1t')),
      k ? 'Both options go on from top to bottom: a bond gets a dimer if both of its ends are still free.'
        : open ? 'Its tip is free and gets a dimer on one of its two bonds, with equal weight.' : 'Its tip is taken: the bond opposite gets a dimer or stays empty, with equal weight.'],
  };

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const depth = facing => smooth(-0.5, 0.5, facing);     // 1 on the side of the eye, 0 on the back
  const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)'), touch = window.matchMedia('(pointer: coarse)');      // there a finger scrolls the page

  class Stage {
    constructor(el) {
      this.el = el;
      this.canvas = el.querySelector('canvas');
      this.ctx = this.canvas.getContext('2d');
      this.covering = new Covering(+el.dataset.strips || 11, +el.dataset.rows || 20);
      this.steps = 4 * this.covering.strips;           // the strip that closes the torus takes four more
      this.radius = this.covering.rows / (2 * Math.PI);
      Object.assign(this, VIEW.cylinder, { spin: 0, drift: [0, 0], tau: 0, tail: 2, wake: 1, glow: 1, hold: 0, limit: this.steps, view: 'cylinder', tweens: {}, flights: [], queue: [], marked: null, playing: false });
      this.colours();
      this.resize();
      this.listen();
      const fit = () => { this.resize(); this.draw(performance.now()); };
      new ResizeObserver(fit).observe(this.canvas);
      const sharp = () => {                            // after a zoom, or on another screen
        const q = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)');
        if (q.addEventListener) q.addEventListener('change', () => { fit(); sharp(); }, { once: true });
      };
      sharp();
      new MutationObserver(() => { this.colours(); this.paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      el.stage = this;                                 // for the browser console
      this.progress(); this.say();
      if (calm.matches) this.seek(this.steps); else setTimeout(() => { if (!this.used) this.play(); }, 500);
    }

    /* ---- look ---- */

    colours() {
      const css = getComputedStyle(this.canvas), rgb = name => {
        this.ctx.fillStyle = '#000';
        this.ctx.fillStyle = css.getPropertyValue(name).trim();
        const v = parseInt(this.ctx.fillStyle.slice(1), 16);
        return [v >> 16, (v >> 8) & 255, v & 255];
      };
      const ground = rgb('--card-background');
      const ramp = c => Array.from({ length: 65 }, (_, i) => 'rgb(' + c.map((v, k) => Math.round(ground[k] + (v - ground[k]) * i / 64)) + ')');
      this.line = ramp(rgb('--lattice'));
      this.red = ramp(rgb('--dimer'));
      this.tint = ground[0] < 128 ? 0.105 : 0.07;      // strength of the colour inside a marked hexagon
    }

    shade(ramp, w) { return ramp[Math.round(clamp(w, 0, 1) * 64)]; }

    resize() {
      const box = this.canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
      this.width = box.width; this.height = box.height;
      this.canvas.width = Math.round(box.width * dpr); this.canvas.height = Math.round(box.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const length = 2 * HALF * this.covering.strips, ring = this.covering.length / (2 * Math.PI), tube = ring / PLUMP;
      this.unit = {                                    // pixels per bond length; 56: as far in as the words below
        flat: (box.width - 56) / length,
        cylinder: Math.min(0.883 * box.width / length, box.height / 8.8),
        torus: Math.min((box.width - 56) / (2 * (ring + tube)), (box.height - 54) / (2 * (ring * Math.sin(VIEW.torus.pitch) + tube))),
      };
    }

    /* ---- from the lattice to the screen ---- */

    camera() {
      const { roll: r, bend: b, unit } = this, wide = Math.sqrt((PLUMP + 1) / (PLUMP - 1)), turn = 2 * Math.PI * b / this.covering.length;
      const half = 4 * b * (1 - b), scale = ((1 - b) * (r * unit.cylinder + (1 - r) * unit.flat) + b * unit.torus) * (1 - 0.26 * half);      // half open it needs more room
      const near = Math.pow(1 - b, 3) * r * scale * Math.sin(this.yaw);   // the near end looks larger, so the middle moves
      const [c, s, cp, sp, ct, st] = [this.yaw, this.pitch, this.tilt].reduce((all, v) => all.concat(Math.cos(v), Math.sin(v)), []);
      this.cam = {
        scale, c, s, cp, sp, ct, st, curve: r / this.radius, axis: r * this.radius, spin: this.spin + this.wind,
        turn, ring: 1 / turn, back: b && Math.sin(Math.PI * b) / (Math.PI * b * turn),        // the axis of a bent cylinder is part of a circle
        thin: 1 - b + b * this.covering.length / (2 * Math.PI * PLUMP * this.radius),
        wide: 1 - b + b * wide,                        // rows lie further apart on the outside, so that the hexagons keep their shape
        eye: [DISTANCE * cp * s, -DISTANCE * sp, -DISTANCE * cp * c],
        x: this.width / 2 - 0.94 * near, y: this.height / 2 + 0.82 * near - (0.23 * b + 0.7 * half) * scale,
      };
    }

    /* rows are counted from the middle of the front, -rows/2 to rows/2; on the torus from its outer rim */
    front(row) { return wrap(row + this.cam.spin, this.covering.rows); }

    /* a point of the surface and the direction away from it, before the camera turns */
    surface(x, s) {
      const { curve: k, axis, turn, ring, back, thin, wide } = this.cam;
      const a = Math.cos(k * s / 2), b = wide * Math.sin(k * s / 2), n = a * a + b * b, co = (a * a - b * b) / n, si = 2 * a * b / n;
      const y = k > 1e-6 ? thin * si / k : s, out = thin * ((k > 1e-6 ? (co - 1) / k : 0) + axis);
      if (turn < 1e-6) return [[x, y, -out], [0, si, -co]];
      const sx = Math.sin(turn * x), cx = Math.cos(turn * x);
      return [[(ring + out) * sx, y, back - (ring + out) * cx], [co * sx, si, -co * cx]];
    }

    place(x, s) {
      const { c, s: sn, cp, sp } = this.cam, [px, py, pz] = this.surface(x, s)[0], z = pz * c - px * sn;
      return [px * c + pz * sn, py * cp - z * sp, z * cp + py * sp];
    }

    flat([x, y, z]) {
      const { ct, st, scale, x: cx, y: cy } = this.cam, f = scale * DISTANCE / (DISTANCE + z);
      return [cx + f * (x * ct - y * st), cy + f * (x * st + y * ct)];
    }

    /* 1 where the surface faces the eye, 0 where it is turned away or hidden behind another part of the torus */
    seen(x, s) {
      const { eye, thin, ring, back } = this.cam, [p, n] = this.surface(x, s), v = eye.map((e, i) => e - p[i]), far = Math.hypot(...v);
      const w = depth((n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / far), tube = thin * this.radius;
      if (this.bend < 0.2 || w === 0) return w;
      let least = 1;                                   // how far the line of sight stays away from the tube, in tube radii
      for (let t = 0.8 * tube; t < 12; t += 0.4) {
        const x = p[0] + v[0] * t / far, y = p[1] + v[1] * t / far, z = p[2] + v[2] * t / far - back;
        if (Math.abs(Math.atan2(x, -z)) > Math.PI * this.bend) continue;       // past the open ends
        least = Math.min(least, Math.hypot(Math.hypot(x, z) - ring, y) / tube - 1);
      }
      return Math.min(w, smooth(-0.1, 0.16, least));
    }

    side(t) { return this.seen((2 * t.x + t.tip) / 3, this.front(t.row + 0.5)); }

    /* ---- drawing ---- */

    paint() {
      if (this.pending) return;
      this.pending = requestAnimationFrame(now => { this.pending = 0; this.advance(now); this.draw(now); if (this.moving) this.paint(); });
    }

    stroke(points, width, colour, alpha) {
      const g = this.ctx;
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.lineWidth = width; g.strokeStyle = colour; g.globalAlpha = alpha === undefined ? 1 : alpha;
      g.stroke();
      g.globalAlpha = 1;
    }

    /* bonds on the inside of the torus are short, their dimers thinner */
    size(a, b) { return clamp(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0.4, 1.15); }

    /* a dimer on the bond from a to b, two points in 3D; hollow where one could be instead */
    rod(a, b, size, strength, alpha, hollow, least = 0) {
      const at = u => this.flat(a.map((v, k) => v + (b[k] - v) * u)), line = [at(0.5 - 0.36 * size), at(0.5 + 0.36 * size)], w = Math.max(0.1 * this.cam.scale * this.size(a, b), least);
      this.stroke(line, w, this.shade(this.red, strength), alpha);
      if (hollow) this.stroke(line, Math.max(w - 2.4, 0.5 * w), this.shade(this.red, 0), alpha);
    }

    draw(now) {
      this.camera();
      const g = this.ctx, C = this.covering, unit = this.cam.scale;
      g.clearRect(0, 0, this.width, this.height);
      this.canvas.style.setProperty('--fade', 64 * (1 - this.roll) + 'px');
      g.lineCap = 'round'; g.lineJoin = 'round';

      const busy = new Set(), joint = smooth(0.7, 1, this.bend);           // the last strip appears when the ends come close
      this.flights.forEach(f => f.hexagon.around.forEach(a => busy.add(a.t)));
      const list = C.triangles.filter(t => t.m < C.strips || joint).map(t => {
        const s = this.front(t.row + 0.5), p = [this.place(t.x, s - 0.5), this.place(t.x, s + 0.5), this.place(t.tip, s)];
        return { t, p, q: p.map(v => this.flat(v)), w: this.side(t), here: t.m < C.strips ? 1 : joint };
      }).sort((a, b) => a.w - b.w), front = list.filter(o => o.w >= 0.5), back = list.filter(o => o.w < 0.5);

      const haze = 0.2 - 0.08 * this.bend;             // strength of what lies behind; the torus has more layers
      const lattice = ({ t, p, q, w, here }) => {
        for (let b = 0; b < 3; b++) {
          const [i, j] = Covering.ENDS[b], done = smooth(0, 1, this.age(t, b)), dot = 1 - done * this.roll;
          this.stroke([q[i], q[j]], 1.1, this.shade(this.line, here * (haze + (1 - haze) * w) * (0.42 + 0.58 * done)));
          if (dot > 0) {                                 // its atom; on the cylinder only until a gate has reached it
            g.beginPath(); g.arc((q[i][0] + q[j][0]) / 2, (q[i][1] + q[j][1]) / 2, 0.036 * unit * dot * this.size(p[i], p[j]), 0, 7);
            g.fillStyle = this.shade(this.line, here * (haze + 0.1 + (0.9 - haze) * w) * (1 - 0.3 * done)); g.fill();
          }
        }
      };
      const dimers = ({ t, p, w }) => {
        const here = C.dimer(t);
        for (let b = 0; b < 3; b++) {
          const [i, j] = Covering.ENDS[b], age = this.age(t, b);
          if (age <= 0) continue;
          if (C.option(t, b) && b !== here && !this.undoing) {
            const until = t.m < C.strips ? this.tail : this.wake, ghost = smooth(0, 1, age) * (1 - smooth(Math.min(1, until - 1), until, age));
            this.rod(p[i], p[j], 1, 0.12 + 0.68 * w, ghost, true);
          }
          if (b === here && !busy.has(t)) {
            const size = smooth(0, 1, age);
            this.rod(p[i], p[j], size, this.strength(w), size);
          }
        }
      };

      back.forEach(lattice); back.forEach(dimers);
      const loop = this.marked && this.ready(this.marked);
      if (loop) this.mark(this.marked);
      front.forEach(lattice);
      if (loop && !this.flights.some(f => f.hexagon === this.marked)) this.next(this.marked);
      front.forEach(dimers);
      this.flights.forEach(f => this.slide(f, inOut(clamp((now - (f.start || now)) / FLIP_MS, 0, 1))));
    }

    /* how many steps ago a bond was decided; in the last strip how many gates ago, three to a triangle */
    age(t, bond) { return (this.tau - this.covering.step(t, bond)) * (t.m < this.covering.strips ? 1 : 0.75 * this.covering.rows); }

    strength(w) { return 0.12 - 0.04 * this.bend + (0.88 + 0.04 * this.bend) * w; }

    /* the sites of a loop in 3D, in one piece also where rows and strips start again */
    track(h, loop) {
      const { rows, length, sites } = this.covering, s = this.front(h.row + 0.5);
      return loop.map(i => this.place(h.x + wrap(sites[i].x - h.x, length), s + wrap(sites[i].y - h.y, rows)));
    }

    mark(h) {
      const g = this.ctx, q = this.track(h, h.ring).map(v => this.flat(v));
      g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
      g.fillStyle = this.shade(this.red, this.tint * this.glow); g.fill();
    }

    /* where the dimers of a loop would go */
    next(h) {
      const p = this.track(h, this.covering.loop(h)), n = p.length;
      for (let i = 1; i < n; i += 2) this.rod(p[i], p[(i + 1) % n], 1, 0.8, this.glow, true, this.bend ? 3.2 : 0);      // clear also where the torus is narrow
    }

    slide(flight, u) {
      const { hexagon, loop } = flight, p = this.track(hexagon, loop), n = p.length;
      const strength = i => {                          // of a dimer at rest on this bond
        const a = loop[i % n], b = loop[(i + 1) % n];
        return this.strength(this.side(this.covering.sites[a].in.find(t => t.sites.includes(b))));
      };
      for (let i = 0; i < n; i += 2) this.bar(p, i + u, (1 - u) * strength(i) + u * strength(i + 1));
    }

    /* a dimer that lies on a loop from position u to u + 1 */
    bar(p, u, strength) {
      const n = p.length, at = v => { const i = Math.floor(v), a = p[i % n], b = p[(i + 1) % n]; return this.flat(a.map((c, k) => c + (b[k] - c) * (v - i))); };
      const from = u + 0.14, to = u + 0.86, corner = Math.ceil(from), i = Math.floor(u), size = k => this.size(p[k % n], p[(k + 1) % n]);
      this.stroke(corner < to ? [at(from), at(corner), at(to)] : [at(from), at(to)], 0.1 * this.cam.scale * (size(i) + (size(i + 1) - size(i)) * (u - i)), this.shade(this.red, strength));
    }

    /* ---- motion ---- */

    tween(key, to, ms, ease, then) {
      if (calm.matches || !ms) { this[key] = to; delete this.tweens[key]; if (then) then(); } else this.tweens[key] = { from: this[key], to, ms, ease: ease || inOut, then };
      this.paint();
    }

    advance(now) {
      const gap = now - (this.last || now);
      if (gap > 400) Object.values(this.tweens).concat(this.flights).forEach(t => { if (t.start !== undefined) t.start += gap; });   // the page was hidden: go on where it stopped
      Object.keys(this.tweens).forEach(key => {
        const t = this.tweens[key];
        if (t.start === undefined) t.start = now;
        const u = clamp((now - t.start) / t.ms, 0, 1);
        this[key] = t.from + (t.to - t.from) * t.ease(u);
        if (u === 1) { delete this.tweens[key]; if (t.then) t.then(); }
      });
      this.flights = this.flights.filter(f => { if (f.start === undefined) f.start = now; return now - f.start < FLIP_MS; });
      this.queue.splice(0).forEach(h => this.flip(h));
      const [spin, yaw] = this.drift, drifts = (spin !== 0 || yaw !== 0) && !this.grab;
      if (drifts) {                                    // it turns on a little after it is let go
        const dt = Math.min(now - (this.last || now), 40), slow = v => (Math.abs(v) < 2e-5 ? 0 : v * Math.exp(-dt / 260));
        this.spin += spin * dt; this.yaw += yaw * dt;
        this.drift = [slow(spin), slow(yaw)];
      }
      this.last = now;
      this.moving = Object.keys(this.tweens).length > 0 || this.flights.length > 0 || drifts;
      if (this.shown !== this.tau + '/' + this.limit) { this.progress(); if (this.playing) this.say(); }
    }

    stop(...keys) { keys.forEach(k => delete this.tweens[k]); }

    /* on the way back: to make room for a new covering, or to open the torus again */
    get undoing() { const t = this.tweens.tau; return !!t && t.to < t.from; }

    /* ---- growth ---- */

    /* while its last strip closes, the torus rolls, so that the triangle at work stays in front */
    get wind() {
      const u = clamp((this.tau - this.steps) / 4, 0, 1);
      if (this.view !== 'torus' || this.undoing) return 0;
      return -0.85 * this.covering.rows * (u < 0.2 ? u * u / 0.32 : u > 0.8 ? 1 - (1 - u) * (1 - u) / 0.32 : (u - 0.1) / 0.8);      // starts and stops gently
    }

    /* a change of the state that must not move the lattice: what it has rolled so far goes into the spin */
    still(change) { const before = this.wind; change(); this.spin += before - this.wind; }

    /* where the timeline ends in this view */
    get end() { return this.steps + (this.view === 'torus' ? 4 : 0); }

    play() {
      this.stop('spin'); this.drift = [0, 0]; this.settle(); this.trail(this.tau >= this.steps && this.tau < this.end ? 2 : 6, 18);
      this.still(() => {
        this.playing = true;
        if (this.tau >= this.end) this.tween('tau', 0, BACK_MS, inOut, () => { this.covering.grow(); this.run(); });
        else this.run();
      });
      this.say(); this.progress();
    }

    run() {
      const left = this.steps - this.tau, ms = left * STEP_MS;
      if (left <= 0) { this.join(); return; }
      if (this.roll) this.tween('spin', this.spin + 2 * left / this.steps, ms, u => 1 - (1 - u) * (1 - u));   // by two rows in all, so the lattice ends as it began
      this.tween('tau', this.steps, ms, u => u, () => this.join());
    }

    /* in the torus the last strip follows, as soon as the two ends have met */
    join() {
      if (this.view === 'torus' && this.tau < this.end) {
        if (this.bend < 1) return;
        if (this.tau === this.steps) {
          this.covering.join(this.top());
          if (!this.grab) this.tween('yaw', this.face('torus'), 900);      // turned by hand, it comes back, so that the strip closes in front
        }
        this.trail(2, 18);
        this.tween('tau', this.end, (this.end - this.tau) / 4 * JOIN_MS, u => u, () => this.rest());
      } else this.rest();
    }

    rest() { this.playing = false; this.trail(2, 1, 700); this.say(); this.progress(); this.hint(); }

    /* the left-pointing triangle of the last strip that is the first one well in view */
    top() {
      const { rows, strips } = this.covering, odd = strips % 2;
      return mod(2 * Math.round((-0.15 * rows - this.spin - odd) / 2) + odd, rows);
    }

    halt() { this.still(() => { this.stop('tau', 'spin'); this.playing = false; }); }

    pause() { this.halt(); this.still(() => this.seek(this.tau)); }

    /* the nearest whole step; in the last strip the nearest whole triangle */
    seek(tau) {
      const { steps } = this, fine = this.covering.rows / 4;
      this.halt(); this.settle();
      if (this.tau <= steps || this.tau >= this.end) this.covering.first = this.top();              // the order in which the last strip will be seen to close
      this.tau = clamp(tau > steps ? steps + Math.round((tau - steps) * fine) / fine : Math.round(tau), 0, this.end);
      this.trail(2, this.tau < this.end ? 6 : 1);
      this.progress(); this.say(); this.paint();
    }

    /* for how many steps, and in the last strip for how many gates, the places not taken stay visible as hollow bars */
    trail(tail, wake, ms) { [['tail', tail], ['wake', wake]].forEach(([key, n]) => { if (this[key] !== n || this.tweens[key]) this.tween(key, n, ms || 350); }); }

    /* the hexagon that is marked and the moves under way belong to the covering as it was */
    settle() { this.marked = null; this.flights = []; this.queue = []; }

    progress() {
      const { time, play } = this.ui, { tau, steps } = this, k = this.links;
      this.shown = tau + '/' + this.limit;
      time.max = this.limit; time.value = tau;
      this.el.style.setProperty('--strips', this.limit / 4);
      time.parentNode.style.setProperty('--done', 100 * tau / this.limit + '%');
      const state = this.playing ? 'pause' : tau >= this.end ? 'again' : 'play';
      if (play.dataset.state !== state) {
        play.dataset.state = state;
        play.setAttribute('aria-label', { pause: 'Pause', again: 'Grow another covering', play: 'Grow the covering' }[state]);
      }
      time.setAttribute('aria-valuetext', tau === 0 ? 'Start' : tau >= this.end ? 'Complete' : tau > steps ? 'Strip ' + (steps / 4 + 1) + ', triangle ' + k + ' of ' + this.covering.rows
        : 'Strip ' + Math.ceil(tau / 4) + ', step ' + ((Math.ceil(tau) - 1) % 4 + 1) + ' of 4');
    }

    /* how many triangles of the last strip the gates have reached */
    get links() { return Math.ceil((this.tau - this.steps) * this.covering.rows / 4 - 1e-6); }

    look(name) {
      if (name === this.view) { if (this.settled) this.tween('yaw', this.face(name), ROLL_MS); return; }      // pressed again: back to the usual angle
      const torus = name === 'torus', bent = this.bend > 0;
      this.still(() => { this.view = name; });
      this.drift = [0, 0]; this.marked = null; this.stop('hold'); this.face(name);
      if (this.tau >= this.steps) {                    // the last strip closes, or opens again
        this.halt();
        if (torus) this.playing = true;
        else { this.trail(2, 1); if (this.tau > this.steps) this.tween('tau', this.steps, BACK_MS); }
      }
      const met = () => this.tween('hold', 1, HOLD_MS, undefined, () => { if (this.playing && this.tau >= this.steps && !this.tweens.tau) this.join(); });      // first a moment to see the empty strip
      // from the sheet to the torus by way of the cylinder, and back
      this.turnTo(torus ? (this.roll < 1 ? [['cylinder', ROLL_MS]] : []).concat([['torus', BEND_MS, met]]) : bent ? [['cylinder', BEND_MS]].concat(name === 'flat' ? [['flat', ROLL_MS]] : []) : [[name, ROLL_MS]]);
      this.tween('limit', this.end, torus ? ROLL_MS : BACK_MS);
      this.ui.views.forEach(b => b.setAttribute('aria-pressed', b.value === name));
      this.say(); this.progress();
    }

    /* the usual angle of a shape, to be reached by the shorter way round */
    face(name) { const { yaw } = VIEW[name]; this.yaw = yaw + wrap(this.yaw - yaw, 2 * Math.PI); return yaw; }

    turnTo([[name, ms, then], ...more]) {
      const v = VIEW[name];
      Object.keys(v).forEach(k => this.tween(k, v[k], ms, undefined, k === 'tilt' ? () => { if (more.length) this.turnTo(more); else if (then) then(); } : undefined));
    }

    /* ---- hexagons ---- */

    /* can the loop around this hexagon move: have both of its strips grown? */
    ready(h) { return this.tau >= (h.m < this.covering.strips - 1 ? 4 * (h.m + 2) : this.steps + 4); }

    /* the point of the lattice in the middle of the picture */
    get middle() { return this.bend ? [this.yaw / this.cam.turn, -1.8] : [-0.9, 0]; }

    /* how far a hexagon is from there, along the tube and around it, in bond lengths */
    off(h) { const [x, s] = this.middle; return [wrap(h.x - x, this.covering.length), wrap(this.front(h.row + 0.5) - s, this.covering.rows)]; }

    central() {
      const far = h => Math.hypot(...this.off(h));
      return this.covering.hexagons.filter(h => this.ready(h)).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
    }

    /* the point of the surface under the pointer: how far along the tube, and the row counted from the front */
    aim(px, py) {
      this.camera();
      const { scale, c, s, cp, sp, ct, st, x: cx, y: cy, eye, curve, turn, ring, back, thin, wide } = this.cam;
      const u = ((px - cx) * ct + (py - cy) * st) / scale, v = ((py - cy) * ct - (px - cx) * st) / scale;
      const to = [u * c + v * sp * s, v * cp, u * s - v * sp * c], far = Math.hypot(...to.map((q, i) => q - eye[i]));
      if (this.roll < 1) return this.roll ? null : [to[0], to[1]];
      let near = null, least = 0.12;                   // a miss by less than this still counts
      const out = ([x, , z]) => (turn ? Math.hypot(x, z - back) - ring : -z);               // away from the axis of the tube, sideways
      for (let t = DISTANCE - 12, i = 0; t < DISTANCE + 12 && i < 99; i++) {
        const p = to.map((q, k) => eye[k] + (q - eye[k]) * t / far), d = Math.hypot(out(p), p[1]) - thin * this.radius;
        if (d < least) { least = d; near = p; if (d < 0.01) break; }
        t += Math.max(d, 0.02);
      }
      if (!near) return null;
      const round = Math.atan2(near[1], out(near)) / 2;
      return [turn ? Math.atan2(near[0], back - near[2]) / turn : near[0], 2 * Math.atan2(Math.sin(round), wide * Math.cos(round)) / curve];
    }

    /* the hexagon under the pointer, or the nearest one from inside a triangle */
    at(px, py) {
      const spot = this.aim(px, py), { length, rows, hexagons } = this.covering;
      if (!spot) return null;
      let best = null, least = 1.34;                   // 1 is the outline of a hexagon, 4/3 the middle of a triangle beside it
      hexagons.forEach(h => {
        const dx = Math.abs(this.bend === 1 ? wrap(spot[0] - h.x, length) : spot[0] - h.x), dy = Math.abs(wrap(spot[1] - this.front(h.row + 0.5), rows)), d = Math.max(dx, dx / 2 + HALF * dy) / HALF;
        if (d < least && this.ready(h)) { least = d; best = h; }
      });
      return best && this.seen(best.x, this.front(best.row + 0.5)) > 0.4 ? best : null;
    }

    pick(h, glow) {
      if (h === this.marked && !this.tweens.glow) return;
      this.stop('glow'); this.glow = glow === undefined ? 1 : glow; this.marked = h;
      this.say(); this.paint();
    }

    flip(h) {
      if (!h || !this.ready(h)) return;
      const near = k => k.around.some(a => h.around.some(b => a.t === b.t));
      if (this.flights.some(f => near(f.hexagon)) || this.queue.some(near)) {              // first let the dimers beside it arrive
        if (this.queue.length < 8) this.queue.push(h);
        return;
      }
      const loop = this.covering.loop(h);
      this.covering.flip(h);
      if (!calm.matches) this.flights.push({ hexagon: h, loop });
      this.say(); this.paint();
    }

    /* once the state has grown, one loop lights up to show what a click would do */
    hint() {
      if (calm.matches || this.used) return;
      this.camera();
      this.pick(this.central(), 0);
      this.tween('glow', 1, 700, undefined, () => this.tween('glow', 1, 1600, undefined, () => this.tween('glow', 0, 700, undefined, () => this.pick(null))));
    }

    /* ---- words ---- */

    say() {
      const C = this.covering, h = this.marked, done = this.tau >= this.end, k = Math.ceil(this.tau) - 1, torus = this.view === 'torus';
      let text;
      if (h && this.glow === 1) { const n = C.loop(h).length; text = WORDS.loop(n); }
      else if (this.playing && (this.tau < this.steps || this.undoing)) text = WORDS.growing(this.tau < 4 || this.undoing ? 0 : C.entropy(Math.floor(this.tau / 4)));
      else if (done) text = WORDS.done(C.entropy(C.strips + (torus ? 1 : 0)), this.view);
      else if (this.tau === this.steps && !this.tweens.tau) text = WORDS.apart;
      else if (this.playing) text = WORDS.join(C.strips + 1);
      else if (this.tau > this.steps) text = WORDS.link(C.strips + 1, this.links - 1, C.sites[C.triangles[C.strips * C.rows + C.first].sites[2]].left);
      else if (k < 0) text = WORDS.start(torus);
      else text = WORDS.step(Math.floor(k / 4) + 1, k % 4, torus);
      const html = '<b>' + text[0] + '</b> <span>' + text[1] + '</span>';
      if (this.said !== html) {
        this.said = html;
        this.ui.words.setAttribute('aria-live', this.playing ? 'off' : 'polite');
        this.ui.words.innerHTML = html;
      }
    }

    /* ---- mouse, touch and keyboard ---- */

    listen() {
      const el = this.el, canvas = this.canvas, find = q => el.querySelector(q);
      this.ui = { words: find('.dimers__words'), play: find('.dimers__play'), time: find('.dimers__time input'), views: [...el.querySelectorAll('.dimers__view button')] };
      const { play, time, views } = this.ui;
      play.addEventListener('click', () => { this.used = true; if (this.playing) this.pause(); else this.play(); });
      time.addEventListener('pointerdown', () => { this.used = true; if (this.playing) this.pause(); });
      time.addEventListener('input', () => { this.used = true; this.seek(+time.value); });
      time.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4 }[e.key];
        if (by) {                                        // in the last strip an arrow key moves on by one triangle
          const last = by > 0 ? this.tau >= this.steps : this.tau > this.steps;
          e.preventDefault(); this.used = true; this.seek(this.tau + (last && Math.abs(by) === 1 ? by * 4 / this.covering.rows : by));
        }
      });
      views.forEach(b => b.addEventListener('click', () => this.look(b.value)));

      const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      canvas.addEventListener('pointerdown', e => {
        if (e.button || e.ctrlKey || !e.isPrimary) return;
        const [x, y] = spot(e);
        this.grab = { x, y, x0: x, y0: y, time: e.timeStamp, moved: false, bend: this.bend, grip: this.grip(x, y) };
        this.drift = [0, 0];
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!e.isPrimary) return;
        if (this.grab && !e.buttons) release(e);         // let go where the page could not see it
        const [x, y] = spot(e), g = this.grab;
        if (!g) { this.pick(this.playing ? null : this.at(x, y)); canvas.style.cursor = this.marked ? 'pointer' : ''; return; }
        if (!g.moved && Math.hypot(x - g.x0, y - g.y0) < 5) return;
        if (!g.moved) { g.moved = true; this.used = true; this.pick(null); this.stop('spin'); if (this.settled) this.stop('yaw'); canvas.style.cursor = 'grabbing'; }
        if (g.bend !== this.bend) Object.assign(g, { bend: this.bend, grip: this.grip(x, y) });
        const dt = Math.max(e.timeStamp - g.time, 1), [spin, yaw] = g.grip.map(([a, b]) => a * (x - g.x) + b * (y - g.y));
        this.spin += spin;
        if (this.settled) this.yaw = this.bend ? this.yaw + yaw : clamp(this.yaw + yaw, -1.1, 1.1);
        this.drift = [spin, this.bend === 1 ? yaw : 0].map((v, i) => clamp(0.6 * this.drift[i] + 0.4 * v / dt, -0.025, 0.025));
        Object.assign(g, { x, y, time: e.timeStamp });
        this.paint();
      });
      const release = e => {
        if (!e.isPrimary) return;
        const g = this.grab;
        this.grab = null;
        if (!g) return;
        canvas.style.cursor = '';
        if (g.moved) { if (e.type !== 'pointerup' || e.timeStamp - g.time > 60 || calm.matches) this.drift = [0, 0]; this.last = 0; this.paint(); return; }
        if (e.type !== 'pointerup' || this.playing) return;
        const h = this.at(...spot(e));
        if (h) { this.used = true; if (e.pointerType === 'mouse') this.pick(h); this.flip(h); }
      };
      canvas.addEventListener('pointerup', release);
      canvas.addEventListener('pointercancel', release);
      canvas.addEventListener('pointerleave', () => { if (!this.grab) this.pick(null); });

      canvas.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key], C = this.covering;
        if (!move && e.key !== 'Enter' && e.key !== ' ') return;
        if (this.playing) { e.preventDefault(); return; }
        this.used = true;
        if (move) {
          e.preventDefault();
          const h = this.marked;
          let to = null;
          if (h) {
            const m = mod(h.m + move[0], C.strips + 1), row = h.row + move[1] + (move[0] ? (h.m % 2 ? -1 : 1) : 0), away = k => Math.abs(wrap(k.row - row, C.rows));
            to = C.hexagons.filter(k => k.m === m && this.ready(k)).reduce((a, b) => (a && away(a) <= away(b) ? a : b), null);
          } else { this.camera(); to = this.central(); }
          if (to) { this.pick(to); this.turn(to); }
        } else if (this.marked) { e.preventDefault(); this.pick(this.marked); this.flip(this.marked); }
      });
      canvas.addEventListener('blur', () => this.pick(null));
    }

    /* rolled up, and no change of shape is under way */
    get settled() { return this.roll === 1 && (this.bend === 0 || this.bend === 1) && !this.tweens.tilt; }

    /* how far a drag of one pixel at this place turns the shape: rows and yaw, each for a step to the right and for one down */
    grip(x, y) {
      this.camera();
      const { scale, turn } = this.cam;
      if (this.bend < 1) return [[0, 1 / scale], [0.004, 0]];
      // on the torus the surface comes along with the pointer, wherever it is taken; beside it, as in the middle
      const at = this.aim(x, y) || this.middle;
      const h = 0.05, spot = (du, ds) => this.flat(this.place(at[0] + du, at[1] + ds)), o = spot(0, 0);
      const [a, c] = spot(h, 0).map((v, i) => (v - o[i]) / h), [b, d] = spot(0, h).map((v, i) => (v - o[i]) / h);        // pixels per bond length along the ring and around the tube
      const soft = Math.pow(0.3 * scale, 2), aa = a * a + c * c + soft, bb = b * b + d * d + soft, ab = a * b + c * d, det = aa * bb - ab * ab;       // damped where the surface turns away
      return [[(aa * b - ab * a) / det, (aa * d - ab * c) / det], [-turn * (bb * a - ab * b) / det, -turn * (bb * c - ab * d) / det]];
    }

    /* bring a hexagon chosen with the arrow keys to the front */
    turn(h) {
      const [x, s] = this.off(h);
      if (Math.abs(s) > (this.bend ? 1.6 : 2.6)) this.tween('spin', this.spin - s + (this.bend ? 1 : 1.5) * Math.sign(s), 450);
      if (this.bend === 1 && Math.abs(x) > 3) this.tween('yaw', this.yaw + this.cam.turn * (x - 1.7 * Math.sign(x)), 450);
    }
  }

  document.querySelectorAll('[data-dimers]').forEach(el => new Stage(el));
})();
