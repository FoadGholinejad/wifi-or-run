import * as T from 'three'

type Canvas = CanvasRenderingContext2D
const pi = Math.PI
let seed = 83335
function rand() {
  return (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function paper(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', { willReadFrequently: true })!
}
export function texture(c: Canvas) {
  const t = new T.CanvasTexture(c.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
function fill(c: Canvas, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function line(c: Canvas, color: string, x: number, y: number, X: number, Y: number, w = 1) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  c.stroke()
}
function oval(c: Canvas, col: string, x: number, y: number, w: number, h = w, a = 0) {
  c.fillStyle = col
  c.beginPath()
  c.ellipse(x, y, w, h, a, 0, pi * 2)
  c.fill()
}
function type(c: Canvas, str: string, x: number, y: number, size: number, color: string, max = 500) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.direction = 'rtl'
  c.font = '850 ' + size + 'px "Vazirmatn Variable", Tahoma, sans-serif'
  c.fillText(str, x, y, max)
}
// Scales of pigment variation repeat exactly at the UV seams.
function age(c: Canvas, amount: number, coarse = 1) {
  const { width: w, height: h } = c.canvas
  const image = c.getImageData(0, 0, w, h)
  const d = image.data
  const field = new Float32Array(w * h)
  for (const n of [8, 32, 128]) {
    const grid = Float32Array.from({ length: n * n }, () => rand() - 0.5)
    for (let y = 0; y < h; y++) {
      const v = (y / h) * n,
        b = Math.floor(v),
        dv = v - b,
        i = b * n,
        j = ((b + 1) % n) * n
      for (let x = 0; x < w; x++) {
        const u = (x / w) * n,
          a = Math.floor(u),
          du = u - a,
          a1 = (a + 1) % n
        field[y * w + x] +=
          ((grid[i + a] * (1 - du) + grid[i + a1] * du) * (1 - dv) +
            (grid[j + a] * (1 - du) + grid[j + a1] * du) * dv) *
          coarse
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    const v = (rand() - 0.5 + field[i]) * amount
    d[4 * i] += v
    d[4 * i + 1] += v
    d[4 * i + 2] += v
  }
  c.putImageData(image, 0, 0)
}

export function plaster() {
  const c = paper(768)
  fill(c, '#b2b5a4', 0, 0, 768, 768)
  for (let i = 0; i < 202; i++) {
    const x = rand() * 768,
      y = 18 + rand() * 480
    fill(c, '#51534c0c', x, y, 1 + rand() * 3, rand() * 65)
  }
  for (let i = 0; i < 6; i++) {
    let x = rand() * 768,
      y = rand() * 410 + 30
    for (let j = 0; j < 13; j++) {
      const X = x + (rand() - 0.6) * 15,
        Y = y + rand() * 8
      line(c, '#44353138', x, y, X, Y, 1.3 - j * 0.07)
      x = X
      y = Y
    }
  }
  const shade = c.createLinearGradient(0, 0, 0, 517)
  shade.addColorStop(0, '#1f2624a0')
  shade.addColorStop(0.17, '#1f262400')
  shade.addColorStop(0.74, '#1f262400')
  shade.addColorStop(1, '#452e234a')
  c.fillStyle = shade
  c.fillRect(0, 0, 768, 517)
  fill(c, '#285456', 0, 517, 768, 251)
  for (let i = 0; i < 4; i++) {
    const x = i * 192
    fill(c, '#52736a', x + 14, 547, 166, 176)
    fill(c, '#122e30', x + 12, 545, 166, 176)
    fill(c, '#33615e', x + 18, 551, 154, 164)
    fill(c, '#183e40', x + 20, 555, 150, 155)
    fill(c, '#2c5354', x + 25, 560, 141, 144)
  }
  for (let i = 0; i < 560; i++) {
    const x = rand() * 768,
      y = rand() * 245 + 517
    fill(c, '#13242840', x, y, rand() * 2, rand() * 42)
  }
  age(c, 20)
  return texture(c)
}

export function terrazzo() {
  const c = paper(768)
  fill(c, '#505856', 0, 0, 768, 768)
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const x = i * 128,
        y = j * 128,
        k = Math.floor(119 + rand() * 22)
      fill(c, '#bbc1bc', x + 1, y + 1, 126, 126)
      fill(c, 'rgb(' + k + ',' + (k + 6) + ',' + (k + 3) + ')', x + 3, y + 3, 123, 123)
      for (let m = 0; m < 84; m++) {
        oval(
          c,
          m % 2 ? '#20312f25' : '#d6dccf2c',
          x + rand() * 122,
          y + rand() * 122,
          rand() * 2.2,
          rand() * 1.5,
          rand() * pi,
        )
      }
      for (let a = 0; a < 4; a++) {
        c.save()
        c.translate(x + 64, y + 64)
        c.rotate(a * pi * 0.5)
        c.beginPath()
        c.moveTo(63, 63)
        c.lineTo(63, 43)
        c.lineTo(43, 63)
        c.closePath()
        c.fillStyle = '#304f4e'
        c.fill()
        c.restore()
      }
    }
  age(c, 19)
  return texture(c)
}
export function ceiling() {
  const c = paper(512)
  for (let x = 0; x < 512; x += 128)
    for (let y = 0; y < 512; y += 128) {
      fill(c, '#6e746d', x, y, 128, 128)
      fill(c, '#434844', x + 2, y + 2, 125, 125)
      fill(c, '#90968e', x + 4, y + 4, 122, 122)
    }
  for (let i = 0; i < 12000; i++)
    fill(c, '#222c2d5a', rand() * 512, rand() * 512, rand() * 2, rand() * 2)
  fill(c, '#727b74', 15, 15, 99, 99)
  for (let i = 0; i < 14; i++) {
    fill(c, '#263033', 21, 22 + i * 6, 86, 4)
    fill(c, '#b1b2a1', 21, 24 + i * 6, 86, 1)
  }
  age(c, 17)
  return texture(c)
}
export function timber() {
  const c = paper(256)
  fill(c, '#f1e2cf', 0, 0, 256, 256)
  for (let i = 0; i < 560; i++) {
    const x = rand() * 256,
      y = rand() * 256
    c.strokeStyle = i % 3 ? '#5c240b15' : '#541f0a2b'
    c.lineWidth = 0.4 + rand() * 1.4
    c.beginPath()
    c.moveTo(x, 0)
    c.bezierCurveTo(x - 3, y * 0.8, x + rand() * 7, y * 1.1, x, 256)
    c.stroke()
  }
  age(c, 19)
  return texture(c)
}

export function carpet() {
  const c = paper(512, 1024)
  const red = '#9b3030',
    wine = '#691d27',
    indigo = '#172e44',
    ivory = '#edcea0',
    teal = '#3d8583',
    orange = '#d77b46'
  const flower = (x: number, y: number, r: number, petal: string, heart: string, n = 8) => {
    for (let i = 0; i < n; ++i) {
      const a = (i * pi * 2) / n
      oval(c, petal, x + Math.cos(a) * r * 0.63, y + Math.sin(a) * r * 0.63, r * 0.38, r * 0.158, a)
    }
    oval(c, heart, x, y, r * 0.267)
  }
  function star(x: number, y: number, r: number, color: string, n = 8) {
    c.fillStyle = color
    c.beginPath()
    for (let j = 0; j < 2 * n; j++) {
      const a = (pi * j) / n,
        d = j % 2 ? r * 0.714 : r
      c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a))
    }
    c.closePath()
    c.fill()
  }
  for (const [w, col] of [
    [0, indigo],
    [5, ivory],
    [8, red],
    [17, ivory],
    [19, indigo],
    [53, ivory],
    [55, teal],
    [64, ivory],
    [67, red],
  ] as const) {
    fill(c, col, w, w, 512 - 2 * w, 1024 - 2 * w)
  }
  for (let i = 0; i < 2; i++) {
    c.save()
    c.translate(i * 512, i * 1024)
    c.rotate(i * pi)
    for (let x = 36; x < 486; x += 29.33) flower(x, 36, 13, x % 2 ? ivory : orange, teal)
    for (let y = 65; y < 977; y += 28.85) flower(36, y, 13, y % 3 ? ivory : orange, teal)
    for (let x = 13; x < 511; x += 11) star(x, 12, 4, ivory, 4)
    for (let y = 24; y < 1012; y += 11) star(12, y, 4, ivory, 4)
    c.restore()
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      c.save()
      c.translate(256, 512)
      c.scale(i ? -1 : 1, j ? -1 : 1)
      c.beginPath()
      c.moveTo(22, 444)
      c.lineTo(188, 444)
      c.lineTo(188, 256)
      c.lineTo(153, 277)
      c.lineTo(151, 312)
      c.lineTo(105, 330)
      c.lineTo(100, 375)
      c.closePath()
      c.fillStyle = indigo
      c.fill()
      c.strokeStyle = ivory
      c.lineWidth = 3
      c.stroke()
      for (let x = 17; x < 179; x += 29)
        for (let y = 17; y < 439; y += 29) {
          const k = (x + y) % 5
          flower(
            x,
            y,
            k === 0 ? 14 : 10,
            [teal, ivory, orange, ivory, indigo][k],
            k === 4 ? ivory : orange,
            6,
          )
        }
      c.restore()
    }
  for (let j = 0; j < 3; j++) {
    c.save()
    c.translate(256, [512, 207, 817][j])
    if (j) c.scale(0.515, 0.515)
    c.scale(1, 1.35)
    for (const [radius, col] of [
      [171, wine],
      [166, ivory],
      [163, indigo],
      [107, orange],
      [102, teal],
      [65, ivory],
      [58, red],
    ] as const)
      star(0, 0, radius, col)
    for (let i = 0; i < 16; ++i) {
      const a = (i * pi) / 8,
        r = i % 2 ? 91 : 123
      flower(r * Math.cos(a), r * Math.sin(a), i % 2 ? 15 : 19, ivory, orange)
    }
    flower(0, 0, 35, ivory, indigo)
    c.restore()
  }
  for (let y = 0; y < 1024; y += 3) fill(c, '#180d0b38', 0, y, 512, 1)
  age(c, 38)
  return texture(c)
}

export function monitor() {
  const c = paper(384, 256)
  const gradient = c.createRadialGradient(192, 127, 7, 192, 127, 219)
  gradient.addColorStop(0, '#226055')
  gradient.addColorStop(1, '#03161c')
  c.fillStyle = gradient
  c.fillRect(0, 0, 384, 256)
  type(c, 'سامانهٔ بایگانی', 193, 54, 30, '#9bffcc')
  type(c, 'ارتباط قطع است', 193, 142, 40, '#80ffb3')
  line(c, '#8de6bd', 43, 86, 341, 86, 3)
  fill(c, '#8de6bd', 325, 197, 18, 8)
  for (let y = 0; y < 256; y += 4) fill(c, '#00150b66', 0, y, 384, 2)
  age(c, 17)
  return texture(c)
}
export function skyline() {
  const c = paper(768, 512)
  const sky = c.createLinearGradient(0, 0, 0, 512)
  sky.addColorStop(0, '#071933')
  sky.addColorStop(0.5, '#426291')
  sky.addColorStop(1, '#0e3344')
  c.fillStyle = sky
  c.fillRect(0, 0, 768, 512)
  for (let i = 0; i < 320; i++) oval(c, '#dbedfc70', rand() * 768, rand() * 258, rand() * 1.6)
  oval(c, '#9ec9e9', 541, 84, 29)
  for (let i = 0; i < 2; i++) {
    c.fillStyle = i ? '#142d4b' : '#203d61'
    c.beginPath()
    c.moveTo(0, 510)
    for (let x = 0; x <= 768; x += 6)
      c.lineTo(x, 230 + i * 54 + 32 * Math.sin(x / 47 + i) + 19 * Math.sin((x / 25) * i) + rand() * 13)
    c.lineTo(768, 510)
    c.fill()
  }
  fill(c, '#0b1b31', 198, 157, 8, 252)
  fill(c, '#0b1b31', 199, 134, 5, 50)
  fill(c, '#0b1b31', 201, 94, 2, 70)
  oval(c, '#0b1b31', 202, 172, 19, 24)
  oval(c, '#ebaf73', 202, 165, 21, 3)
  oval(c, '#d12c31', 202, 94, 3)
  for (let i = 0; i < 2; i++)
    for (let x = 0; x < 768; x += 32) {
      const y = 246 + rand() * 103 + i * 84
      fill(c, i ? '#09182b' : '#122543', x, y, 32, 512 - y)
      for (let m = 0; m < 8; m++)
        for (let n = 0; n < 3; n++) {
          if (rand() < 0.32)
            fill(c, rand() < 0.7 ? '#ffc677' : '#659ec2', x + n * 10 + 4, y + 12 * m + 6, 5, 5)
        }
    }
  for (let i = 0; i < 441; i++) {
    const x = rand() * 768,
      y = rand() * 512
    line(c, '#aad4e72d', x, y, x + 2, y + rand() * 65)
  }
  age(c, 10)
  return texture(c)
}

/** Panoramic view from the landing, wrapped over the curved horizon. */
export function rooftop() {
  const c = paper(2048, 1280)
  const sky = c.createLinearGradient(0, 0, 0, 1280)
  for (const [y, col] of [
    [0, '#02091d'],
    [326, '#081d42'],
    [488, '#176194'],
    [569, '#459cb9'],
    [625, '#ffc079'],
    [712, '#234062'],
    [940, '#09162d'],
    [1280, '#030618'],
  ] as const) {
    sky.addColorStop(y / 1280, col)
  }
  c.fillStyle = sky
  c.fillRect(0, 0, 2048, 1280)
  function glow(x: number, y: number, r: number, col: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  function polygon(color: string, ...points: number[][]) {
    c.fillStyle = color
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  for (let i = 0; i < 1950; i++) {
    const x = rand() * 2048,
      y = rand() * 561
    oval(c, '#d7f4ffaf', x, y, rand() ** 3 * 1.32 + 0.16)
    if (i % 42 === 0) glow(x, y, 6, '#a8e8ff80')
  }
  glow(1104, 540, 184, '#79ecffac')
  glow(1104, 540, 83, '#d5ffffee')
  oval(c, '#fbfff4', 1104, 540, 32)
  for (let i = 0; i < 59; i++) {
    const a = rand() * pi * 2,
      r = rand() * 25
    oval(c, '#89ccdd17', 1104 + Math.cos(a) * r, 540 + Math.sin(a) * r, rand() * 4)
  }
  for (let i = 0; i < 95; i++) {
    const x = rand() * 2048,
      y = 400 + rand() * 218
    oval(c, '#d7faff12', x, y, rand() * 97, rand() * 2.2, -0.038)
  }
  for (let j = 0; j < 3; j++) {
    const ridge: number[][] = []
    for (let x = 0; x <= 2048; x += 4) {
      const y =
        585 +
        j * 25 +
        Math.sin(x * 0.042 + j) * 9 +
        Math.sin(x * 0.095 + j) * 4 +
        rand() * 5 +
        Math.sin(x * 0.012 + j) * 16
      ridge.push([x, y])
    }
    polygon(['#41739a', '#2e5878', '#1f3a5a'][j], [0, 731], ...ridge, [2048, 731])
    if (j === 0)
      for (let k = 1; k < ridge.length; k++) {
        const [x, y] = ridge[k]
        if (y < 580) polygon('#beeafa78', ridge[k - 1], ridge[k], [x + 7, y + rand() * 10])
      }
  }
  for (let i = 0; i < 5400; i++) {
    const x = rand() * 2048,
      y = 616 + rand() * 96 + 15 * Math.sin(x * 0.034)
    fill(c, i % 3 ? '#ffc47b88' : '#66e9e9ab', x, y, 1 + rand() * 3, 1)
  }
  // Tapered concrete television tower, observation decks and antenna.
  c.save()
  c.translate(953, 0)
  glow(0, 644, 89, '#ffb052bb')
  polygon('#112444', [-13, 700], [-5, 578], [5, 578], [13, 700])
  polygon('#347791', [-3, 680], [1, 576], [4, 578], [8, 680])
  polygon('#112039', [-6, 584], [-18, 563], [18, 563], [6, 584])
  fill(c, '#152743', -13, 551, 26, 13)
  fill(c, '#132746', -6, 538, 12, 16)
  fill(c, '#0f203a', -2, 508, 4, 36)
  fill(c, '#081b35', -1, 492, 2, 35)
  for (const [y, w] of [
    [549, 12],
    [556, 17],
    [562, 21],
    [568, 17],
    [573, 12],
  ]) {
    fill(c, '#132746', -w, y, w * 2, 4)
    fill(c, '#ffedab', -w, y, w * 2, 1.3)
  }
  glow(0, 560, 26, '#ffb5445a')
  glow(0, 492, 8, '#ff5448da')
  oval(c, '#ff7765', 0, 492, 1.8)
  c.restore()
  for (let i = 0; i < 3; i++) {
    let x = 0
    while (x < 2048) {
      const w = 10 + rand() * (15 + i * 8),
        h = rand() * (51 + i * 21)
      const y = 666 + i * 66 - h
      const shade = ['#213f5b', '#112948', '#0a1a34'][i]
      fill(c, shade, x, y, w + 0.5, 412)
      fill(c, '#07152b88', x + 0.77 * w, y, 0.23 * w, 412)
      fill(c, '#80c6d380', x, y, w, 1.5)
      if (rand() < 0.3) {
        fill(c, shade, x + w * 0.4, y - 8, w * 0.3, 9)
        fill(c, '#3b5f74', x + w * 0.48, y - 17, 1, 16)
        oval(c, '#f66449', x + w * 0.48, y - 17, 1.35)
      }
      const pitch = 4 + i * 2
      for (let xx = x + 2; xx < x + w - pitch * 0.5; xx += pitch)
        for (let yy = y + 4; yy < 800 + i * 54; yy += pitch) {
          if (rand() < 0.59) continue
          fill(
            c,
            ['#ffd997', '#ffa453', '#8be4f3', '#759999', '#577b9b'][Math.floor(rand() * 5)],
            xx,
            yy,
            pitch * 0.57,
            pitch * 0.38,
          )
        }
      x += w
    }
  }
  // Soft amber roads threading the foreground.
  for (let j = 0; j < 9; j++) {
    const start = 994 + (j - 4) * 239
    for (let i = 0; i < 170; i++) {
      const y = 664 + i * 1.31
      const x = start + Math.sin(i * 0.036 + j) * i * 0.62
      line(c, '#2d3343', x - i * 0.13, y, x + i * 0.13, y, 3)
      if (rand() < 0.6) {
        oval(c, '#ffba57', x - i * 0.057, y, 1.12, 2.4)
        oval(c, '#fc6842', x + i * 0.054, y, 1, 2.6)
      }
    }
    glow(start, 695, 69, '#ffb05054')
  }
  for (let i = 0; i < 48; i++) {
    glow(rand() * 2048, 715 + rand() * 239, 44 + rand() * 44, i % 2 ? '#ff814323' : '#54c9fd31')
  }
  age(c, 5, 0.42)
  const t = texture(c)
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping
  t.repeat.x = -1
  t.offset.x = 1
  return t
}
function signal(c: Canvas, x: number, y: number, r: number, col: string) {
  oval(c, col, x, y, r * 0.095)
  c.strokeStyle = col
  c.lineWidth = r * 0.134
  c.lineCap = 'round'
  for (let i = 1; i < 4; i++) {
    c.beginPath()
    c.arc(x, y, r * i * 0.33, pi * 1.226, pi * 1.774)
    c.stroke()
  }
}
export function notice(kind: string, text: string) {
  const c =
    kind === 'exit'
      ? paper(512, 160)
      : kind === 'door'
        ? paper(512, 156)
        : kind === 'clock'
          ? paper(256)
          : paper(384, 512)
  if (kind === 'clock') {
    fill(c, '#e7d8b7', 0, 0, 256, 256)
    for (let i = 0; i < 60; i++) {
      const a = (i * pi) / 30
      const x = Math.sin(a),
        y = -Math.cos(a)
      line(c, '#342916', 128 + x * 114, 128 + y * 114, 128 + x * 122, 128 + y * 122, i % 5 ? 2 : 4)
      if (i % 5 === 0)
        type(c, (i / 5 || 12).toLocaleString('fa-IR'), 128 + x * 93, 128 + y * 93, 27, '#332922')
    }
    line(c, '#331c0d', 128, 128, 90, 67, 9)
    line(c, '#331c0d', 128, 128, 141, 37, 5)
    line(c, '#9b2220', 128, 128, 216, 169, 2)
    oval(c, '#462c1a', 128, 128, 8)
  } else if (kind === 'exit') {
    fill(c, '#03684d', 0, 0, 512, 160)
    c.lineWidth = 5
    c.strokeStyle = '#e2ffd8'
    c.strokeRect(8, 8, 496, 144)
    type(c, 'خروج', 314, 70, 111, '#f6fff1', 285)
    line(c, '#f6fff1', 105, 35, 105, 126, 15)
    line(c, '#f6fff1', 105, 126, 64, 84, 15)
    line(c, '#f6fff1', 105, 126, 146, 84, 15)
  } else if (kind === 'door') {
    fill(c, '#1b3037', 0, 0, 512, 156)
    c.lineWidth = 5
    c.strokeStyle = '#ceac64'
    c.strokeRect(9, 9, 494, 138)
    type(c, text || 'بایگانی', 256, 78, 67, '#ffdea4', 462)
    for (let i = 0; i < 2; i++) oval(c, '#cc9963', 21 + 470 * i, 78, 6)
  } else if (kind === 'form') {
    fill(c, '#f1e5c7', 0, 0, 384, 512)
    type(c, 'فرم درخواست اتصال', 192, 60, 37, '#263b42', 336)
    line(c, '#5e675f', 28, 99, 356, 99, 4)
    for (let i = 0; i < 11; i++) {
      const y = 132 + i * 25
      line(c, '#7c8079', 310 * rand(), y, 350, y, 3)
    }
    c.save()
    c.translate(138, 404)
    c.rotate(-0.27)
    c.strokeStyle = '#ab3027'
    c.lineWidth = 7
    c.strokeRect(-92, -46, 184, 92)
    type(c, 'رد شد', 0, 0, 57, '#ab3027', 163)
    c.restore()
  } else if (kind === 'flag') {
    fill(c, '#1c5d5c', 0, 0, 384, 512)
    c.strokeStyle = '#eac27a'
    c.lineWidth = 8
    c.strokeRect(11, 12, 362, 489)
    oval(c, '#deae59', 192, 197, 122)
    oval(c, '#163941', 192, 197, 114)
    signal(c, 192, 251, 102, '#edc576')
    type(c, 'ادارهٔ کل', 192, 371, 49, '#ecd096', 320)
    type(c, text || 'قطع ارتباطات', 192, 434, 46, '#ecd096', 320)
  } else {
    fill(c, '#e5d4ac', 0, 0, 384, 512)
    c.strokeStyle = '#722f29'
    c.lineWidth = 8
    c.strokeRect(11, 12, 362, 489)
    fill(c, '#813831', 24, 26, 336, 75)
    type(c, 'بخشنامه', 192, 63, 46, '#fde8ba', 296)
    signal(c, 192, 284, 142, '#19565a')
    line(c, '#923028', 82, 137, 302, 306, 20)
    type(c, text || 'اتصال ممنوع!', 192, 378, 46, '#732b27', 316)
    type(c, 'روابط عمومی', 192, 446, 31, '#4e4a3f', 310)
  }
  age(c, kind === 'exit' ? 5 : 15)
  return texture(c)
}
