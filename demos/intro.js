/*
 * Interactive figures for Chapter 1, Introduction.
 * Each demo looks for its own element id and does nothing if it is absent.
 */
(() => {
  const $ = (root, sel) => root.querySelector(sel);
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const pts = (list) => list.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");

  function slider(root, name, onChange, format = (v) => v) {
    const input = $(root, `input[name="${name}"]`);
    const out = input.parentElement.querySelector("output");
    const update = () => {
      if (out) out.textContent = format(Number(input.value));
      onChange();
    };
    input.addEventListener("input", update);
    return { input, value: () => Number(input.value), init: update };
  }

  /* ---------- 1. Seeing is inference: a checkerboard in shadow ---------- */
  function shadowIllusion() {
    const root = document.getElementById("shadow-sim");
    if (!root) return;
    const svg = $(root, "svg");
    const readout = $(root, ".sim__readout");
    const LIGHT = 210, DARK = 105;          // sRGB values; a shadow of 0.5 makes LIGHT * 0.5 = DARK
    const N = 6;
    const P = (u, v) => {
      const k = 1 / (1 + 0.09 * v);
      return [300 + (u - 3) * 78 * k, 345 - v * 44 * k];
    };
    const quad = (i, j) => [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];

    const defs = el("defs", {}, svg);
    const blur = el("filter", { id: "shadow-blur", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
    el("feGaussianBlur", { stdDeviation: 3.5 }, blur);
    const grad = el("linearGradient", { id: "cyl-grad" }, defs);
    el("stop", { offset: "0", "stop-color": "#6b5a24" }, grad);
    el("stop", { offset: "0.65", "stop-color": "#cdb46a" }, grad);
    el("stop", { offset: "1", "stop-color": "#e9d9a4" }, grad);

    // Board
    const board = el("g", {}, svg);
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const v = (i + j) % 2 === 0 ? LIGHT : DARK;
        el("polygon", { points: pts(quad(i, j)), fill: `rgb(${v},${v},${v})` }, board);
      }
    }

    // Shadow: a capsule cast away from the light, multiplied onto the board
    const C = [4.6, 4.6], r = 0.95, len = 4.2;
    const d = [-Math.SQRT1_2, -Math.SQRT1_2];
    const rot = (a) => [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
    const E = [C[0] + d[0] * len, C[1] + d[1] * len];
    const cap = [];
    for (let t = 0; t <= 16; t++) { const q = rot(-Math.PI / 2 + (t * Math.PI) / 16); cap.push(P(E[0] + r * q[0], E[1] + r * q[1])); }
    for (let t = 0; t <= 16; t++) { const q = rot(Math.PI / 2 + (t * Math.PI) / 16); cap.push(P(C[0] + r * q[0], C[1] + r * q[1])); }
    const shadow = el("polygon", { points: pts(cap), filter: "url(#shadow-blur)", style: "mix-blend-mode:multiply" }, svg);

    // Cylinder standing on the board
    const [bx, by] = P(C[0], C[1]);
    const k = 1 / (1 + 0.09 * C[1]);
    const rx = r * 78 * k, ry = rx * 0.32, h = 120 * k;
    el("path", { d: `M${bx - rx},${by - h} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${by - h} Z`, fill: "url(#cyl-grad)" }, svg);
    el("ellipse", { cx: bx, cy: by - h, rx, ry, fill: "#efe2b6" }, svg);

    // Labels
    const label = (i, j, t) => {
      const c = P(i + 0.5, j + 0.5);
      el("text", { x: c[0], y: c[1] + 7, class: "shadow-sim__tag" }, svg, t);
    };
    // Mask that hides everything except the two squares
    const frame = "M0,0 H600 V360 H0 Z ";
    const hole = (q) => "M" + q.map((p) => p.join(",")).join(" L") + " Z ";
    const mask = el("path", { d: frame + hole(quad(3, 3)) + hole(quad(1, 4)), "fill-rule": "evenodd", class: "shadow-sim__mask" }, svg);
    label(3, 3, "A");
    label(1, 4, "B");

    const S = slider(root, "s", draw, (v) => v.toFixed(2));
    function draw() {
      const s = S.value();
      const g = Math.round(255 * s);
      shadow.setAttribute("fill", `rgb(${g},${g},${g})`);
      const a = Math.round(LIGHT * s), b = DARK;
      readout.innerHTML = `Pixel value of A: <b>${a}</b> &nbsp;·&nbsp; pixel value of B: <b>${b}</b>` +
        (a === b ? " &nbsp;<span class=\"sim__tag\">identical</span>" : "");
    }
    const btn = $(root, "[data-action=isolate]");
    btn.addEventListener("click", () => {
      const on = !mask.classList.contains("is-on");
      mask.classList.toggle("is-on", on);
      btn.classList.toggle("is-on", on);
      btn.textContent = on ? "Show the scene" : "Hide everything else";
    });
    S.init();
  }

  /* ---------- 2. Generic and accidental views ---------- */
  function genericView() {
    const root = document.getElementById("generic-sim");
    if (!root) return;
    const svg = $(root, "svg");
    const readout = $(root, ".sim__readout");
    const DEG = Math.PI / 180;
    const light = (() => { const l = [0.45, 0.7, -0.55]; const n = Math.hypot(...l); return l.map((x) => x / n); })();

    // A box with half-sizes (a, b, c), rotated by yaw then pitch, drawn orthographically.
    function box(parent, a, b, c, yaw, pitch, cx, cy, scale, cls) {
      const V = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) V.push([sx * a, sy * b, sz * c]);
      const R = (p) => {
        let [x, y, z] = p;
        [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
        [y, z] = [y * Math.cos(pitch) + z * Math.sin(pitch), -y * Math.sin(pitch) + z * Math.cos(pitch)];
        return [x, y, z];
      };
      const W = V.map(R);
      const faces = [
        [[0, 1, 3, 2], [-1, 0, 0]], [[4, 6, 7, 5], [1, 0, 0]],
        [[0, 4, 5, 1], [0, -1, 0]], [[2, 3, 7, 6], [0, 1, 0]],
        [[0, 2, 6, 4], [0, 0, -1]], [[1, 5, 7, 3], [0, 0, 1]],
      ];
      let visible = 0;
      for (const [idx, n0] of faces) {
        const n = R(n0);
        if (n[2] > -1e-3) continue;           // camera looks along +z
        if (n[2] < -0.02) visible++;
        const shade = 0.42 + 0.58 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
        const c = Math.round(120 + 120 * shade), g = Math.round(100 + 110 * shade), bl = Math.round(40 + 70 * shade);
        el("polygon", {
          points: pts(idx.map((i) => [cx + W[i][0] * scale, cy - W[i][1] * scale])),
          fill: `rgb(${c},${g},${bl})`, class: cls,
        }, parent);
      }
      return visible;
    }

    const main = el("g", {}, svg);
    const side = el("g", {}, svg);
    const shapes = [
      { name: "Cube", dims: [1, 1, 1] },
      { name: "Thin tile", dims: [1, 1, 0.12] },
      { name: "Long bar", dims: [1, 1, 2.4] },
    ];
    el("text", { x: 470, y: 26, class: "gv-head" }, svg, "3D shapes that fit the image");
    const chips = shapes.map((s, i) => {
      const y = 78 + i * 88;
      box(side, s.dims[0] * 0.5, s.dims[1] * 0.5, s.dims[2] * 0.5, 35 * DEG, 25 * DEG, 405, y, 34, "gv-mini");
      el("text", { x: 455, y: y - 4, class: "gv-name" }, svg, s.name);
      return el("text", { x: 455, y: y + 16, class: "gv-chip" }, svg, "");
    });
    el("line", { x1: 350, y1: 20, x2: 350, y2: 290, class: "gv-rule" }, svg);

    const Y = slider(root, "yaw", draw, (v) => v + "°");
    const Pt = slider(root, "pitch", draw, (v) => v + "°");
    function draw() {
      main.innerHTML = "";
      const vis = box(main, 1, 1, 1, Y.value() * DEG, Pt.value() * DEG, 175, 155, 70, "gv-face");
      const accidental = vis <= 1;
      chips.forEach((c, i) => {
        const fits = accidental || i === 0;
        c.textContent = fits ? "fits" : "ruled out";
        c.setAttribute("class", "gv-chip " + (fits ? "gv-chip--yes" : "gv-chip--no"));
      });
      readout.innerHTML = accidental
        ? "<b>Accidental view.</b> Only one face shows. A cube, a thin tile and a long bar all project to this same square."
        : `<b>Generic view.</b> ${vis} faces meet at a corner, and their shapes reveal the depth. Only a cube explains this image.`;
    }
    $(root, "[data-action=align]").addEventListener("click", () => {
      const y0 = Y.value(), p0 = Pt.value(), t0 = performance.now();
      const step = (t) => {
        const a = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - a, 3);
        Y.input.value = Math.round(y0 * (1 - e)); Pt.input.value = Math.round(p0 * (1 - e));
        Y.init(); Pt.init();
        if (a < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    Y.init(); Pt.init();
  }

  /* ---------- 3. Marr's three levels ---------- */
  function marrLevels() {
    const root = document.getElementById("marr-sim");
    if (!root) return;
    const EX = {
      drone: [
        "Find a gap the drone can fly through, right now, with very little power. Only free space matters; naming the objects around it does not.",
        "The camera moves, so the gap and the background slide past at different speeds. A small neural network turns a few frames into a map of where the gap is.",
        "A network of about 200 KB running on a microcontroller-class chip on a palm-sized drone.",
      ],
      face: [
        "Decide whether the face in front of the phone belongs to its owner, and refuse a photo or a mask.",
        "Measure the face's 3D shape with a pattern of infrared dots, turn it into a short list of numbers, and compare that list with the one stored when the owner enrolled.",
        "An infrared projector and camera beside the screen, and a dedicated neural-network chip inside the phone.",
      ],
      bee: [
        "Land smoothly on a flower without knowing how far away it is.",
        "Keep the speed at which the flower's image expands constant. Because the image grows faster as the bee gets closer, holding it constant makes the bee slow down automatically.",
        "Two compound eyes and a brain of about a million neurons.",
      ],
    };
    const cards = root.querySelectorAll(".marr__card p");
    const set = (key) => {
      EX[key].forEach((t, i) => { cards[i].textContent = t; });
      root.querySelectorAll("[data-ex]").forEach((b) => b.classList.toggle("is-on", b.dataset.ex === key));
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ex]");
      if (b) set(b.dataset.ex);
    });
    set("drone");
  }

  shadowIllusion();
  genericView();
  marrLevels();
})();
