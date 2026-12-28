// Mesin 3D mini (WebGL tanpa library): balok, bola, tabung, kerucut, dengan cahaya dan kabut.
const VS = `attribute vec3 p, n, q; uniform mat4 vp; uniform vec3 at, size, color, sun, amb; uniform mediump vec3 eye; uniform mediump float glow; uniform mat3 r; varying vec3 c, w;
void main() {
  vec3 world = r * (p * size) + at, normal = normalize(r * (n / max(size, vec3(.001))));
  float d = max(dot(normal, normalize(vec3(.45, .8, .4))), 0.);
  vec3 lit = color * q * (amb * (.82 + .18 * normal.y) + sun * d);
  lit += sun * .12 * pow(1. - abs(dot(normal, normalize(eye - world))), 3.);
  c = mix(lit, color * q, glow); w = world;
  gl_Position = vp * vec4(world, 1.); }`;
const FS = 'precision mediump float; uniform vec3 eye, fog; uniform float glow; varying vec3 c, w; void main() { gl_FragColor = vec4(mix(c, fog, smoothstep(24., 62., distance(w, eye)) * (1. - glow * .75)), 1.); }';

export const CUBE = 0, BALL = 1, TUBE = 2, CONE = 3;

function shapes(LON = 14, LAT = 9) {
  const list = [[], [], [], []];
  const push = (s, p, n) => list[s].push(...p, ...n);
  for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) push(CUBE, n.map((x, i) => (x + a * u[i] + b * v[i]) / 2), n);
  }
  const TAU = Math.PI * 2;
  const ball = (i, j) => {
    const a = (i / LON) * TAU, b = (j / LAT) * Math.PI - Math.PI / 2;
    return [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
  };
  for (let j = 0; j < LAT; j++) for (let i = 0; i < LON; i++) {
    for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const v = ball(i + di, j + dj); push(BALL, v.map((x) => x / 2), v); }
  }
  for (let i = 0; i < LON; i++) {
    const [a, b] = [i, i + 1].map((k) => [Math.cos((k / LON) * TAU), Math.sin((k / LON) * TAU)]);
    const P = (q, y, r = .5) => [q[0] * r, y, q[1] * r], N = (q, y = 0) => [q[0], y, q[1]];
    push(TUBE, P(a, -.5), N(a)); push(TUBE, P(b, -.5), N(b)); push(TUBE, P(b, .5), N(b));
    push(TUBE, P(a, -.5), N(a)); push(TUBE, P(b, .5), N(b)); push(TUBE, P(a, .5), N(a));
    push(TUBE, [0, .5, 0], [0, 1, 0]); push(TUBE, P(a, .5), [0, 1, 0]); push(TUBE, P(b, .5), [0, 1, 0]);
    push(CONE, P(a, -.5), N(a, .5)); push(CONE, P(b, -.5), N(b, .5)); push(CONE, [0, .5, 0], N(a, .5));
  }
  return list;
}

const turn = new Float32Array(9);
const yawMat = (a) => { const s = Math.sin(a), k = Math.cos(a); turn[0] = k; turn[2] = -s; turn[4] = 1; turn[6] = s; turn[8] = k; return turn; };
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const perspective = (fov, aspect, near, far) => {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
};
const lookAt = (eye, to) => {
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(eye.map((v, i) => v - to[i])), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// memindahkan banyak benda diam ke satu jaring segitiga (x,y,z, normal, warna) supaya ringan di HP
let cached;
export function bake(items, out = []) {
  const src = cached ||= shapes(7, 5); // versi ringan untuk pemandangan diam
  for (const [x, y, z, sx, sy, sz, color, ry = 0, shape = CUBE, glow = 0] of items) {
    const m = src[shape], s = Math.sin(ry), k = Math.cos(ry), lit = glow > .5 ? 1.25 : 1;
    for (let i = 0; i < m.length; i += 6) {
      const px = m[i] * sx, pz = m[i + 2] * sz;
      const nx = m[i + 3] / Math.max(sx, .001), ny = m[i + 4] / Math.max(sy, .001), nz = m[i + 5] / Math.max(sz, .001), l = Math.hypot(nx, ny, nz) || 1;
      out.push(x + k * px + s * pz, y + m[i + 1] * sy, z - s * px + k * pz, (k * nx + s * nz) / l, ny / l, (-s * nx + k * nz) / l, color[0] * lit, color[1] * lit, color[2] * lit);
    }
  }
  return out;
}

export function createEngine(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const meshes = shapes(), range = [];
  let start = 0;
  for (const m of meshes) { range.push([start, m.length / 6]); start += m.length / 6; }
  const shapeBuffer = gl.createBuffer(), big = new Map();
  gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meshes.flat()), gl.STATIC_DRAW);
  const [ap, an, aq] = ['p', 'n', 'q'].map((name) => gl.getAttribLocation(program, name));
  gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(an);
  const useShapes = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
    gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 24, 12);
    gl.disableVertexAttribArray(aq); gl.vertexAttrib3f(aq, 1, 1, 1);
  };
  const u = Object.fromEntries(['vp', 'at', 'size', 'r', 'color', 'eye', 'fog', 'sun', 'amb', 'glow'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.enable(gl.DEPTH_TEST);
  let vp = new Float32Array(16);

  return {
    // benda: [x, y, z, lebar, tinggi, dalam, [r,g,b], putar, bentuk, menyala]
    render(items, eye, target, light, scenery = []) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); // langit digambar CSS di belakang kanvas
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      vp = mul(perspective(w < h ? 1.1 : 0.85, w / (h || 1), 0.2, 140), lookAt(eye, target));
      gl.uniformMatrix4fv(u.vp, false, vp);
      gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.fog, light.fog); gl.uniform3fv(u.sun, light.sun); gl.uniform3fv(u.amb, light.amb);
      // jaring besar (gunung, sungai): dikirim ke GPU sekali saja
      for (const mesh of scenery) {
        let b = big.get(mesh);
        if (!b) {
          big.set(mesh, b = gl.createBuffer());
          gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
        } else gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 36, 12);
        gl.enableVertexAttribArray(aq); gl.vertexAttribPointer(aq, 3, gl.FLOAT, false, 36, 24);
        gl.uniform3f(u.at, 0, 0, 0); gl.uniform3f(u.size, 1, 1, 1); gl.uniform3f(u.color, 1, 1, 1); gl.uniformMatrix3fv(u.r, false, yawMat(0)); gl.uniform1f(u.glow, 0);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9);
      }
      useShapes();
      for (const [x, y, z, sx, sy, sz, color, ry = 0, shape = CUBE, glow = 0, , matrix] of items) { // matrix: putaran bebas
        gl.uniform3f(u.at, x, y, z);
        gl.uniform3f(u.size, sx, sy, sz);
        gl.uniform3fv(u.color, color);
        gl.uniformMatrix3fv(u.r, false, matrix || yawMat(ry));
        gl.uniform1f(u.glow, glow);
        gl.drawArrays(gl.TRIANGLES, range[shape][0], range[shape][1]);
      }
    },
    project(x, y, z) {
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0) return null;
      return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw + 1) / 2 * canvas.clientWidth,
        (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw) / 2 * canvas.clientHeight];
    },
    destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
