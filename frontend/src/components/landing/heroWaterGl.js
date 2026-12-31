/*
 * Man nuoc sau lung cau thu chay that (WebGL2). Suong va giot lay tu anh goc, tach + trai lai san offline
 * (D:\Football-Tracker\landing-assets\hero-water-b: extract.py -> recompose.py -> export.py) thanh:
 *   still = phan khong chuyen dong · glow x mist = suong (mau mem x hat that) · drops = tung giot roi (bang anh + toa do).
 * Toa do = anh goc 1236 x 939; di dong la phan cat x 150..1030 cua cung anh do.
 */
const BASE = '/images/landing/water'
const ATLAS_W = 1024
const VIEW = {
  wide: { name: 'wide', x: 0, w: 1236, dpr: 2 },
  narrow: { name: 'narrow', x: 150, w: 880, dpr: 1.75 },
}
/** Ha dan khi ve cham: [he so do phan giai, ty le giot (giot nho bo truoc)] */
const LEVELS = [[1, 1], [0.75, 0.8], [0.55, 0.6]]
const SLOW_MS = 24 // duoi ~42 khung hinh / giay -> ha mot muc
const STOP_MS = 40 // o muc thap nhat van duoi 25 khung hinh / giay -> ban du phong

/* Truong van toc (don vi anh / giay): tu chan sut toa ra phia sau, nhanh o gan chan, cham dan va boc len khi ra xa. Khong co xoay */
const FLOW = `
const vec2 FOOT = vec2(235., 915.);
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
vec2 curl(vec2 p) {
  const float e = .6;
  return vec2(n2(p + vec2(0, e)) - n2(p - vec2(0, e)), n2(p - vec2(e, 0)) - n2(p + vec2(e, 0))) / (2. * e);
}
vec2 vel(vec2 p, float t) {
  vec2 r = p - FOOT;
  float d = length(r) + 1., near = exp(-d / 320.);
  vec2 v = r / d * mix(13., 82., near) + vec2(5., -17.) * (1. - near);
  return v + curl(p / 95. + vec2(0., t * .1)) * (20. + 16. * near);
}`

/*
 * Suong: phan nen dung yen giu dang man nuoc; phan con lai chia thanh nhieu cum nho roi nhau (SPRAY) - moi cum la mot manh hat
 * THAT, mep mem, co huong va vong doi rieng - nen khong co mang nao troi ca khoi. amp 0 = dung y anh tinh, 1 = chay day du.
 */
const MIST_VS = `#version 300 es
precision highp float;
in vec2 a; out vec2 p; uniform vec2 view;
void main() {
  p = vec2(view.x + a.x * view.y, a.y * 939.);
  gl_Position = vec4(a.x * 2. - 1., 1. - a.y * 2., 0., 1.);
}`
const MIST_FS = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform sampler2D still, glow, mist; uniform float amp; uniform vec4 crop;
void main() {
  const vec2 ART = vec2(1236., 939.);
  float g = texture(mist, (p - crop.xy) / crop.zw, -.7).r;
  o = vec4(texture(still, p / ART).rgb + texture(glow, p / ART).rgb * g * g * 6. * (1. - .3 * amp), 1.);
}`
/* home.z: 1 = cum suong (manh hat that), 0 = hat min. Moi vong doi sinh lai o cho hoi khac -> khong thay lap */
const SPRAY = { wide: 3000, narrow: 2200 }
const SPRAY_VS = `#version 300 es
precision highp float;
in vec2 a; in vec3 home; in vec3 rnd; out vec2 uv, tc; out vec3 col; flat out float puff;
uniform sampler2D glow; uniform float t, amp; uniform vec2 view; uniform vec4 crop;
${FLOW}
vec2 h2(vec2 q) { return fract(sin(vec2(dot(q, vec2(127.1, 311.7)), dot(q, vec2(269.5, 183.3)))) * 43758.5453); }
void main() {
  puff = home.z;
  float T = mix(3., 6.5, rnd.x) * (1. + .4 * puff), c = t / T + rnd.y, f = fract(c);
  vec2 j = h2(vec2(floor(c), rnd.z * 91.)) - .5;
  vec2 from = home.xy + j * mix(16., 34., puff);
  vec2 v = vel(from, rnd.y * 40.) * mix(.2, .42, rnd.z) * mix(1., .7, puff) + j.yx * 8.;
  vec2 at = from + v * T * (f * (1.25 - .45 * f) - .35);
  float size = mix(mix(2.6, 5.2, rnd.z * rnd.z), mix(40., 90., rnd.z), puff) * mix(.85, 1.15, f);
  float life = smoothstep(0., .35, f) * (1. - smoothstep(.45, 1., f));
  col = textureLod(glow, from / vec2(1236., 939.), 1.).rgb * mix(mix(1.2, 3., rnd.x), .42, puff) * life * amp;
  col = mix(col, vec3(max(col.r, max(col.g, col.b))), .3);   // hat nuoc bat den: nhat mau hon suong, khong thanh dom xanh
  uv = a * 2. - 1.;
  vec2 off = uv * size * .5 * mix(vec2(1.), vec2(1.25, .85), puff);
  tc = (from + j.yx * 50. + off - crop.xy) / crop.zw;   // manh hat that o ngay canh do; moi vong doi mot manh khac
  at += off;
  gl_Position = vec4((at.x - view.x) / view.y * 2. - 1., 1. - at.y / 939. * 2., 0., 1.);
}`
const SPRAY_FS = `#version 300 es
precision highp float;
in vec2 uv, tc; in vec3 col; flat in float puff; out vec4 o; uniform sampler2D mist;
void main() {
  float k = max(1. - dot(uv, uv), 0.), g = texture(mist, tc, -.7).r;
  o = vec4(col * k * k * mix(1., pow(g * g * 6., 1.7) * .75, puff), 1.);
}`
const DROP_VS = `#version 300 es
precision highp float;
in vec2 a; in vec2 home; in vec4 cell; in vec2 size; in vec3 rnd; out vec2 uv; out float al;
uniform float t, amp; uniform vec2 atlas, view;
${FLOW}
void main() {
  float T = mix(2.6, 5.2, rnd.x), f = fract(t / T + rnd.y), s = (f - .5) * T * amp;
  vec2 q = home;
  for (int i = 0; i < 5; i++) q += vel(q, rnd.y * 40.) * mix(.75, 1.45, rnd.z) * s * .2;
  q.y += (7. * s * s - 7. * T * T / 12. * amp) * amp;
  al = mix(1., smoothstep(0., .22, f) * smoothstep(1., .72, f) * 1.12, amp);
  vec2 at = q + (a - .5) * size * mix(1., mix(1.08, .82, f), amp);
  uv = (cell.xy + a * cell.zw) / atlas;
  gl_Position = vec4((at.x - view.x) / view.y * 2. - 1., 1. - at.y / 939. * 2., 0., 1.);
}`
const DROP_FS = `#version 300 es
precision highp float;
in vec2 uv; in float al; out vec4 o; uniform sampler2D drops;
void main() { o = vec4(texture(drops, uv, -.5).rgb * al, 1.); }`

async function get(file, as) {
  const res = await fetch(`${BASE}/${file}`)
  if (!res.ok) throw new Error(file)
  // createImageBitmap: giai ma ngoai luong chinh -> trang khong khung
  return as === 'bin' ? res.arrayBuffer() : createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
}

/** Bang [x, y, rong|cao trong bang anh, rong|cao tren hero]; cho trong bang anh xep lai theo dung cach cua export.py (pack) */
function readDrops(buf) {
  const src = new Uint16Array(buf)
  const n = src.length / 4
  const out = new Float32Array(n * 11)
  let px = 2
  let py = 2
  let row = 0
  for (let i = 0; i < n; i++) {
    const [x, y, cell, size] = src.subarray(i * 4, i * 4 + 4)
    const w = cell & 255
    const h = cell >> 8
    if (px + w + 2 > ATLAS_W) {
      px = 2
      py += row + 2
      row = 0
    }
    out.set([x / 10 - 50, y / 10 - 50, px, py, w, h, (size & 255) / 8, (size >> 8) / 8, Math.random(), Math.random(), Math.random()], i * 11)
    px += w + 2
    row = Math.max(row, h)
  }
  return { n, data: out }
}

/** Gieo hat + cum suong theo do sang cua anh glow: [x, y, loai, 3 so ngau nhien]; cu 5 phan tu co 1 cum suong */
function seedSpray(img, view, n) {
  const { width: w, height: h } = img
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, w, h).data
  const out = new Float32Array(n * 6)
  let k = 0
  for (let tries = 0; k < n && tries < n * 60; tries++) {
    const x = ((view.x + Math.random() * view.w) / 1236) * w
    const y = Math.random() * h
    const i = ((y | 0) * w + (x | 0)) * 4
    const l = Math.max(px[i], px[i + 1], px[i + 2]) / 255
    const puff = k % 5 === 0
    if (l < 0.03 || (!puff && Math.random() > Math.sqrt(l / 0.4))) continue
    out.set([(x / w) * 1236, (y / h) * 939, puff ? 1 : 0, Math.random(), Math.random(), Math.random()], k * 6)
    k += 1
  }
  return { n: k, data: out }
}

function program(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link')
  return p
}

/**
 * Tao canvas trong `box`, ve san khung dau tien GIONG HET anh tinh. flow(): nuoc bat dau chay, tang dan trong 2 giay.
 * onFail: mat ngu canh WebGL hoac ve qua cham. Nem loi neu khong co WebGL2 / tai hong -> nguoi goi dung ban du phong.
 */
export async function createWater(box, narrow, onFail) {
  const view = narrow ? VIEW.narrow : VIEW.wide
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true })
  if (!gl) throw new Error('webgl2')
  let dead = false
  let frame = 0
  let ro = null
  let io = null
  const lost = (e) => {
    e.preventDefault()
    if (!dead) onFail()
  }
  canvas.addEventListener('webglcontextlost', lost)
  let sync = () => {}
  const onVisible = () => sync()
  const destroy = () => {
    if (dead) return
    dead = true
    cancelAnimationFrame(frame)
    ro?.disconnect()
    io?.disconnect()
    document.removeEventListener('visibilitychange', onVisible)
    canvas.removeEventListener('webglcontextlost', lost)
    gl.getExtension('WEBGL_lose_context')?.loseContext() // tra bo nho GPU ngay, khong doi don rac
    canvas.width = canvas.height = 0
    canvas.remove()
  }

  try {
    const [still, glow, mist, atlas, table] = await Promise.all([
      get('still.webp'), get('glow.webp'), get(`${view.name}-mist.webp`), get(`${view.name}-drops.webp`), get(`${view.name}-drops.bin`, 'bin'),
      get(`${view.name}-body.webp`).then((b) => b.close()), // mat na CSS cua lop cau thu: vao bo nho dem truoc khi doi lop
    ])
    const atlasH = atlas.height
    const spray = seedSpray(glow, view, SPRAY[view.name])
    ;[still, glow, mist, atlas].forEach((img, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      img.close()
    })

    const buffer = (data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    }
    const attr = (p, name, size, stride, offset, each) => {
      const l = gl.getAttribLocation(p, name)
      gl.enableVertexAttribArray(l)
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, offset * 4)
      if (each) gl.vertexAttribDivisor(l, 1)
    }

    const mistP = program(gl, MIST_VS, MIST_FS)
    const mistV = gl.createVertexArray()
    gl.bindVertexArray(mistV)
    const quad = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])
    buffer(quad)
    attr(mistP, 'a', 2, 2, 0)

    const sprayP = program(gl, SPRAY_VS, SPRAY_FS)
    const sprayV = gl.createVertexArray()
    gl.bindVertexArray(sprayV)
    buffer(quad)
    attr(sprayP, 'a', 2, 2, 0)
    buffer(spray.data)
    attr(sprayP, 'home', 3, 6, 0, true)
    attr(sprayP, 'rnd', 3, 6, 3, true)

    const dropP = program(gl, DROP_VS, DROP_FS)
    const dropV = gl.createVertexArray()
    gl.bindVertexArray(dropV)
    buffer(quad)
    attr(dropP, 'a', 2, 2, 0)
    const drops = readDrops(table)
    buffer(drops.data)
    attr(dropP, 'home', 2, 11, 0, true)
    attr(dropP, 'cell', 4, 11, 2, true)
    attr(dropP, 'size', 2, 11, 6, true)
    attr(dropP, 'rnd', 3, 11, 8, true)

    const at = (p, name) => gl.getUniformLocation(p, name)
    const cropX = Math.max(view.x, 150)
    gl.useProgram(mistP)
    ;['still', 'glow', 'mist'].forEach((name, unit) => gl.uniform1i(at(mistP, name), unit))
    gl.uniform2f(at(mistP, 'view'), view.x, view.w)
    gl.uniform4f(at(mistP, 'crop'), cropX, 300, view.x + view.w - cropX, 639)
    gl.useProgram(sprayP)
    gl.uniform1i(at(sprayP, 'glow'), 1)
    gl.uniform1i(at(sprayP, 'mist'), 2)
    gl.uniform4f(at(sprayP, 'crop'), cropX, 300, view.x + view.w - cropX, 639)
    gl.uniform2f(at(sprayP, 'view'), view.x, view.w)
    gl.useProgram(dropP)
    gl.uniform1i(at(dropP, 'drops'), 3)
    gl.uniform2f(at(dropP, 'view'), view.x, view.w)
    gl.uniform2f(at(dropP, 'atlas'), ATLAS_W, atlasH)
    const uni = { ma: at(mistP, 'amp'), st: at(sprayP, 't'), sa: at(sprayP, 'amp'), dt: at(dropP, 't'), da: at(dropP, 'amp') }
    gl.blendFunc(gl.ONE, gl.ONE)

    let level = 0
    let clock = 0
    let ramp = 0
    let flowing = false
    let seen = false
    let last = 0
    let slow = []

    const paint = () => {
      const amp = ramp * ramp * (3 - 2 * ramp)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.disable(gl.BLEND)
      gl.useProgram(mistP)
      gl.uniform1f(uni.ma, amp)
      gl.bindVertexArray(mistV)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.enable(gl.BLEND)
      gl.useProgram(sprayP)
      gl.uniform1f(uni.st, clock)
      gl.uniform1f(uni.sa, amp)
      gl.bindVertexArray(sprayV)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(spray.n * LEVELS[level][1]))
      gl.useProgram(dropP)
      gl.uniform1f(uni.dt, clock)
      gl.uniform1f(uni.da, amp)
      gl.bindVertexArray(dropV)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(drops.n * LEVELS[level][1]))
    }
    const fit = () => {
      const k = Math.min(window.devicePixelRatio || 1, view.dpr) * LEVELS[level][0]
      const w = Math.round(box.clientWidth * k)
      const h = Math.round(box.clientHeight * k)
      if (!w || !h || (canvas.width === w && canvas.height === h)) return
      canvas.width = w
      canvas.height = h
      paint() // doi kich thuoc xoa canvas -> ve lai ngay trong cung khung hinh
    }
    /** Trung vi 45 khung hinh: mot lan khung le te khong lam ha muc */
    const judge = (ms) => {
      if (ms > 250) return
      slow.push(ms)
      if (slow.length < 45) return
      const mid = slow.sort((x, y) => x - y)[22]
      slow = []
      if (level < LEVELS.length - 1 && mid > SLOW_MS) {
        level += 1
        box.dataset.level = level
        fit()
      } else if (level === LEVELS.length - 1 && mid > STOP_MS) onFail()
    }
    const draw = (now) => {
      frame = requestAnimationFrame(draw)
      const ms = now - last
      last = now
      const dt = Math.min(ms / 1000, 0.05) // sau khi tam dung: di tiep, khong nhay coc
      clock += dt
      ramp = Math.min(ramp + dt / 2, 1)
      paint()
      judge(ms)
    }
    sync = () => {
      const play = flowing && seen && !document.hidden && !dead
      if (play && !frame) {
        last = performance.now()
        slow = []
        frame = requestAnimationFrame(draw)
      } else if (!play && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }

    box.append(canvas)
    fit()
    ro = new ResizeObserver(fit)
    ro.observe(box)
    io = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting
      sync()
    })
    io.observe(box)
    document.addEventListener('visibilitychange', onVisible)
    return {
      destroy,
      flow() {
        flowing = true
        sync()
      },
    }
  } catch (err) {
    destroy()
    throw err
  }
}
