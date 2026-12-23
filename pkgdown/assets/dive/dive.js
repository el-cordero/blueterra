// Home page: a dive down the Hole-in-the-Wall raster. Scroll position moves the
// camera; each stop repaints the wall with a blueterra result.
import {
  Camera, Heightfield, add, calm, clamp, copyButtons, fitCanvas, lerp, lerp3, loadGzip, norm,
  program, rampTexture, rgb, scale, smooth, sub, texture,
} from "../seafloor.js";

const base = new URL(".", import.meta.url);
const page = document.querySelector(".dive");
const canvas = document.getElementById("wall");
const probe = document.getElementById("probe");
const depthText = document.getElementById("depth");
const stops = [...page.querySelectorAll(".stop")];
const gaugeLinks = [...page.querySelectorAll(".gauge a")];

copyButtons();

// Camera at each stop: eye, target, paint (0 none, 1 slope, 2 BPI, 3 none),
// and how strongly the corridors and transects show.
const wide = [
  { eye: [315, -12, 440], target: [0, -138, 0], paint: 0, corridor: 0, transect: 0 },
  { eye: [250, -46, 395], target: [0, -138, 0], paint: 1, corridor: 0, transect: 0 },
  { eye: [-25, -74, 445], target: [0, -132, 0], paint: 2, corridor: 0, transect: 0 },
  { eye: [-130, -108, 455], target: [0, -132, 0], paint: 3, corridor: 1, transect: 0 },
  { eye: [215, -168, 445], target: [0, -140, 0], paint: 3, corridor: 0, transect: 1 },
  { eye: [-95, -236, 440], target: [0, -160, 0], paint: 1, corridor: 0, transect: 0 },
];

const surfaceShader = `
  in vec3 vWorld;
  in vec2 vUV;
  uniform sampler2D uNormal, uMetric, uCorridor, uRamp;
  uniform vec3 uEye, uTorch;
  uniform float uSweep, uFrom, uTo, uTorchOn, uCorridorOn, uCamDepth, uHaze;
  out vec4 color;

  vec3 water(float y, float depth) {
    vec3 a = mix(vec3(0.16, 0.66, 0.74), vec3(0.03, 0.27, 0.42), smoothstep(0.0, 90.0, depth));
    a = mix(a, vec3(0.010, 0.085, 0.175), smoothstep(70.0, 250.0, depth));
    return a * (1.0 + 0.55 * y);
  }
  vec4 paint(float kind, vec3 m) {
    if (kind < 0.5 || kind > 2.5) return vec4(0.0);
    float v = kind < 1.5 ? m.r : m.g;
    float strength = kind < 1.5 ? 1.0 : 0.35 + 0.65 * smoothstep(0.02, 0.2, abs(v - 0.5));
    return vec4(texture(uRamp, vec2(v, kind < 1.5 ? 0.25 : 0.75)).rgb, strength);
  }
  void main() {
    vec4 t = texture(uNormal, vUV);
    vec3 n = normalize(vec3(t.r * 2.0 - 1.0, t.b, t.g * 2.0 - 1.0));
    float depth = -vWorld.y;
    vec3 toEye = uEye - vWorld;
    float dist = length(toEye);
    toEye /= dist;

    // Sediment on ledges, darker rock on steep faces.
    float ledge = smoothstep(0.25, 0.85, n.y);
    vec3 rock = mix(vec3(0.36, 0.40, 0.38), vec3(0.86, 0.80, 0.64), ledge);

    // The wall is painted from the top down when a stop begins.
    vec3 m = texture(uMetric, vUV).rgb;
    float done = step(depth, uSweep);
    vec4 ink = mix(paint(uFrom, m), paint(uTo, m), done);
    vec3 albedo = mix(rock, ink.rgb, ink.a * 0.94);

    // Daylight from above, losing red first, then green, with depth.
    float sun = clamp(dot(n, normalize(vec3(-0.45, 0.72, 0.55))), 0.0, 1.0);
    float side = clamp(dot(n, normalize(vec3(0.75, 0.18, 0.62))), 0.0, 1.0);
    vec3 fade = exp(-depth * vec3(0.0200, 0.0062, 0.0042));
    vec3 lit = albedo * fade * (0.26 + 0.95 * sun + 0.46 * side);
    // Metric colours carry data, so they keep their hue at depth.
    lit = mix(lit, albedo * mix(vec3(1.0), vec3(0.80, 0.93, 1.0), smoothstep(20.0, 260.0, depth)) * (0.72 + 0.40 * sun + 0.22 * side), ink.a);

    // Dive light at the pointer: puts the lost colour back.
    float r = length(vWorld - uTorch);
    float beam = uTorchOn * exp(-r * r / 1500.0) * (0.35 + 0.65 * clamp(dot(n, toEye), 0.0, 1.0));
    lit += albedo * vec3(1.0, 0.94, 0.82) * beam * 0.95;

    // Isobaths every 10 m, heavier every 50 m.
    float w = fwidth(depth);
    float minor = 1.0 - smoothstep(0.0, 1.2, abs(fract(depth / 10.0 - 0.5) - 0.5) * 10.0 / w);
    float major = 1.0 - smoothstep(0.4, 1.8, abs(fract(depth / 50.0 - 0.5) - 0.5) * 50.0 / w);
    float quiet = 1.0 - smoothstep(1.5, 5.0, w);
    lit = mix(lit, lit * 0.62, minor * 0.45 * quiet);
    lit = mix(lit, lit * 0.45, major * 0.7 * quiet);

    // Isobath corridors.
    vec3 c = texture(uCorridor, vUV).rgb * uCorridorOn;
    float on = clamp(c.r + c.g + c.b, 0.0, 1.0);
    vec3 tint = (c.r * vec3(1.0, 0.86, 0.36) + c.g * vec3(1.0, 0.56, 0.33) + c.b * vec3(0.98, 0.36, 0.50)) / max(0.001, c.r + c.g + c.b);
    lit = mix(lit, tint * (0.62 + 0.5 * sun + 0.2 * side), on * 0.94);

    // Leading edge of the sweep.
    float edge = exp(-abs(depth - uSweep) * 0.42);
    lit += vec3(0.75, 0.97, 0.95) * edge * 0.75;

    // Water between the camera and the wall.
    float fog = 1.0 - exp(-max(0.0, dist - 90.0) * 0.00125);
    color = vec4(mix(lit, water(-toEye.y, uCamDepth), fog), 1.0);
  }`;

const waterVertex = `
  in vec2 aGrid;
  out vec2 vClip;
  void main() {
    vClip = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
    gl_Position = vec4(vClip, 0.9999, 1.0);
  }`;
const waterShader = `
  in vec2 vClip;
  uniform vec3 uFwd, uRight, uUp;
  uniform vec2 uLens, uShift;
  uniform float uCamDepth, uTime;
  out vec4 color;
  ${surfaceShader.match(/vec3 water[\s\S]*?\n  }/)[0]}
  void main() {
    vec3 d = normalize(uFwd + uRight * (vClip.x - uShift.x) * uLens.x + uUp * (vClip.y - uShift.y) * uLens.y);
    vec3 c = water(d.y, uCamDepth);
    // Shafts of light, gone by about 60 m.
    float a = vClip.x * 3.2 + vClip.y * 1.1;
    float shaft = sin(a * 2.1 + uTime * 0.11) * sin(a * 3.7 - uTime * 0.07 + 1.3);
    c += vec3(0.35, 0.55, 0.52) * max(0.0, shaft) * 0.20 * smoothstep(-0.5, 1.0, vClip.y) * exp(-uCamDepth / 28.0);
    color = vec4(c, 1.0);
  }`;

const lineVertex = `
  in vec3 aPos;
  in float aT;
  uniform mat4 uMatrix;
  out float vT;
  void main() { vT = aT; gl_Position = uMatrix * vec4(aPos, 1.0); gl_Position.z -= 0.0006 * gl_Position.w; }`;
const lineShader = `
  in float vT;
  uniform float uDraw;
  uniform vec3 uInk;
  out vec4 color;
  void main() { if (vT > uDraw) discard; color = vec4(uInk, 1.0); }`;

const snowVertex = `
  in vec3 aPos;
  uniform mat4 uMatrix;
  uniform vec3 uEye;
  uniform float uTime, uSize;
  out float vA;
  void main() {
    vec3 box = vec3(420.0, 260.0, 420.0);
    vec3 p = aPos * box + vec3(uTime * 0.8, -uTime * 2.2, uTime * 0.5);
    p = mod(p - uEye + box * 0.5, box) - box * 0.5 + uEye;
    gl_Position = uMatrix * vec4(p, 1.0);
    float d = gl_Position.w;
    vA = smoothstep(8.0, 40.0, d) * (1.0 - smoothstep(90.0, 230.0, d));
    gl_PointSize = clamp(uSize * 70.0 / d, 1.0, uSize * 2.6);
  }`;
const snowShader = `
  in float vA;
  uniform float uSnow;
  out vec4 color;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    color = vec4(vec3(0.82, 0.95, 0.95), (1.0 - smoothstep(0.1, 0.5, r)) * vA * uSnow);
  }`;

main().catch((error) => {
  console.warn("Wall model not shown:", error);
  page.classList.add("is-flat");
});

async function main() {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 is not available");
  const [meta, raw] = await Promise.all([
    fetch(new URL("wall.json", base)).then((r) => r.json()),
    loadGzip(new URL("wall.bin.gz", base)),
  ]);
  drawProfiles(meta);

  const [cols, rows] = meta.fine;
  const [mc, mr] = meta.coarse;
  const size = cols * rows;
  const z16 = new Uint16Array(raw, 0, size);
  const heights = new Float32Array(size);
  const span = meta.z.max - meta.z.min;
  for (let i = 0; i < size; i++) heights[i] = meta.z.min + (z16[i] / 65535) * span;
  const cells = mc * mr;
  const layer = (k) => new Uint8Array(raw, size * 2 + cells * k, cells);
  const [slope, bpi, vrm] = [layer(0), layer(1), layer(2)];
  const corridorId = new Uint8Array(raw, size * 2 + cells * 3, size);

  const wall = new Heightfield(gl, { cols, rows, cell: meta.size_m[0] / cols, heights });
  const metric = new Uint8Array(cells * 4);
  for (let i = 0; i < cells; i++) metric.set([slope[i], bpi[i], vrm[i], 255], i * 4);
  texture(gl, 2, mc, mr, metric, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE });
  const bands = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) if (corridorId[i]) bands[i * 4 + corridorId[i] - 1] = 255;
  texture(gl, 3, cols, rows, bands, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, mip: true });
  rampTexture(gl, 4, [
    ["#0b4a6b", "#1c8aa0", "#8ed0a4", "#fbe36b", "#ff9a3c", "#ff5a3c"],
    ["#4a2fb5", "#6d62d8", "#8fb6c9", "#d9dcc6", "#f0d489", "#ffb12e", "#ff7a1a"],
  ]);

  const surface = program(gl, Heightfield.vertex, surfaceShader);
  const water = program(gl, waterVertex, waterShader);

  // Transects as ribbons laid just off the wall.
  const line = program(gl, lineVertex.replace("in vec3 aPos;", "layout(location=0) in vec3 aPos;").replace("in float aT;", "layout(location=1) in float aT;"), lineShader);
  const ribbon = transectRibbon(gl, meta, wall);

  const snow = program(gl, snowVertex.replace("in vec3 aPos;", "layout(location=0) in vec3 aPos;"), snowShader);
  const flakes = 900;
  const snowVao = gl.createVertexArray();
  gl.bindVertexArray(snowVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: flakes * 3 }, Math.random), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const camera = new Camera(40);
  const still = calm();
  const state = {
    at: 0, stop: 0, depth: 12, from: 0, to: 0, sweep: 400, sweeping: false,
    torch: [0, -120, 0], torchOn: 0, torchGoal: 0, pointer: null, time: 0, draw: 0,
  };

  const narrow = () => window.innerWidth < 900;

  function scrollPosition() {
    const top = page.getBoundingClientRect().top;
    let at = 0;
    for (let i = 0; i < stops.length; i++) {
      const y = top + stops[i].offsetTop;
      const h = stops[i].offsetHeight;
      const p = clamp(-y / h, 0, 1);
      if (p > 0) at = i + p;
    }
    return Math.min(at, stops.length - 1);
  }

  function place() {
    const at = state.at;
    const i = Math.min(wide.length - 2, Math.floor(at));
    // Rest at each stop, travel between them.
    const t = narrow() ? smooth((at - i - 0.42) / 0.5) : smooth((at - i - 0.26) / 0.66);
    const a = wide[i], b = wide[i + 1];
    const eye = lerp3(a.eye, b.eye, t);
    const target = lerp3(a.target, b.target, t);
    state.depth = -eye[1];
    if (state.pointer && !narrow() && !still) {
      eye[0] += state.sway[0] * 14;
      eye[1] += state.sway[1] * 8;
    }
    // Pull back on tall screens so the wall still fits.
    const aspect = canvas.width / canvas.height;
    const pull = narrow() ? clamp(1.25 / aspect, 1, 2.1) : clamp(1.86 / aspect, 1.02, 1.8);
    camera.eye = add(target, scale(sub(eye, target), pull));
    camera.eye[1] = Math.min(camera.eye[1], -3);
    state.haze = 0.00115 / pull ** 1.6;
    camera.target = target;
    camera.shift = narrow() ? [0, 0.42] : [0.30, 0.02];
    camera.update(aspect, 5, 1600);
    state.corridor = lerp(a.corridor, b.corridor, smooth((t - 0.5) * 2 * (b.corridor ? 1 : 1) + (a.corridor ? 1 : 0)));
    state.draw = lerp(a.transect, b.transect, t);
    const stop = Math.round(at);
    if (stop !== state.stop) {
      state.stop = stop;
      const paint = wide[stop].paint;
      if (paint !== state.to) {
        state.from = state.sweep > 280 ? state.to : state.from;
        state.to = paint;
        state.sweep = still ? 400 : 10;
        state.sweeping = !still;
      }
      gaugeLinks.forEach((el, k) => {
        if (k === stop) el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current");
      });
    }
    depthText.textContent = Math.round(state.depth);
    page.style.setProperty("--dive", clamp(at / (stops.length - 1), 0, 1).toFixed(4));
  }

  function draw() {
    fitCanvas(canvas, narrow() ? 1.75 : 2);
    gl.viewport(0, 0, canvas.width, canvas.height);
    place();
    const camDepth = state.depth;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(wall.vao);
    water.use();
    water.set({
      uFwd: camera.fwd, uRight: camera.right, uUp: camera.up,
      uLens: [camera.aspect / camera.f, 1 / camera.f], uShift: camera.shift,
      uCamDepth: camDepth, uTime: state.time,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    surface.use();
    surface.set({
      ...wall.uniforms(camera.matrix), uMetric: 2, uCorridor: 3, uRamp: 4,
      uEye: camera.eye, uTorch: state.torch, uTorchOn: state.torchOn,
      uFrom: state.from, uTo: state.to, uSweep: state.sweep, uCorridorOn: state.corridor,
      uCamDepth: camDepth, uHaze: state.haze,
    });
    wall.draw();

    if (state.draw > 0.01) {
      line.use();
      line.set({ uMatrix: camera.matrix, uDraw: smooth((state.draw - 0.25) / 0.75) * 1.001, uInk: rgb("#ffe08a") });
      gl.bindVertexArray(ribbon.vao);
      gl.drawElements(gl.TRIANGLES, ribbon.count, gl.UNSIGNED_SHORT, 0);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    snow.use();
    snow.set({
      uMatrix: camera.matrix, uEye: camera.eye, uTime: state.time,
      uSize: canvas.width / canvas.clientWidth * 2.1, uSnow: 0.10 + 0.4 * smooth(camDepth / 160),
    });
    gl.bindVertexArray(snowVao);
    gl.drawArrays(gl.POINTS, 0, flakes);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  function readProbe() {
    if (!state.pointer) {
      // Nobody pointing: the light wanders across the wall once it gets dark.
      probe.hidden = true;
      const deep = smooth((state.depth - 90) / 60);
      const x = 70 * Math.sin(state.time * 0.23 + 1);
      const z = 45 + 70 * Math.sin(state.time * 0.17);
      if (state.torchOn < 0.05) state.torch = [x, wall.at(x, z), z];
      state.torch = lerp3(state.torch, [x, wall.at(x, z), z], 0.05);
      state.torchGoal = deep * 0.9;
      return;
    }
    const [nx, ny, px, py] = state.pointer;
    const hit = wall.hit(camera.eye, camera.ray(nx, ny), 900);
    if (!hit) { probe.hidden = true; state.torchGoal = 0; return; }
    state.torch = state.torchOn < 0.05 ? hit : lerp3(state.torch, hit, 0.35);
    state.torchGoal = 1;
    const i = clamp(Math.floor(((hit[0] + wall.width / 2) / wall.width) * mc), 0, mc - 1);
    const j = clamp(Math.floor(((hit[2] + wall.depth / 2) / wall.depth) * mr), 0, mr - 1);
    const k = j * mc + i;
    const s = Math.round((slope[k] / 255) * 90);
    const [lo, hi] = meta.ranges.bpi;
    const b = lo + (bpi[k] / 255) * (hi - lo);
    const sign = b < -0.05 ? "\u2212" : b > 0.05 ? "+" : "";
    probe.textContent = `${Math.round(-hit[1])} m deep\nslope ${s}°\nBPI ${sign}${Math.abs(b).toFixed(1)} m`;
    probe.hidden = false;
    const flip = px > window.innerWidth - 190;
    probe.style.transform = `translate(${flip ? px - 150 : px + 20}px, ${py + 16}px)`;
  }

  state.sway = [0, 0];
  if (window.matchMedia("(hover: hover)").matches) {
    window.addEventListener("pointermove", (e) => {
      const box = canvas.getBoundingClientRect();
      const inside = e.clientY > box.top && e.clientY < box.bottom && !e.target.closest(".stop > *, .gauge, .navbar, .bottom");
      const nx = ((e.clientX - box.left) / box.width) * 2 - 1;
      const ny = 1 - ((e.clientY - box.top) / box.height) * 2;
      state.pointer = inside ? [nx, ny, e.clientX - box.left, e.clientY - box.top] : null;
      state.goal = [nx, ny];
      wake();
    }, { passive: true });
    document.addEventListener("pointerleave", () => { state.pointer = null; wake(); });
  }

  let running = false;
  let visible = true;
  let last = 0;
  let rest = 0;
  function wake() { rest = 0; if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = scrollPosition();
    state.at = still ? goal : lerp(state.at, goal, 1 - Math.exp(-dt * 9));
    if (Math.abs(state.at - goal) < 0.0004) state.at = goal;
    if (!still) state.time += dt;
    if (state.sweeping) {
      state.sweep += dt * 230;
      if (state.sweep > 300) { state.sweep = 400; state.sweeping = false; state.from = state.to; }
    }
    if (state.goal) state.sway = [lerp(state.sway[0], state.goal[0], 0.06), lerp(state.sway[1], state.goal[1], 0.06)];
    readProbe();
    state.torchOn = lerp(state.torchOn, state.torchGoal, 0.14);
    draw();
    const settled = state.at === goal && !state.sweeping && Math.abs(state.torchOn - state.torchGoal) < 0.01;
    rest = settled ? rest + 1 : 0;
    // With reduced motion there is no drift, so stop drawing once settled.
    if (visible && !(still && rest > 30)) requestAnimationFrame(frame); else running = false;
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(page);
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  state.at = scrollPosition();
  place();
  page.classList.add("is-live");
  wake();
  // Used to render stills for the poster and for tests.
  window.dive = { state, draw, goto(at) { state.at = at; state.sweep = 400; state.sweeping = false; visible = false; place(); readProbe(); state.torchOn = state.torchGoal; state.from = state.to = wide[Math.round(at)].paint; state.sweep = 400; draw(); } };
}

function transectRibbon(gl, meta, wall) {
  const pos = [], index = [];
  const half = 0.9;
  for (const t of meta.transects) {
    const start = pos.length / 4;
    // Follow the display surface between samples so the line hugs the wall.
    const x = t.x[0] - meta.size_m[0] / 2;
    const z0 = t.y[0] - meta.size_m[1] / 2;
    const z1 = t.y[t.y.length - 1] - meta.size_m[1] / 2;
    const n = 420;
    for (let i = 0; i <= n; i++) {
      const z = lerp(z0, z1, i / n);
      const y = wall.at(clamp(x, -148, 148), clamp(z, -149, 149));
      const y2 = wall.at(clamp(x, -148, 148), clamp(z + 0.7, -149, 149));
      const out = norm([0, 0.7, y - y2]);
      for (const s of [-half, half]) pos.push(x + s, y + out[1] * 0.8, z + out[2] * 0.8, i / n);
      if (i < n) { const a = start + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: index.length };
}

function drawProfiles(meta) {
  const svg = document.getElementById("profile");
  const x0 = 46, y0 = 12, k = 200 / 280; // same scale on both axes
  const X = (d) => x0 + d * k * 1.0, Y = (z) => y0 - z * k;
  const make = (tag, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    if (text) el.textContent = text;
    svg.append(el);
  };
  for (const depth of [0, 50, 100, 150, 200, 250]) {
    make("line", { x1: x0, x2: X(300), y1: Y(-depth), y2: Y(-depth), class: "rule" });
    make("text", { x: x0 - 8, y: Y(-depth) + 4, "text-anchor": "end" }, String(depth));
  }
  meta.transects.forEach((t) => {
    make("polyline", { points: t.d.map((d, i) => `${X(d).toFixed(1)},${Y(t.z[i]).toFixed(1)}`).join(" ") });
  });
}
