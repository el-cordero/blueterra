// Small WebGL2 heightfield renderer shared by the blueterra and bluertopo
// home pages. No dependencies.

export async function loadGzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  // Some servers decompress .gz in transit.
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

// Vectors and matrices (column-major) -------------------------------------

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
export const norm = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export class Camera {
  constructor(fov = 38) {
    this.fov = fov;
    this.eye = [0, 0, 1];
    this.target = [0, 0, 0];
    // Shift of the picture centre, in half-screens (for text beside the model).
    this.shift = [0, 0];
  }
  update(aspect, near, far) {
    const f = 1 / Math.tan((this.fov * Math.PI) / 360);
    const fwd = norm(sub(this.target, this.eye));
    const right = norm(cross(fwd, [0, 1, 0]));
    const up = cross(right, fwd);
    Object.assign(this, { fwd, right, up, f, aspect });
    const e = this.eye;
    const d = (v) => v[0] * e[0] + v[1] * e[1] + v[2] * e[2];
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    const [sx, sy] = this.shift;
    const row0 = [...right.map((v) => (v * f) / aspect), (-d(right) * f) / aspect];
    const row1 = [...up.map((v) => v * f), -d(up) * f];
    const row3 = [...fwd, -d(fwd)];
    const row2 = row3.map((v, i) => -a * v + (i === 3 ? b : 0));
    const x = row0.map((v, i) => v + sx * row3[i]);
    const y = row1.map((v, i) => v + sy * row3[i]);
    this.matrix = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      this.matrix.set([x[i], y[i], row2[i], row3[i]], i * 4);
    }
    return this.matrix;
  }
  // Ray direction through a point in clip space.
  ray(nx, ny) {
    const x = ((nx - this.shift[0]) * this.aspect) / this.f;
    const y = (ny - this.shift[1]) / this.f;
    return norm(add(this.fwd, add(scale(this.right, x), scale(this.up, y))));
  }
  project(p) {
    const m = this.matrix;
    const q = [0, 1, 2, 3].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
    return { x: q[0] / q[3], y: q[1] / q[3], visible: q[3] > 0 };
  }
}

// GL helpers --------------------------------------------------------------

export function program(gl, vertex, fragment) {
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n${src}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(p, 0, "aGrid");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const { name, type } = gl.getActiveUniform(p, i);
    const at = gl.getUniformLocation(p, name);
    uniforms[name.replace("[0]", "")] = { at, type };
  }
  const set = (values) => {
    for (const [name, v] of Object.entries(values)) {
      const u = uniforms[name];
      if (!u) continue;
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.at, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.at, false, v); break;
        default: gl.uniform1i(u.at, v);
      }
    }
  };
  return { use: () => gl.useProgram(p), set };
}

export function texture(gl, unit, w, h, data, { internal, format, type, linear = true, mip = false }) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  const mag = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function rampTexture(gl, unit, ramps, width = 256) {
  const px = new Uint8Array(width * ramps.length * 4);
  ramps.forEach((stops, row) => {
    for (let i = 0; i < width; i++) {
      const t = (i / (width - 1)) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(t));
      const c = lerp3(rgb(stops[k]), rgb(stops[k + 1]), t - k);
      px.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], (row * width + i) * 4);
    }
  });
  return texture(gl, unit, width, ramps.length, px, {
    internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE,
  });
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// Heightfield -------------------------------------------------------------

// Row 0 is the northern edge. World axes: x east, y up, z south, centred on
// the grid; heights are multiplied by `zScale`.
export class Heightfield {
  constructor(gl, { cols, rows, cell, heights, zScale = 1, step = 1, mask = null }) {
    Object.assign(this, { gl, cols, rows, cell, heights, zScale, step });
    this.width = cols * cell;
    this.depth = rows * cell;

    texture(gl, 0, cols, rows, heights, {
      internal: gl.R32F, format: gl.RED, type: gl.FLOAT, linear: false,
    });
    const n = new Uint8Array(cols * rows * 4);
    const k = zScale / (2 * cell);
    for (let j = 0; j < rows; j++) {
      const up = Math.max(0, j - 1) * cols;
      const dn = Math.min(rows - 1, j + 1) * cols;
      const row = j * cols;
      for (let i = 0; i < cols; i++) {
        const l = Math.max(0, i - 1);
        const r = Math.min(cols - 1, i + 1);
        const dx = (heights[row + r] - heights[row + l]) * k;
        const dz = (heights[dn + i] - heights[up + i]) * k;
        const inv = 1 / Math.sqrt(dx * dx + dz * dz + 1);
        const o = (row + i) * 4;
        n[o] = 127.5 - dx * inv * 127.5;
        n[o + 1] = 127.5 - dz * inv * 127.5;
        n[o + 2] = inv * 255;
        n[o + 3] = mask ? mask[row + i] : 255;
      }
    }
    texture(gl, 1, cols, rows, n, {
      internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, mip: true,
    });

    const nx = Math.floor((cols - 1) / step) + 1;
    const ny = Math.floor((rows - 1) / step) + 1;
    const grid = new Uint16Array(nx * ny * 2);
    for (let j = 0, o = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) { grid[o++] = i * step; grid[o++] = j * step; }
    }
    const index = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0, o = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i;
        index.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], o);
        o += 6;
      }
    }
    this.count = index.length;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.UNSIGNED_SHORT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  static vertex = `
    in vec2 aGrid;
    uniform sampler2D uHeight;
    uniform mat4 uMatrix;
    uniform vec2 uCells;
    uniform float uCell, uZ;
    out vec3 vWorld;
    out vec2 vUV;
    void main() {
      float h = texelFetch(uHeight, ivec2(aGrid), 0).r;
      vUV = (aGrid + 0.5) / uCells;
      vWorld = vec3((aGrid.x + 0.5 - uCells.x * 0.5) * uCell, h * uZ,
                    (aGrid.y + 0.5 - uCells.y * 0.5) * uCell);
      gl_Position = uMatrix * vec4(vWorld, 1.0);
    }`;

  uniforms(matrix) {
    return {
      uHeight: 0, uNormal: 1, uMatrix: matrix, uCells: [this.cols, this.rows],
      uCell: this.cell, uZ: this.zScale,
    };
  }

  draw() {
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }

  // Height (map units) at a world x, z; NaN outside the grid.
  at(x, z) {
    const i = x / this.cell + this.cols / 2 - 0.5;
    const j = z / this.cell + this.rows / 2 - 0.5;
    if (i < 0 || j < 0 || i > this.cols - 1 || j > this.rows - 1) return NaN;
    const i0 = Math.min(this.cols - 2, Math.floor(i));
    const j0 = Math.min(this.rows - 2, Math.floor(j));
    const h = (a, b) => this.heights[(j0 + b) * this.cols + i0 + a];
    return lerp(lerp(h(0, 0), h(1, 0), i - i0), lerp(h(0, 1), h(1, 1), i - i0), j - j0);
  }

  // First point where a ray meets the surface, or null.
  hit(eye, dir, far, steps = 260) {
    let prev = null;
    for (let s = 1; s <= steps; s++) {
      const t = (far * s) / steps;
      const p = add(eye, scale(dir, t));
      const gap = p[1] - this.at(p[0], p[2]) * this.zScale;
      if (gap <= 0 && prev !== null) {
        let lo = prev, hi = t;
        for (let k = 0; k < 12; k++) {
          const mid = (lo + hi) / 2;
          const q = add(eye, scale(dir, mid));
          if (q[1] - this.at(q[0], q[2]) * this.zScale > 0) lo = mid; else hi = mid;
        }
        return add(eye, scale(dir, hi));
      }
      prev = Number.isNaN(gap) ? null : gap > 0 ? t : prev;
    }
    return null;
  }
}

// Page helpers ------------------------------------------------------------

export function fitCanvas(canvas, maxRatio = 2) {
  const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
  const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
  const changed = canvas.width !== w || canvas.height !== h;
  if (changed) { canvas.width = w; canvas.height = h; }
  return changed;
}

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Buttons with data-copy="#id" copy that element's text.
export function copyButtons(root = document) {
  root.querySelectorAll("[data-copy]").forEach((button) => {
    const label = button.textContent;
    button.addEventListener("click", async () => {
      await navigator.clipboard.writeText(document.querySelector(button.dataset.copy).textContent.trim());
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = label; }, 1600);
    });
  });
}
