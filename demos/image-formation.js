/*
 * Interactive figures for Chapter 2, Image Formation.
 * Each demo looks for its own element id and does nothing if it is absent.
 * Everything runs in the reader's browser; nothing is uploaded.
 */
(() => {
  const MEDIA = "media/image-formation/";
  const $ = (root, sel) => root.querySelector(sel);

  // Bind a range input to its <output> and a callback.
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

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  // sRGB <-> linear lookup tables for physically sensible exposure math.
  const toLinear = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    toLinear[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  const toSRGB = (v) => {
    v = Math.min(1, Math.max(0, v));
    const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(c * 255);
  };

  function gaussian() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------- 0. From a bare sensor to a pinhole ---------- */
  async function opening() {
    const root = document.getElementById("opening-sim");
    if (!root) return;
    const svg = $(root, "svg");
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d");
    const readout = $(root, ".sim__readout");
    const ns = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs, parent = svg) => {
      const e = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      parent.appendChild(e);
      return e;
    };
    const SX = 34, BX = 180, CX = 326, MID = 130, TOP = 20, BOT = 240;   // scene, barrier, sensor
    const points = [[60, "#d9534f"], [130, "#3f9b5b"], [200, "#3b7dd8"]];
    const g = mk("g", {});

    let img = null, avg = "rgb(128,128,128)";
    try { img = await loadImage(MEDIA + "pinhole.jpg"); } catch { /* the diagram still works */ }
    canvas.width = 480; canvas.height = 320;
    if (img) {
      const t = document.createElement("canvas"); t.width = t.height = 1;
      const tc = t.getContext("2d"); tc.drawImage(img, 0, 0, 1, 1);
      const [r, gg, b] = tc.getImageData(0, 0, 1, 1).data;
      avg = `rgb(${r},${gg},${b})`;
    }

    const W = slider(root, "w", draw, (v) => (v >= 100 ? "no barrier" : v + "%"));
    function draw() {
      g.innerHTML = "";
      const frac = W.value() / 100;
      const open = frac >= 1;
      const half = open ? 200 : Math.max(1, frac * (BOT - TOP) / 2);
      const o1 = MID - half, o2 = MID + half;
      const toSensor = (py, oy) => py + ((oy - py) * (CX - SX)) / (BX - SX);

      // Light from each scene point through the opening
      for (const [py, color] of points) {
        let a = toSensor(py, o1), b = toSensor(py, o2);
        a = Math.max(TOP, Math.min(BOT, a)); b = Math.max(TOP, Math.min(BOT, b));
        const ya = open ? TOP : a, yb = open ? BOT : b;
        mk("polygon", { points: `${SX},${py} ${CX},${ya} ${CX},${yb}`, fill: color, "fill-opacity": 0.16 }, g);
        mk("line", { x1: CX + 6, y1: ya, x2: CX + 6, y2: yb, stroke: color, "stroke-width": 5, "stroke-opacity": 0.85, "stroke-linecap": "round" }, g);
        mk("circle", { cx: SX, cy: py, r: 7, fill: color }, g);
      }
      // Barrier and sensor
      if (!open) {
        mk("line", { x1: BX, y1: TOP - 8, x2: BX, y2: o1, class: "op-wall" }, g);
        mk("line", { x1: BX, y1: o2, x2: BX, y2: BOT + 8, class: "op-wall" }, g);
      }
      mk("line", { x1: CX, y1: TOP, x2: CX, y2: BOT, class: "op-sensor" }, g);
      const label = (x, y, t) => { const e = mk("text", { x, y, class: "op-cap" }, g); e.textContent = t; };
      label(SX, 254, "Scene");
      label(BX, 254, open ? "No barrier" : "Barrier");
      label(CX, 254, "Sensor");

      // The sensor image: flipped scene, blurred by the patch each point lights
      if (img) {
        const patch = Math.min(1, (2 * half) / (BOT - TOP));
        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (open) {
          ctx.fillStyle = avg; ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          const sigma = (patch * canvas.height) / 5;
          ctx.filter = `blur(${sigma.toFixed(1)}px)`;
          ctx.translate(canvas.width, canvas.height); ctx.rotate(Math.PI);
          const pad = sigma * 3;
          ctx.drawImage(img, -pad, -pad, canvas.width + 2 * pad, canvas.height + 2 * pad);
        }
        ctx.restore();
        const lightRel = open ? 100 : frac * 100;
        readout.innerHTML = open
          ? "Every sensor point sees the whole scene. The result is one average color: <b>no picture at all</b>."
          : `Each scene point lights <b>${(patch * 100).toFixed(0)}%</b> of the sensor's height. Light collected: <b>${lightRel.toFixed(0)}%</b> of the open sensor's.`;
      }
    }
    W.init();
  }

  /* ---------- 1. Pinhole projection ---------- */
  function pinhole() {
    const root = document.getElementById("pinhole-sim");
    if (!root) return;
    const svg = $(root, "svg");
    const ns = "http://www.w3.org/2000/svg";

    const cx = 336, cy = 150, half = 112;  // pinhole position, half-height of the camera box
    const pxPerM = 24, pxPerMM = 3.1;      // drawing scales

    const Z = slider(root, "Z", draw, (v) => v.toFixed(1) + " m");
    const H = slider(root, "H", draw, (v) => v.toFixed(1) + " m");
    const F = slider(root, "f", draw, (v) => v + " mm");

    function el(tag, attrs, parent, text) {
      const e = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text !== undefined) e.textContent = text;
      parent.appendChild(e);
      return e;
    }
    const line = (p, x1, y1, x2, y2, cls) => el("line", { x1, y1, x2, y2, class: cls }, p);
    const poly = (p, pts, cls) => el("polygon", { points: pts.map((q) => q.join(",")).join(" "), class: cls }, p);
    const text = (p, x, y, t, cls, anchor = "middle") =>
      el("text", { x, y, class: cls, "text-anchor": anchor }, p, t);

    // Arrow from (x, y0) to (x, y1) with a solid head at y1.
    function arrow(p, x, y0, y1, cls) {
      const d = Math.sign(y1 - y0) || -1, len = Math.abs(y1 - y0), hd = Math.min(11, len * 0.5);
      line(p, x, y0, x, y1 - d * hd * 0.6, cls);
      poly(p, [[x, y1], [x - 6, y1 - d * hd], [x + 6, y1 - d * hd]], cls + "-head");
    }
    // Engineering-style dimension line with end ticks and arrowheads.
    function dimH(p, x1, x2, y, label) {
      line(p, x1, y - 7, x1, y + 7, "pin-dim");
      line(p, x2, y - 7, x2, y + 7, "pin-dim");
      line(p, x1, y, x2, y, "pin-dim");
      if (x2 - x1 > 18) {
        poly(p, [[x1, y], [x1 + 7, y - 3.5], [x1 + 7, y + 3.5]], "pin-dim-head");
        poly(p, [[x2, y], [x2 - 7, y - 3.5], [x2 - 7, y + 3.5]], "pin-dim-head");
      }
      const t = text(p, (x1 + x2) / 2, y + 20, "", "pin-math");
      label(t);
    }
    function dimV(p, x, y1, y2, sym, side) {
      const a = Math.min(y1, y2), b = Math.max(y1, y2);
      line(p, x - 5, a, x + 5, a, "pin-dim");
      line(p, x - 5, b, x + 5, b, "pin-dim");
      line(p, x, a, x, b, "pin-dim");
      text(p, x + side * 10, (a + b) / 2 + 5, sym, "pin-math", side < 0 ? "end" : "start");
    }
    const mathLabel = (sym, val) => (t) => {
      el("tspan", { "font-style": "italic" }, t, sym);
      el("tspan", {}, t, " = " + val);
    };

    // Static defs: a clip path for everything inside the camera.
    const defs = el("defs", {}, svg);
    const clip = el("clipPath", { id: "pin-clip" }, defs);
    const clipRect = el("rect", {}, clip);
    const g = el("g", {}, svg);

    const eq = $(root, ".pin-readout__eq");
    const val = $(root, ".pin-readout__v b");
    const note = $(root, ".pin-readout__v small");

    function draw() {
      g.innerHTML = "";
      const z = Z.value(), h = H.value(), f = F.value();
      const ox = cx - z * pxPerM, oh = h * pxPerM;
      const ix = cx + f * pxPerMM;
      const ih = (oh * (ix - cx)) / (cx - ox);
      const top = cy - half, bot = cy + half;
      Object.entries({ x: cx, y: top, width: ix - cx, height: 2 * half }).forEach(([k, v]) => clipRect.setAttribute(k, v));

      // Camera body
      el("rect", { x: cx, y: top, width: ix - cx, height: 2 * half, rx: 6, class: "pin-body" }, g);

      // Optical axis
      line(g, ox - 20, cy, ix + 24, cy, "pin-axis");

      // Similar triangles
      poly(g, [[ox, cy], [ox, cy - oh], [cx, cy]], "pin-tri pin-tri--obj");
      const inside = el("g", { "clip-path": "url(#pin-clip)" }, g);
      poly(inside, [[cx, cy], [ix, cy], [ix, cy + ih]], "pin-tri pin-tri--img");

      // Chief ray from the top of the object through the pinhole
      line(g, ox, cy - oh, cx, cy, "pin-ray");
      line(inside, cx, cy, ix, cy + ih, "pin-ray");

      // Front wall with the pinhole, and the image plane
      line(g, cx, top - 6, cx, cy - 4, "pin-wall");
      line(g, cx, cy + 4, cx, bot + 6, "pin-wall");
      line(g, ix, top, ix, bot, "pin-plane");
      el("circle", { cx, cy, r: 2.6, class: "pin-hole" }, g);

      // Object and its inverted image
      arrow(g, ox, cy, cy - oh, "pin-obj");
      const clipped = ih > half - 2;
      arrow(inside, ix, cy, cy + Math.min(ih, half - 2), "pin-img");

      // Captions
      text(g, ox, cy - oh - 14, "Object", "pin-cap");
      text(g, cx, top - 14, "Pinhole", "pin-cap");
      text(g, ix, top - 14, "Image plane", "pin-cap");

      // Dimensions
      dimH(g, ox, cx, bot + 26, mathLabel("Z", z.toFixed(1) + " m"));
      dimH(g, cx, ix, bot + 26, mathLabel("f", f + " mm"));
      dimV(g, ox - 16, cy, cy - oh, "H", -1);
      if (!clipped) dimV(g, ix + 16, cy, cy + ih, "h", 1);

      const imgMM = (f * h) / z;
      eq.innerHTML =
        `<i>h</i> = <i>f</i>&#8202;<i>H</i> / <i>Z</i> = ${f} mm × ${h.toFixed(1)} m / ${z.toFixed(1)} m`;
      val.textContent = imgMM.toFixed(1) + " mm";
      note.textContent = clipped ? "inverted, larger than the image plane" : "inverted";
    }

    $(root, "[data-action=double]").addEventListener("click", () => {
      // Scale both by the same factor so the image stays exactly the same.
      const k = Math.min(2, Number(Z.input.max) / Z.value(), Number(H.input.max) / H.value());
      Z.input.value = Z.value() * k;
      H.input.value = H.value() * k;
      Z.init(); H.init();
    });

    Z.init(); H.init(); F.init();
  }

  /* ---------- 2. Focal length and field of view ---------- */
  async function zoom() {
    const root = document.getElementById("fov-sim");
    if (!root) return;
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d");
    const readout = $(root, ".sim__readout");
    let img;
    try { img = await loadImage(MEDIA + "pinhole.jpg"); } catch { return; }
    canvas.width = img.width; canvas.height = img.height;
    const base = 50; // the render's focal length in mm
    const F = slider(root, "f", draw, (v) => v + " mm");
    function draw() {
      const f = F.value();
      const s = base / f;
      const w = img.width * s, h = img.height * s;
      ctx.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
      const fov = (2 * Math.atan(36 / (2 * f)) * 180) / Math.PI;
      readout.innerHTML = `Horizontal field of view on a 36 mm wide sensor: <b>${fov.toFixed(1)}°</b>`;
    }
    F.init();
  }

  /* ---------- 3. Pinhole size trade-off ---------- */
  function pinholeSize() {
    const root = document.getElementById("aperture-sim");
    if (!root) return;
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d");
    const W = (canvas.width = 480), H = (canvas.height = 240);
    // A test chart: bars and text-like blocks
    const src = document.createElement("canvas");
    src.width = W; src.height = H;
    const s = src.getContext("2d");
    s.fillStyle = "#f2efe3"; s.fillRect(0, 0, W, H);
    s.fillStyle = "#1d1e00";
    for (let i = 0; i < 12; i++) s.fillRect(20 + i * 18, 30, 7 + (i % 3), 180);
    s.font = "bold 44px sans-serif"; s.fillText("PRAISe", 260, 110);
    s.font = "20px serif"; s.fillText("pinhole camera", 262, 150);
    s.beginPath(); s.arc(380, 195, 26, 0, Math.PI * 2); s.lineWidth = 3; s.stroke();
    const base = s.getImageData(0, 0, W, H);
    const readout = $(root, ".sim__readout");

    const D = slider(root, "d", draw, (v) => v.toFixed(1) + " mm");
    function draw() {
      const d = D.value();
      const r = Math.round(d * 3); // blur radius grows with hole size
      const bright = Math.min(2.5, (d / 1.0) ** 2 * 0.6); // light grows with area
      ctx.filter = `blur(${r}px) brightness(${bright})`;
      ctx.putImageData(base, 0, 0);
      ctx.drawImage(src, 0, 0);
      ctx.filter = "none";
      readout.innerHTML = d < 0.6
        ? "Sharp, but very little light reaches the sensor."
        : d > 2
          ? "Plenty of light, but every point spreads into a blur."
          : "A compromise: some blur, some light. A lens removes this trade-off.";
    }
    D.init();
  }

  /* ---------- 4. Depth of field explorer (Blender renders) ---------- */
  function depthOfField() {
    const root = document.getElementById("dof-sim");
    if (!root) return;
    const img = $(root, "img");
    const stops = ["1.4", "2.8", "5.6", "11", "22"];
    let focus = "mid";
    const N = slider(root, "n", show, (v) => "f/" + stops[v]);
    root.querySelectorAll("[data-focus]").forEach((b) =>
      b.addEventListener("click", () => {
        focus = b.dataset.focus;
        root.querySelectorAll("[data-focus]").forEach((x) => x.classList.toggle("is-on", x === b));
        show();
      })
    );
    // Preload all frames so the slider feels instant.
    ["near", "mid", "far"].forEach((f) => stops.forEach((n) => { new Image().src = `${MEDIA}dof_${f}_f${n}.jpg`; }));
    function show() {
      img.src = `${MEDIA}dof_${focus}_f${stops[N.value()]}.jpg`;
    }
    N.init();
  }

  /* ---------- 5. Exposure triangle ---------- */
  async function exposure() {
    const root = document.getElementById("exposure-sim");
    if (!root) return;
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const readout = $(root, ".sim__readout");
    let img;
    try { img = await loadImage(MEDIA + "pinhole.jpg"); } catch { return; }
    const W = (canvas.width = 640), H = (canvas.height = Math.round((640 * img.height) / img.width));
    ctx.drawImage(img, 0, 0, W, H);
    const src = ctx.getImageData(0, 0, W, H);
    const lin = new Float32Array(W * H * 3);
    for (let i = 0, j = 0; i < src.data.length; i += 4, j += 3) {
      lin[j] = toLinear[src.data[i]]; lin[j + 1] = toLinear[src.data[i + 1]]; lin[j + 2] = toLinear[src.data[i + 2]];
    }
    const shutters = [1 / 4000, 1 / 1000, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 4];
    const shutterText = ["1/4000", "1/1000", "1/250", "1/125", "1/60", "1/30", "1/15", "1/4"];
    const apertures = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
    const isos = [100, 200, 400, 800, 1600, 3200, 6400, 12800];

    const T = slider(root, "t", draw, (v) => shutterText[v] + " s");
    const A = slider(root, "a", draw, (v) => "f/" + apertures[v]);
    const I = slider(root, "iso", draw, (v) => "ISO " + isos[v]);

    let pending = false;
    function draw() {
      if (pending) return;
      pending = true;
      setTimeout(() => { pending = false; render(); }, 0);
    }

    function render() {
      const t = shutters[T.value()], N = apertures[A.value()], iso = isos[I.value()];
      // Reference exposure: 1/125 s, f/4, ISO 100
      const gain = (t / (1 / 125)) * (4 / N) ** 2 * (iso / 100);
      const stops = Math.log2(gain);
      const noise = 0.006 * Math.sqrt(iso / 100);     // read and shot noise grow with gain
      const blur = Math.min(40, Math.round(t * 600)); // something in the scene moves sideways

      const out = ctx.createImageData(W, H);
      const d = out.data;
      // Smooth sideways motion blur: average over [x, x + blur] with prefix sums.
      const cum = new Float32Array((W + 1) * 3);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const j = (y * W + x) * 3, k = (x + 1) * 3;
          cum[k] = cum[k - 3] + lin[j]; cum[k + 1] = cum[k - 2] + lin[j + 1]; cum[k + 2] = cum[k - 1] + lin[j + 2];
        }
        for (let x = 0; x < W; x++) {
          const x2 = Math.min(W, x + blur + 1), n = x2 - x;
          const r = (cum[x2 * 3] - cum[x * 3]) / n;
          const g = (cum[x2 * 3 + 1] - cum[x * 3 + 1]) / n;
          const b = (cum[x2 * 3 + 2] - cum[x * 3 + 2]) / n;
          const i = (y * W + x) * 4;
          d[i] = toSRGB(r * gain + noise * gaussian());
          d[i + 1] = toSRGB(g * gain + noise * gaussian());
          d[i + 2] = toSRGB(b * gain + noise * gaussian());
          d[i + 3] = 255;
        }
      }      ctx.putImageData(out, 0, 0);
      const verdict = stops > 1.5 ? "Overexposed: highlights are clipped to white."
        : stops < -1.5 ? "Underexposed: dark and noisy once brightened."
        : "Well exposed.";
      readout.innerHTML = `Exposure ${stops >= 0 ? "+" : ""}${stops.toFixed(1)} stops relative to 1/125 s, f/4, ISO 100. <b>${verdict}</b>`;
    }
    T.init(); A.init(); I.init();
  }

  /* ---------- 6. Bayer mosaic ---------- */
  async function bayer() {
    const root = document.getElementById("bayer-sim");
    if (!root) return;
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d");
    let img;
    try { img = await loadImage(MEDIA + "pinhole.jpg"); } catch { return; }
    const w = 64, h = 36, S = 10;
    canvas.width = w * S; canvas.height = h * S;
    const tmp = document.createElement("canvas");
    tmp.width = w; tmp.height = h;
    const t = tmp.getContext("2d");
    // A crop with fine detail from the middle of the render
    t.drawImage(img, img.width * 0.42, img.height * 0.42, img.width * 0.16, img.height * 0.16, 0, 0, w, h);
    const rgb = t.getImageData(0, 0, w, h).data;
    // RGGB pattern: which channel each photosite records
    const chan = (x, y) => (y % 2 === 0 ? (x % 2 === 0 ? 0 : 1) : (x % 2 === 0 ? 1 : 2));
    const mosaic = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mosaic[y * w + x] = rgb[(y * w + x) * 4 + chan(x, y)];

    function demosaic() {
      const out = new Uint8ClampedArray(w * h * 3);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const sum = [0, 0, 0], cnt = [0, 0, 0];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const c = chan(xx, yy);
          sum[c] += mosaic[yy * w + xx]; cnt[c]++;
        }
        for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = sum[c] / Math.max(1, cnt[c]);
      }
      return out;
    }
    const demo = demosaic();

    function draw(mode) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r, g, b;
        const k = y * w + x;
        if (mode === "raw") {
          const v = mosaic[k], c = chan(x, y);
          r = c === 0 ? v : 0; g = c === 1 ? v : 0; b = c === 2 ? v : 0;
        } else if (mode === "gray") {
          r = g = b = mosaic[k];
        } else if (mode === "demosaic") {
          r = demo[k * 3]; g = demo[k * 3 + 1]; b = demo[k * 3 + 2];
        } else {
          r = rgb[k * 4]; g = rgb[k * 4 + 1]; b = rgb[k * 4 + 2];
        }
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * S, y * S, S, S);
      }
      root.querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("is-on", x.dataset.mode === mode));
    }
    root.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => draw(b.dataset.mode)));
    draw("gray");
  }

  /* ---------- 7. Rolling versus global shutter ---------- */
  function rolling() {
    const root = document.getElementById("rolling-sim");
    if (!root) return;
    const [live, shot] = root.querySelectorAll("canvas");
    const S = 220;
    [live, shot].forEach((c) => { c.width = S; c.height = S; });
    const lctx = live.getContext("2d"), sctx = shot.getContext("2d");
    const Rps = slider(root, "rps", () => {}, (v) => v + " rev/s");
    const Ro = slider(root, "readout", () => {}, (v) => v + " ms");
    let global = false;
    $(root, "[data-action=global]").addEventListener("click", (e) => {
      global = !global;
      e.target.textContent = global ? "Global shutter: on" : "Global shutter: off";
      e.target.classList.toggle("is-on", global);
    });

    // Is pixel (x, y) on a blade when the propeller is at angle a?
    function onBlade(x, y, a) {
      const dx = x - S / 2, dy = y - S / 2;
      if (dx * dx + dy * dy < 100) return true; // hub
      // Into the propeller's frame; the two blades are ellipses along u.
      const u = dx * Math.cos(a) + dy * Math.sin(a);
      const v = -dx * Math.sin(a) + dy * Math.cos(a);
      const p = (Math.abs(u) - S * 0.22) / (S * 0.23), q = v / (S * 0.05);
      return p * p + q * q <= 1;
    }
    const img = sctx.createImageData(S, S);
    let start = performance.now();
    function frame(now) {
      const t = (now - start) / 1000;
      const w = Rps.value() * 2 * Math.PI / 30; // shown 30x slower than real time
      const a = w * t;
      // live view
      lctx.fillStyle = "#111"; lctx.fillRect(0, 0, S, S);
      lctx.save(); lctx.translate(S / 2, S / 2); lctx.rotate(a);
      lctx.fillStyle = "#cfb97d";
      for (let k = 0; k < 2; k++) {
        lctx.rotate(Math.PI);
        lctx.beginPath(); lctx.ellipse(S * 0.22, 0, S * 0.23, S * 0.05, 0, 0, Math.PI * 2); lctx.fill();
      }
      lctx.beginPath(); lctx.arc(0, 0, 10, 0, Math.PI * 2); lctx.fill();
      lctx.restore();

      // captured frame: each row is read at a slightly later time
      const readout = Ro.value() / 1000;
      const wReal = Rps.value() * 2 * Math.PI;
      const d = img.data;
      for (let y = 0; y < S; y++) {
        const ay = global ? a : a + wReal * readout * (y / S);
        for (let x = 0; x < S; x++) {
          const i = (y * S + x) * 4;
          const on = onBlade(x, y, ay);
          d[i] = on ? 207 : 17; d[i + 1] = on ? 185 : 17; d[i + 2] = on ? 125 : 17; d[i + 3] = 255;
        }
      }
      sctx.putImageData(img, 0, 0);
      requestAnimationFrame(frame);
    }
    Rps.init(); Ro.init();
    // Only animate while visible, to save battery.
    let running = false;
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) { running = true; start = performance.now(); requestAnimationFrame(frame); }
    }).observe(root);
  }

  /* ---------- 8. Chromatic aberration ---------- */
  async function chromatic() {
    const root = document.getElementById("chroma-sim");
    if (!root) return;
    const canvas = $(root, "canvas");
    const ctx = canvas.getContext("2d");
    let img;
    try { img = await loadImage(MEDIA + "pinhole.jpg"); } catch { return; }
    const W = (canvas.width = 640), H = (canvas.height = Math.round((640 * img.height) / img.width));
    ctx.drawImage(img, 0, 0, W, H);
    const src = ctx.getImageData(0, 0, W, H).data;
    const K = slider(root, "k", draw, (v) => v.toFixed(1) + " %");
    function draw() {
      const k = K.value() / 100;
      const out = ctx.createImageData(W, H);
      const d = out.data;
      const cx = W / 2, cy = H / 2;
      const sample = (x, y, c) => {
        const xi = Math.min(W - 1, Math.max(0, Math.round(x)));
        const yi = Math.min(H - 1, Math.max(0, Math.round(y)));
        return src[(yi * W + xi) * 4 + c];
      };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        // red focuses slightly larger, blue slightly smaller than green
        d[i] = sample(cx + (x - cx) / (1 + k), cy + (y - cy) / (1 + k), 0);
        d[i + 1] = src[i + 1];
        d[i + 2] = sample(cx + (x - cx) / (1 - k), cy + (y - cy) / (1 - k), 2);
        d[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    }
    K.init();
  }

  /* ---------- 9. Webcam color channels ---------- */
  function channels() {
    const root = document.getElementById("channels-demo");
    if (!root) return;
    const video = $(root, "video");
    const canvases = root.querySelectorAll("canvas");
    const button = $(root, "button");
    const status = $(root, ".sim__readout");
    let stream = null, running = false;
    const work = document.createElement("canvas");
    const wctx = work.getContext("2d", { willReadFrequently: true });

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
      } catch (e) {
        status.textContent = "Camera not available: " + e.message;
        return;
      }
      video.srcObject = stream;
      await video.play();
      const W = video.videoWidth, H = video.videoHeight;
      work.width = W; work.height = H;
      canvases.forEach((c) => { c.width = W; c.height = H; });
      running = true;
      button.textContent = "Stop camera";
      status.textContent = "Running on your device. Nothing is uploaded.";
      const loop = () => {
        if (!running) return;
        wctx.drawImage(video, 0, 0, W, H);
        const frame = wctx.getImageData(0, 0, W, H);
        canvases.forEach((c, ch) => {
          const out = new ImageData(W, H);
          for (let i = 0; i < frame.data.length; i += 4) {
            const v = frame.data[i + ch];
            out.data[i] = out.data[i + 1] = out.data[i + 2] = v; out.data[i + 3] = 255;
          }
          c.getContext("2d").putImageData(out, 0, 0);
        });
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      stream?.getTracks().forEach((t) => t.stop());
      button.textContent = "Start camera";
      status.textContent = "Camera stopped.";
    }
    button.addEventListener("click", () => (running ? stop() : start()));
  }

  /* ---------- Sensor stack: a Bayer color filter array over the photosites ---------- */
  function sensorFigure() {
    const svg = document.getElementById("sensor-fig");
    if (!svg) return;
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs, parent, text) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text !== undefined) e.textContent = text;
      parent.appendChild(e);
      return e;
    };
    const P = (pts) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    const COL = { R: ["#e0574f", "#b13e37", "#8e302a"], G: ["#5cbf62", "#3f9446", "#317337"], B: ["#4a7fe0", "#3361b5", "#284c8f"] };
    const colorAt = (i, j) => (i % 2 === 0 && j % 2 === 0 ? "R" : i % 2 === 1 && j % 2 === 1 ? "B" : "G");

    // Isometric stack on the left
    const N = 6, cw = 27, ch = 15.5, x0 = 200, y0 = 58;
    const Q = (u, v, z) => [x0 + (u - v) * cw, y0 + (u + v) * ch - z];
    const left = mk("g", {}, svg);
    const T = 16;                                     // sensor slab thickness
    mk("polygon", { points: P([Q(N, 0, 0), Q(N, N, 0), Q(N, N, -T), Q(N, 0, -T)]), class: "sf-slab sf-slab--r" }, left);
    mk("polygon", { points: P([Q(0, N, 0), Q(N, N, 0), Q(N, N, -T), Q(0, N, -T)]), class: "sf-slab sf-slab--l" }, left);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const g = 0.06;
      mk("polygon", { points: P([Q(i + g, j + g, 0), Q(i + 1 - g, j + g, 0), Q(i + 1 - g, j + 1 - g, 0), Q(i + g, j + 1 - g, 0)]), class: "sf-site" }, left);
    }
    const Z = 34, H = 9;                              // filter height above the sensor, filter thickness
    const PIX = [2, 2];
    // One color pixel: a 2 x 2 RGGB tile (one red, two green, one blue) and its four photosites
    {
      const [i, j] = PIX;
      const px = mk("g", { class: "sf-pixel" }, left);
      const corners = [[i, j], [i + 2, j], [i + 2, j + 2], [i, j + 2]];
      corners.forEach(([u, v]) => {
        const a = Q(u, v, Z - H), b = Q(u, v, 0);
        mk("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "sf-pixel__drop" }, px);
      });
      mk("polygon", { points: P(corners.map(([u, v]) => Q(u, v, 0))), class: "sf-pixel__site" }, px);
    }
    const tiles = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i + j < 7) tiles.push([i, j]);
    tiles.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    tiles.forEach(([i, j], k) => {
      const c = COL[colorAt(i, j)];
      const g = mk("g", { class: "sf-tile", style: `--i:${i + j}` }, left);
      mk("polygon", { points: P([Q(i + 1, j, Z), Q(i + 1, j + 1, Z), Q(i + 1, j + 1, Z - H), Q(i + 1, j, Z - H)]), fill: c[1] }, g);
      mk("polygon", { points: P([Q(i, j + 1, Z), Q(i + 1, j + 1, Z), Q(i + 1, j + 1, Z - H), Q(i, j + 1, Z - H)]), fill: c[2] }, g);
      mk("polygon", { points: P([Q(i, j, Z), Q(i + 1, j, Z), Q(i + 1, j + 1, Z), Q(i, j + 1, Z)]), fill: c[0], class: "sf-top" }, g);
    });
    {
      const [i, j] = PIX;
      const px = mk("g", { class: "sf-pixel" }, left);
      mk("polygon", { points: P([Q(i, j, Z), Q(i + 2, j, Z), Q(i + 2, j + 2, Z), Q(i, j + 2, Z)]), class: "sf-pixel__tile" }, px);
    }
    // Leader labels
    const lab = (from, to, text, anchor) => {
      mk("line", { x1: from[0], y1: from[1], x2: to[0], y2: to[1], class: "sf-lead" }, left);
      mk("circle", { cx: from[0], cy: from[1], r: 2.6, class: "sf-dot" }, left);
      mk("text", { x: to[0] + (anchor === "end" ? -6 : 6), y: to[1] + 4, class: "sf-label", "text-anchor": anchor }, left, text);
    };
    lab(Q(1.5, 0.5, Z), [290, 22], "Color filter array", "start");
    lab(Q(5.4, 4.5, 0), [366, 222], "Photosites", "start");
    lab(Q(0.2, 5.6, -T / 2), [40, 262], "Silicon sensor", "start");
    lab(Q(4, 3, Z - H / 2), [372, 96], "One color pixel", "start");

    // Right: what each filter lets through
    const right = mk("g", {}, svg);
    const rows = [[60, "Light"], [128, "Filter"], [170, "Photosite"], [258, "Recorded"]];
    rows.forEach(([y, t]) => mk("text", { x: 528, y, class: "sf-row", "text-anchor": "end" }, right, t));
    ["R", "G", "B"].forEach((k, n) => {
      const cx = 570 + n * 82, c = COL[k];
      const xs = [cx - 14, cx, cx + 14], cols = [COL.R[0], COL.G[0], COL.B[0]];
      xs.forEach((x, m) => {
        const pass = ["R", "G", "B"][m] === k;
        mk("line", { x1: x, y1: 34, x2: x, y2: pass ? 176 : 117, stroke: cols[m], class: "sf-ray" + (pass ? "" : " sf-ray--blocked") }, right);
        if (pass) mk("polygon", { points: P([[x - 4, 170], [x + 4, 170], [x, 178]]), fill: cols[m] }, right);
        else mk("path", { d: `M${x - 4},${110} l8,8 M${x + 4},${110} l-8,8`, stroke: cols[m], class: "sf-x" }, right);
      });
      mk("rect", { x: cx - 30, y: 120, width: 60, height: 13, rx: 2, fill: c[0] }, right);
      mk("rect", { x: cx - 30, y: 136, width: 60, height: 46, rx: 2, class: "sf-well" }, right);
      // Recorded 4x4 pattern
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
        const on = colorAt(b, a) === k;
        mk("rect", { x: cx - 28 + a * 14, y: 212 + b * 14, width: 13, height: 13, rx: 1.5, fill: on ? c[0] : "none", class: "sf-cell" }, right);
      }
    });

    // Drop the filter tiles in once when the figure scrolls into view
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
      svg.classList.add("sf-anim");
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { svg.classList.add("is-in"); io.disconnect(); }
      }, { threshold: 0.4 });
      io.observe(svg);
    }
  }

  function init() {
    opening(); pinhole(); zoom(); pinholeSize(); depthOfField(); exposure(); sensorFigure(); bayer(); rolling(); chromatic(); channels();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
