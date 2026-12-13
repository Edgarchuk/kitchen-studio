import { W, H, bays, slots } from './design/project.js'
import { extractor, ventScreen } from './air.js'
import { materials } from './design/catalog.js'

export function kitchen(root, sides, k, p, before) {
  const { box, group, pole, model, mat, light, shade } = k,
    m = p.mat
  const upper = sides.upper,
    main = group(root),
    turn = group(root, W, 0, 0, -Math.PI / 2)
  const current = Object.fromEntries(slots(p).map((s) => [s.id, s.value]))
  const corner = p.plan === 1,
    placed = p.fridge === 2,
    tall = !p.oven || !p.micro || placed
  const counterStart = tall ? 1.31 : 0.69
  function face(parent, id, part, x, y, w, h, z, handle = true) {
    const tag = `face:${part}:${id}`,
      g = group(parent, x, y, z, 0, tag),
      c = p.overrides[id] || m[part]
    const frame = p.front === 'frame' && h > 0.19
    box(g, c, 0, 0.003, 0, w - 0.005, h - 0.006, 0.023, null, 0.003)
    if (frame) {
      for (const a of [-1, 1]) {
        box(g, c, a * (w / 2 - 0.029), 0.005, 0.016, 0.05, h - 0.01, 0.012)
        box(g, c, 0, a === 1 ? h - 0.055 : 0.005, 0.016, w - 0.107, 0.05, 0.012)
      }
    }
    if (p.front === 'rib' && part !== 'upper') {
      const n = Math.floor(w / 0.025)
      for (let i = 0; i < n; i++)
        box(
          g,
          c,
          w * ((i + 0.5) / n - 0.5),
          0.004,
          0.012,
          w / n - 0.003,
          h - 0.008,
          0.01,
          null,
          0.004,
          false,
        )
    }
    if (handle && p.grip !== 'none') {
      const yy = part === 'upper' ? 0.059 : part === 'loft' ? 0.05 : h - 0.061,
        zz = frame ? 0.05 : 0.039
      if (p.grip === 'bar') {
        const len = Math.min(0.205, w * 0.6)
        box(g, m.handle, 0, yy, zz, len, 0.012, 0.015, 'handle', 0.005)
        for (const a of [-1, 1])
          box(g, m.handle, a * (len / 2 - 0.022), yy, zz - 0.016, 0.011, 0.011, 0.028, 'handle')
      } else pole(g, m.handle, 0, yy, zz, 0.016, 0.024, 'handle').rotation.x = Math.PI / 2
    }
  }
  function shelves(g, x, y, w, h, d, id, n = 2) {
    const c = before ? 'white' : m.lower
    box(g, c, x, y, 0.026, w, h, 0.03, id)
    for (const s of [-1, 1]) box(g, c, x + s * (w / 2 - 0.011), y, d / 2, 0.021, h, d, id)
    for (let a = 0; a <= n; a++) {
      const base = y + ((h - 0.024) * a) / n
      box(g, c, x, base, d / 2, w, 0.024, d, id)
      if (a < n) {
        shade(g, x, base + 0.025, d * 0.55, w, 0.35, 0.42)
        if (p.decor) {
          if (a === 0)
            model(
              g,
              'jars',
              x,
              base + 0.026,
              d * 0.53,
              Math.min(w * 0.8, 0.34),
              Math.min(0.2, h / n - 0.045),
              0.113,
              id,
            )
          else
            for (let j = 0; j < 4; j++)
              pole(g, 'ceramic', x + 0.047, base + 0.025 + j * 0.016, d * 0.53, 0.083, 0.026, id, 0.106)
        }
      }
    }
  }
  function base(parent, start, end, id, kind) {
    const w = end - start,
      x = (end + start) / 2,
      g = group(parent, 0, 0, 0, 0, 'slot:' + id)
    if (kind === 'empty') return
    box(g, m.base, x, 0, 0.253, w, 0.106, 0.5, 'base')
    if (kind === 'open') {
      shelves(g, x, 0.1, w, 0.77, 0.58, 'slot:' + id)
      return
    }
    box(g, 'gap', x, 0.096, 0.292, w - 0.001, 0.771, 0.58)
    if (id === 'gas' && p.oven === 1) {
      model(g, 'oven', x, 0.25, 0.337, 0.598, 0.602, 0.56, 'oven')
      face(g, id + '0', 'lower', x, 0.1, w, 0.145, 0.594, false)
      return
    }
    if (kind === 'drawers') {
      let yy = 0.1
      for (const [j, h] of [0.298, 0.245, 0.224].entries()) {
        face(g, id + j, 'lower', x, yy, w, h, 0.596)
        yy += h
      }
    } else face(g, id + '0', 'lower', x, 0.1, w, 0.767, 0.596)
  }
  function cap(x, w, id, d = 0.35) {
    const h = H - 2.125
    if (p.cap === 2) return
    if (p.cap >= 3) {
      const depth = p.cap === 4 ? 0.54 : d
      box(upper, p.cap === 4 ? m.wall : m.loft, x, 2.125, depth / 2, w, h, depth, 'cap')
      if (p.cap === 4) box(upper, light, x, 2.122, 0.49, w, 0.005, 0.012, 'cap')
      return
    }
    const depth = p.cap === 1 ? 0.604 : d
    box(upper, 'gap', x, 2.125, (depth - 0.025) / 2, w, h, depth - 0.025, 'cap')
    face(upper, id + 'Cap', 'loft', x, 2.125, w, h, depth - 0.013, false)
  }
  // Reserve the band above the sink for both grilles, including full-height fronts.
  const ventStart = bays.find(([id]) => id === 'end')[2]
  function overhead(start, end, id) {
    const w = end - start,
      x = (start + end) / 2,
      kind = current[id] || 'closet',
      g = group(upper, 0, 0, 0, 0, 'slot:' + id)
    const belowVents = start >= ventStart
    const fullHeight = p.cap === 2 && !belowVents
    const h = fullHeight ? H - 1.52 : 0.605
    if (kind === 'closet') {
      box(g, 'gap', x, 1.52, 0.162, w, h, 0.324)
      if (p.hood && (id === 'prepUp' || id === 'storageUp')) {
        const sign = id === 'prepUp' ? 1 : -1
        box(g, m.upper, x + sign * (w / 2 + 0.001), 1.52, 0.16, 0.002, 0.605, 0.32)
        if (p.hood !== 1 && p.cap <= 2) {
          const depth = p.cap === 1 ? 0.58 : 0.324
          box(
            g,
            p.cap === 2 ? m.upper : m.loft,
            x + sign * (w / 2 + 0.001),
            2.125,
            depth / 2,
            0.002,
            H - 2.125,
            depth,
          )
        }
      }
      face(g, id, 'upper', x, 1.52, w, h, 0.337)
    } else if (kind === 'niche') shelves(g, x, 1.52, w, h, 0.35, 'slot:' + id, fullHeight ? 3 : 2)
    else if (kind === 'rack')
      for (let a = 0; a < 2; a++) box(g, m.lower, x, 1.52 + a * 0.31, 0.144, w, 0.032, 0.285, 'slot:' + id)
    if (kind !== 'empty') {
      if (p.led) box(g, light, x, 1.516, 0.277, w, 0.006, 0.014, 'led')
      box(g, m.upper, x, 1.513, 0.172, w - 0.002, 0.008, 0.342)
    }
    if (!belowVents) cap(x, w, id)
  }
  function splash(parent, x, w, base = 0.895, h = 0.622) {
    const c = m.splash
    if (materials[c]?.type !== 'tile') {
      box(parent, c, x, base, 0.014, w, h, 0.023, 'splash')
      return
    }
    box(parent, '#b1aaa0', x, base, 0.01, w, h, 0.018, 'splash', 0)
    const n = Math.round(h / (c === 'tileZellige' ? 0.125 : 0.155)),
      cols = Math.round(w / (c === 'tileZellige' ? 0.125 : 0.294)),
      tw = w / cols,
      th = h / n
    for (let row = 0; row < n; row++)
      for (let j = 0; j <= cols; j++) {
        const l = (j - (row % 2 && c !== 'tileZellige' ? 0.5 : 0)) * tw,
          from = Math.max(l, 0),
          to = Math.min(w, l + tw)
        if (to - from > 0.01)
          box(
            parent,
            c,
            x - w / 2 + (from + to) / 2,
            base + 0.001 + row * th,
            0.021,
            to - from - 0.002,
            th - 0.002,
            0.009,
            'splash',
            0.001,
            false,
          )
      }
  }
  function hotWater() {
    const g = group(root, 0, 0, 0, 0, 'cover')
    model(g, 'tank', 0.34, 0, 0.328, 0.483, 1.163, 0.483, 'cover')
    model(g, 'boiler', 0.34, 1.395, 0.2, 0.473, 0.79, 0.369, 'cover')
    for (let i = 0; i < 3; i++) pole(g, 'white', 0.24 + i * 0.1, 1.08, 0.16, 0.013, 0.38)
    pole(g, 'white', 0.35, 2.16, 0.19, 0.074, 0.3)
    if (p.cover === 3 || before) return
    const c = m.lower
    box(g, c, 0.679, 0, 0.322, 0.022, H, 0.643)
    for (const x of [0.029, 0.646]) box(g, c, x, 0, 0.644, 0.058, H, 0.031)
    for (const y of [0, H - 0.065, 1.167]) box(g, c, 0.34, y, 0.643, 0.58, 0.064, 0.03)
    if (p.cover === 0)
      for (let i = 0; i < 19; i++)
        box(g, c, 0.069 + i * 0.0297, 0.055, 0.641, 0.018, H - 0.11, 0.037, null, 0.002, false)
    if (p.cover === 2)
      for (let i = 0; i < 59; i++)
        box(g, c, 0.34, 0.06 + i * 0.04, 0.637, 0.59, 0.029, 0.035, null, 0.002, false).rotation.x = 0.39
    if (p.cover === 1) {
      box(g, m.upper, 0.34, 0.04, 0.631, 0.57, H - 0.08, 0.022)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 64
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#504635'
      ctx.beginPath()
      ctx.arc(32, 32, 14, 0, Math.PI * 2)
      ctx.fill()
      const mesh = box(g, k.perforated(canvas), 0.34, 0.04, 0.644, 0.56, H - 0.08, 0.001, null, 0, false)
      mesh.castShadow = false
    }
  }
  function vents() {
    // Depth frames 104–108: centres ~70 and ~18 cm from the right corner
    // along the work wall. No rotation: the grilles face into the room (+Z).
    const g = group(upper, 0, 0, 0, 0, 'vent')
    const open = before || p.vent === 3
    const ribs = !open && p.vent === 2
    const boxed = !open && p.vent === 1
    const depth = open ? 0 : p.cap === 1 ? 0.604 : p.cap === 4 ? 0.54 : 0.35
    if (!open && p.vent >= 4) return ventScreen(upper, k, p, ventStart, depth)
    const finish = boxed ? m.loft : ribs ? m.lower : m.wall
    const bottom = 2.125,
      width = W - ventStart,
      center = ventStart + width / 2
    const xs = [W - 0.7, W - 0.18]
    const y = H - 0.16,
      w = 0.212,
      h = 0.263
    if (!open) {
      // Frame around the cutouts rather than running a solid cabinet through them.
      const strip = (left, right, base, height) =>
        box(g, finish, (left + right) / 2, base, depth / 2, right - left, height, depth)
      strip(ventStart, W, bottom, y - h / 2 - bottom)
      strip(ventStart, W, y + h / 2, H - y - h / 2)
      let left = ventStart
      for (const x of xs) {
        strip(left, x - w / 2, y - h / 2, h)
        left = x + w / 2
      }
      strip(left, W, y - h / 2, h)
      if (p.cap === 4) box(g, light, center, bottom - 0.003, 0.49, width, 0.005, 0.012)
    }
    for (const x of xs) {
      const trim = open ? 'white' : finish
      box(g, trim, x, y - h / 2, depth + 0.005, w, h, 0.016)
      box(g, 'line', x, y - 0.117, depth + 0.014, 0.19, 0.234, 0.004)
      if (ribs) {
        for (let i = 0; i < 9; i++)
          box(g, trim, x + (i - 4) * 0.021, y - 0.117, depth + 0.024, 0.013, 0.234, 0.018)
      } else {
        for (let i = 0; i < 16; i++)
          box(
            g,
            trim,
            x,
            y - 0.117 + i * 0.0146,
            depth + 0.021,
            0.19,
            0.01,
            0.012,
            null,
            0.002,
            false,
          ).rotation.x = 0.25
      }
    }
  }
  hotWater()
  vents()
  if (before) {
    for (const [x, w, h] of [
      [1.14, 0.86, 0.54],
      [2.12, 1.05, 0.77],
      [3.38, 1.42, 0.84],
    ]) {
      for (const u of [-1, 1])
        for (const v of [0.04, 0.54]) box(main, 'steel', x + u * (w / 2 - 0.015), 0, v, 0.026, h, 0.026)
      for (const y of [0.09, h - 0.035]) box(main, 'chalk', x, y, 0.29, w, 0.035, 0.56)
    }
    model(main, 'oven', 1.14, 0.54, 0.32, 0.6, 0.6, 0.56)
    model(main, 'hob', 2.12, 0.77, 0.29, 0.59, 0.078, 0.51)
    model(main, 'sink', 3.44, 0.84, 0.29, 0.67, 0.34, 0.49)
    shelves(turn, 1.44, 0.04, 0.76, 1.12, 0.36, 'micro', 3)
    model(turn, 'micro', 1.44, 1.16, 0.207, 0.51, 0.31, 0.405)
    return
  }
  if (tall) {
    if (placed) {
      box(upper, 'gap', 1, 1.99, 0.28, 0.62, 0.47, 0.56)
      face(upper, 'overFridge', 'loft', 1, 1.99, 0.62, 0.47, 0.574, false)
    } else {
      const x = 1
      box(main, 'gap', x, 0.084, 0.287, 0.619, H - 0.084, 0.57, 'oven')
      box(main, m.base, x, 0, 0.247, 0.62, 0.09, 0.49, 'base')
      for (const s of [-1, 1])
        box(main, m.lower, x + s * 0.303, 0.083, 0.303, 0.014, H - 0.083, 0.606, 'oven')
      face(main, 'towerLow', 'lower', x, 0.085, 0.594, 0.54, 0.59)
      if (p.oven === 0) model(main, 'oven', x, 0.626, 0.341, 0.592, 0.601, 0.565, 'oven')
      else face(main, 'towerMiddle', 'lower', x, 0.625, 0.594, 0.606, 0.59)
      if (p.micro === 0) {
        box(main, 'dark', x, 1.23, 0.57, 0.6, 0.378, 0.037, 'micro')
        model(main, 'micro', x, 1.241, 0.393, 0.567, 0.351, 0.433, 'micro')
      } else face(main, 'towerMicro', 'lower', x, 1.23, 0.594, 0.38, 0.59)
      face(upper, 'towerHigh', 'lower', x, 1.61, 0.594, H - 1.61, 0.59, false)
    }
  } else {
    base(main, 0.69, 1.31, 'exTower', 'doors')
    overhead(0.69, 1.31, 'exTowerUp')
  }
  for (const [id, , a, b] of bays) {
    base(main, a, b, id, current[id] || 'drawers')
    if (id === 'gas' && p.hood) {
      splash(main, (a + b) / 2, b - a, 1.517, 0.212)
      extractor(upper, k, p, a, b, face, cap)
    } else if (id !== 'corner') overhead(a, b, id + 'Up')
  }
  // The corner cupboard shares the ventilation band with the sink bay.
  overhead(3.52, W, 'cornerUp')
  box(main, m.top, (W + counterStart) / 2, 0.868, 0.314, W - counterStart, 0.032, 0.626, 'top', 0.005)
  splash(main, (counterStart + W) / 2, W - counterStart)
  shade(main, (counterStart + W) / 2, 1.42, 0.031, W - counterStart, 0.19, 0.43, true)
  model(main, 'hob', 2.12, 0.9, 0.312, 0.58, 0.079, 0.505, 'gas')
  if (corner) {
    const extra = p.fridge !== 1 && current.side2 !== 'empty',
      end = extra ? 1.88 : 1.26
    base(turn, 0.628, 1.26, 'side', p.sink === 2 ? 'doors' : current.side)
    if (extra) base(turn, 1.26, end, 'side2', current.side2)
    box(turn, m.lower, end - 0.009, 0.098, 0.295, 0.018, 0.77, 0.59, 'lower')
    box(turn, m.top, (0.627 + end) / 2, 0.868, 0.313, end - 0.627, 0.032, 0.626, 'top', 0.004)
    splash(turn, (end + 0.03) / 2, end - 0.03)
  }
  shade(main, 2.12, 0.901, 0.312, 1.05, 0.88, 0.68)
  const sx = p.sink === 2 ? 0.949 : p.sink === 1 ? 3.035 : 3.24
  model(
    p.sink === 2 ? turn : main,
    'sink',
    sx,
    0.902,
    0.318,
    p.sink === 2 ? 0.57 : 0.646,
    0.345,
    0.479,
    'sink',
  )
  if (p.micro === 1)
    model(main, 'micro', placed ? 1.56 : 1, 0.902, 0.263, placed ? 0.484 : 0.526, 0.327, 0.4, 'micro')
  if (p.plan === 2 && current.back !== 'empty') {
    const buff = group(root, 1.33, 0, 2.86, Math.PI)
    buff.scale.z = 0.6
    base(buff, 0, 0.6, 'back', current.back)
    box(buff, m.top, 0.3, 0.868, 0.31, 0.6, 0.032, 0.623, 'top')
    if (p.decor) model(buff, 'jars', 0.32, 0.9, 0.25, 0.32, 0.19, 0.16, 'slot:back')
  }
  if (p.decor) {
    if (!(p.micro === 1 && placed)) {
      for (const [i, x] of [1.507, 1.64].entries()) {
        const g = group(root, x, 0.905, 0.105 + i * 0.047, 0.07, 'top')
        g.rotation.x = 0.12
        box(g, i ? 'oakNatural' : 'walnut', 0, 0, 0, 0.193, 0.265 - i * 0.06, 0.023, null, 0.01)
        box(g, i ? 'oakNatural' : 'walnut', 0, 0.245 - i * 0.06, 0, 0.047, 0.096, 0.02, null, 0.009)
      }
      model(main, 'vase', 1.437, 0.903, 0.346, 0.335, 0.472, 0.32, 'top')
      shade(main, 1.437, 0.902, 0.346, 0.38, 0.34, 0.47)
    }
    if (p.sink !== 1) shade(main, 2.664, 0.902, 0.135, 0.55, 0.27, 0.68)
    if (p.sink !== 1) model(main, 'jars', 2.664, 0.901, 0.135, 0.323, 0.196, 0.103, 'top')
    else model(main, 'jars', 3.83, 0.901, 0.15, 0.32, 0.193, 0.107, 'top')
    if (corner && p.fridge !== 1 && current.side2 !== 'empty')
      shade(turn, 1.68, 0.902, 0.245, 0.31, 0.32, 0.82)
    if (corner && p.fridge !== 1 && current.side2 !== 'empty')
      model(turn, 'vase', 1.68, 0.903, 0.245, 0.358, 0.47, 0.34, 'top')
  }
}
