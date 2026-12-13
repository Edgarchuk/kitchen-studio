import { W, D, H, dining } from './design/project.js'
import { materials } from './design/catalog.js'
export function room(root, k, p) {
  const { box, group, model, pole, shade, sky, night, basic } = k,
    m = p.mat
  const sides = {}
  for (const id of [
    'left',
    'right',
    'back',
    'front',
    'ceiling',
    'fridge',
    'dining',
    'upper',
    'door',
    'pendant',
  ])
    sides[id] = group(root)
  const { left, right, front, back, ceiling, door } = sides
  const half = Math.PI / 2
  box(front, m.wall, W / 2, 0, -0.05, W, H, 0.1, 'wall', 0, false)
  box(back, m.wall, W / 2, 0, D + 0.05, W, H, 0.1, 'wall', 0, false)
  box(ceiling, m.ceiling, W / 2, H, D / 2, W + 0.2, 0.08, D + 0.2, 'ceiling', 0, false)
  for (const a of [1, 2, 3])
    for (const b of [1, 2.1])
      pole(
        ceiling,
        basic(night ? '#ffe0ae' : '#fffdf3'),
        a,
        H - 0.012,
        b,
        0.05,
        0.012,
        'ceiling',
      ).castShadow = false
  box(root, 'sand', W / 2, -0.035, D / 2, W, 0.03, D, 'floor', 0, false)
  const wood = materials[m.floor]?.type === 'wood',
    dw = wood ? 0.19 : 0.31
  for (let i = 0; i < Math.ceil(W / dw); i++) {
    const w = Math.min(dw, W - i * dw),
      span = wood ? 1.38 : 0.79
    for (let j = (-(i % 3) * span) / 3; j < D; j += span) {
      const lo = Math.max(0, j),
        hi = Math.min(D, j + span)
      if (hi - lo < 0.005) continue
      box(
        root,
        m.floor,
        i * dw + w / 2,
        -0.006,
        (lo + hi) / 2,
        w - 0.002,
        0.006,
        hi - lo - 0.002,
        'floor',
        0,
        false,
      )
    }
  }
  // Wall facing the window: the opening starts just after the return.
  for (const [z, d, y, h] of [
    [0.9575, 1.915, 0, H],
    [2.795, 0.13, 0, H],
    [2.3225, 0.815, 2.06, H - 2.06],
  ])
    box(right, m.wall, W + 0.05, y, z, 0.1, h, d, 'wall', 0, false)
  const doorFrame = group(door, W - 0.012, 0, 2.323, -half, 'door')
  box(doorFrame, m.door, 0, 0, 0, 0.81, 2.06, 0.046)
  for (const x of [-0.43, 0.43]) box(doorFrame, m.door, x, 0, 0.017, 0.068, 2.12, 0.032)
  box(doorFrame, m.door, 0, 2.06, 0.017, 0.8, 0.06, 0.032)
  box(doorFrame, 'smokeGlass', 0, 0.49, 0.024, 0.52, 1.36, 0.018)
  box(doorFrame, 'steel', 0.29, 1, 0.08, 0.14, 0.026, 0.034, null, 0.01)
  for (const [z, d, y, h] of [
    [0.36, 0.72, 0, H],
    [2.49, 0.74, 0, H],
    [1.42, 1.4, 0, 0.84],
    [1.42, 1.4, 2.19, H - 2.19],
  ])
    box(left, m.wall, -0.05, y, z, 0.1, h, d, 'wall', 0, false)
  box(left, night ? basic('#3f5069') : sky, -0.12, 0.82, 1.42, 0.015, 1.4, 1.46, 'window', 0, false)
  for (const z of [0.744, 1.41, 2.096])
    box(left, 'white', -0.05, 0.84, z, 0.13, 1.35, 0.055, 'window', 0.003, false)
  for (const y of [0.84, 2.13])
    box(left, 'white', -0.055, y, 1.42, 0.13, 0.06, 1.4, 'window', 0.003, false)
  box(left, 'white', 0.015, 0.82, 1.42, 0.32, 0.045, 1.5, 'window')
  for (let i = 0; i < 13; i++)
    box(left, 'white', 0.082, 0.14, 0.91 + i * 0.083, 0.123, 0.56, 0.08, 'radiator', 0.014)
  if (p.decor) model(left, 'vase', 0.076, 0.865, 1.76, 0.29, 0.4, 0.32, 'window')
  box(back, 'white', W / 2, 0, D - 0.01, W, 0.075, 0.02, 'wall')
  box(right, 'white', W - 0.011, 0, 1.26, 0.022, 0.075, 1.23, 'wall')
  const fridge =
    p.fridge === 0 ? [0.365, 2.505, half] : p.fridge === 1 ? [W - 0.34, 1.587, -half] : [1, 0.334, 0]
  model(sides.fridge, 'fridge', fridge[0], 0.003, fridge[1], 0.615, 1.97, 0.659, 'fridge', fridge[2])
  shade(sides.fridge, fridge[0], 0.001, fridge[1], 1.28, 1.18, 0.56)
  const [tx, tz, rot] = dining(p),
    t = group(sides.dining, tx, 0, tz, rot, 'table')
  shade(t, 0, 0.002, 0, 2.35, 2.4, 0.36)
  box(t, m.table, 0, 0.725, 0, 0.795, 0.041, 1.2, 'table', 0.013)
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(t, 'cord', a * 0.322, 0, b * 0.51, 0.039, 0.73, 0.039)
      shade(t, a * 0.322, 0.002, b * 0.51, 0.31, 0.31, 0.47)
    }
    const c = rot
      ? group(t, -0.6, 0, a * 0.33, half, 'chair')
      : group(t, a * 0.61, 0, 0, -a * half, 'chair')
    box(c, m.chair, 0, 0.438, 0, 0.423, 0.034, 0.41, null, 0.016)
    box(c, m.chair, 0, 0.656, -0.215, 0.43, 0.185, 0.032, null, 0.015).rotation.x = -0.11
    for (const u of [-0.18, 0.18]) {
      for (const v of [-1, 1]) {
        const leg = box(c, 'cord', u, 0.003, 0, 0.022, 0.62, 0.024)
        leg.rotation.x = v * 0.735
      }
      box(c, 'cord', u, 0.45, -0.195, 0.021, 0.245, 0.023).rotation.x = -0.11
    }
  }
  if (p.cloth) {
    box(t, '#b4a48f', 0, 0.767, 0, 0.385, 0.005, 1.215, 'table')
    for (const end of [-1, 1]) box(t, '#b4a48f', 0, 0.58, end * 0.604, 0.385, 0.19, 0.007, 'table')
  }
  if (p.decor) {
    model(t, 'bowl', 0.01, 0.774, -0.06, 0.32, 0.165, 0.31, 'table')
    shade(t, 0.01, 0.775, -0.06, 0.49, 0.43, 0.78)
  }
  return sides
}
