import { H, W } from './design/project.js'

// A decorative screen spans the two existing openings; no extra wall outlet is assumed.
export function ventScreen(parent, k, p, left, depth) {
  const { box, group, light } = k,
    m = p.mat
  const width = W - left,
    bottom = 2.125,
    h = H - bottom
  const g = group(parent, left + width / 2, bottom, depth, 0, 'vent')
  const ribs = p.vent === 4,
    shadow = p.vent === 5,
    mesh = p.vent === 6
  const finish = ribs ? 'oakNatural' : shadow ? m.loft : mesh ? 'satinBrass' : 'metalBlack'
  // Recessed cavity. The inset, rather than a pair of white covers, shows between slats.
  box(g, '#201e1b', 0, 0.001, -0.07, width - 0.004, h - 0.002, 0.008)
  for (const sign of [-1, 1]) {
    box(g, finish, sign * (width / 2 - 0.009), 0, -depth / 2, 0.017, h, depth)
    box(g, finish, 0, sign === 1 ? h - 0.017 : 0, -depth / 2, width - 0.018, 0.017, depth)
  }
  if (p.cap === 4) box(g, light, 0, -0.003, -0.05, width, 0.005, 0.012)
  if (ribs) {
    const n = 36,
      pitch = (width - 0.036) / n
    for (let i = 0; i < n; i++)
      box(g, finish, (i - (n - 1) / 2) * pitch, 0.016, -0.016, 0.018, h - 0.032, 0.036, null, 0.003, false)
  } else if (mesh) {
    // Repeated diamond pattern with alpha cutouts instead of hundreds of separate bars.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const ctx = canvas.getContext('2d')
    ctx.strokeStyle = '#c69b58'
    ctx.lineWidth = 17
    ctx.moveTo(0, 0)
    ctx.lineTo(96, 96)
    ctx.moveTo(96, 0)
    ctx.lineTo(0, 96)
    ctx.stroke()
    const material = k.perforated(canvas)
    material.map.repeat.set(48, 13)
    box(g, material, 0, 0.017, -0.008, width - 0.034, h - 0.034, 0.003, null, 0, false)
    for (const x of [-0.19, 0.19]) box(g, finish, x, 0.012, -0.003, 0.014, h - 0.024, 0.01)
  } else {
    const n = shadow ? 5 : 12,
      step = (h - 0.034) / n
    for (let i = 0; i < n; i++) {
      const bar = box(
        g,
        finish,
        0,
        0.017 + i * step,
        -0.013,
        width - 0.034,
        step - (shadow ? 0.014 : 0.011),
        0.029,
        null,
        0.002,
        false,
      )
      if (!shadow) bar.rotation.x = 0.33
    }
  }
}

// All variants replace the same 62 cm overhead bay, not the fixed gas hob.
export function extractor(parent, k, p, start, end, face, cap) {
  const { box, pole, group, model, light } = k
  const x = (start + end) / 2,
    w = end - start,
    base = 1.73,
    height = H - base
  const g = group(parent, x, base, 0, 0, 'hood')
  if (p.hood === 1) {
    const panelHeight = p.cap === 2 ? height : 2.125 - base
    box(g, 'gap', 0, 0.031, 0.162, w, panelHeight - 0.031, 0.324)
    face(g, 'gasUp', 'upper', 0, 0.031, w, panelHeight - 0.031, 0.337, false)
    cap(x, w, 'gasUp')
    box(g, 'steel', 0, 0.002, 0.21, w - 0.012, 0.034, 0.412)
    box(g, 'metalBlack', 0, 0.008, 0.419, w - 0.02, 0.022, 0.008)
    for (let i = 0; i < 4; i++) box(g, 'nickel', 0.184 + i * 0.022, 0.015, 0.424, 0.012, 0.007, 0.003)
    for (let i = 0; i < 10; i++) box(g, 'graphite', 0, 0.001, 0.083 + i * 0.022, w - 0.084, 0.003, 0.012)
    box(g, light, 0, 0, 0.36, w - 0.095, 0.005, 0.018)
  } else if (p.hood === 5) {
    pole(g, 'metalBlack', 0, 0.025, 0.225, 0.188, height - 0.025)
    pole(g, 'satinBrass', 0, 0.007, 0.225, 0.189, 0.025)
    pole(g, 'graphite', 0, 0.001, 0.225, 0.177, 0.009)
    for (const a of [-1, 1]) pole(g, light, a * 0.097, 0, 0.302, 0.027, 0.005)
    for (let i = -1; i <= 1; i++) box(g, 'satinBrass', i * 0.026, 0.057, 0.413, 0.011, 0.011, 0.003)
  } else {
    const [key, d] = { 2: ['hoodSteel', 0.5], 3: ['hoodAngle', 0.41], 4: ['hoodClassic', 0.49] }[p.hood]
    model(g, key, 0, 0, d / 2 + 0.006, 0.596, height, d, 'hood')
  }
}
