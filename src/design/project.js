import { styles } from './catalog.js'

export const W = 4.12,
  D = 2.86,
  H = 2.46
export const surfaces = {
  lower: 'Нижние шкафы',
  upper: 'Верхние шкафы',
  loft: 'Антресоли',
  top: 'Столешница',
  splash: 'Фартук',
  handle: 'Ручки',
  base: 'Цоколь',
  wall: 'Стены',
  floor: 'Пол',
  ceiling: 'Потолок',
  door: 'Дверь',
  table: 'Стол',
  chair: 'Стулья',
}
export const existing = {
  floor: 'floorOld',
  door: 'doorOld',
  table: 'tableOld',
  chair: 'chairOld',
  ceiling: 'ceilingOld',
}
export const options = {
  plan: ['Прямая', 'Угловая', 'В два ряда'],
  cover: ['Рейки', 'Перфорация', 'Жалюзи', 'Без экрана'],
  cap: ['Антресоли', 'Глубокие', 'Единый фасад', 'Добор', 'Короб с LED'],
  // Keep the first four indices stable for existing projects and shared URLs.
  vent: [
    'В тон стен',
    'В коробе',
    'Две вставки',
    'Открытые',
    'Ритм реек',
    'Теневые линии',
    'Латунная сетка',
    'Чёрные жалюзи',
  ],
  hood: ['Без вытяжки', 'Под фасадом', 'Стальная Т', 'Чёрное стекло', 'Каминная', 'Цилиндр'],
  sink: ['У угла', 'Левее на 20 см', 'На боковой стене'],
  oven: ['В пенале', 'Под плитой'],
  micro: ['В пенале', 'На столешнице'],
  fridge: ['У окна', 'У входа', 'Вместо пенала'],
  tablePos: ['Как сейчас', 'Ближе к окну', 'Вдоль стены'],
  front: ['flat', 'frame', 'rib'],
  grip: ['bar', 'knob', 'none'],
}
export const bays = [
  ['prep', 'Рабочая зона', 1.31, 1.81],
  ['gas', 'Плита', 1.81, 2.43],
  ['storage', 'Хранение', 2.43, 2.98],
  ['end', 'У мойки', 2.98, 3.52],
  ['corner', 'Угол', 3.52, W],
]
export const slotNames = {
  drawers: 'Ящики',
  doors: 'Тумба',
  open: 'Полки',
  empty: 'Свободно',
  closet: 'Шкаф',
  niche: 'Ниша',
  rack: 'Две полки',
}
export function applyStyle(p, i) {
  const { name, front, grip, ...mat } = styles[i]
  Object.assign(p, { style: i, front, grip, overrides: {}, mat: { ...p.mat, ...mat, base: mat.lower } })
}
export function project() {
  const p = {
    mat: { ...existing },
    plan: 1,
    cover: 0,
    cap: 0,
    vent: 4,
    hood: 1,
    sink: 0,
    oven: 0,
    micro: 0,
    fridge: 0,
    tablePos: 0,
    led: true,
    decor: true,
    slots: {},
    cloth: true,
  }
  applyStyle(p, 0)
  return p
}
export function configure(p, key, value) {
  p[key] = value
  if (key === 'plan' && value !== 1 && p.sink === 2) p.sink = 0
  if (key === 'sink' && value === 2) p.plan = 1
  if (key === 'fridge' && value === 2) {
    p.oven = 1
    p.micro = 1
  }
  if ((key === 'oven' || key === 'micro') && value === 0 && p.fridge === 2) p.fridge = 0
  if (key === 'fridge' && value === 1 && p.plan === 1 && p.sink === 2) p.sink = 0
  if (key === 'sink' && value === 2 && p.fridge === 1) p.fridge = 0
  if (key === 'plan' && value === 2 && p.tablePos === 1) p.tablePos = 0
  if (key === 'tablePos' && value === 1 && p.plan === 2) p.plan = 1
  if (key === 'tablePos' && value === 2 && p.fridge === 1) p.fridge = 0
  if (key === 'fridge' && value === 1 && p.tablePos === 2) p.tablePos = 0
}
export function slots(p) {
  const list = []
  function add(id, name, group, def, choices) {
    list.push({ id, name, group, value: p.slots[id] ?? def, choices })
  }
  for (const [id, title] of bays) {
    if (id !== 'gas' && id !== 'corner')
      add(id, title, 'lower', id === 'end' ? 'doors' : 'drawers', ['drawers', 'doors', 'open'])
    if (id !== 'corner' && !(id === 'gas' && p.hood))
      add(id + 'Up', title, 'upper', id === 'end' ? 'niche' : 'closet', [
        'closet',
        'niche',
        'rack',
        'empty',
      ])
  }
  if (p.plan === 1) {
    add('side', 'Угловое крыло', 'lower', 'doors', ['doors', 'drawers', 'open'])
    if (p.fridge !== 1) add('side2', 'У входа', 'lower', 'drawers', ['doors', 'drawers', 'open', 'empty'])
  }
  if (p.plan === 2) add('back', 'Буфет напротив', 'lower', 'doors', ['doors', 'drawers', 'open', 'empty'])
  return list
}
export function dining(p) {
  return [
    [1.98, 2.24, 0],
    [1.74, 2.24, 0],
    [2.12, 2.43, Math.PI / 2],
  ][p.tablePos]
}
export function obstacles(p) {
  const [x, z, r] = dining(p),
    dx = r ? 0.68 : 0.41,
    dz = r ? 0.41 : 0.62
  const walls = [
    [0, W, 0, 0.65],
    [x - dx, x + dx, z - dz, z + dz],
    [0, 0.16, 0.76, 2.08],
  ]
  if (p.plan === 1)
    walls.push([W - 0.62, W, 0.6, p.fridge === 1 || p.slots.side2 === 'empty' ? 1.26 : 1.88])
  if (p.plan === 2 && p.slots.back !== 'empty') walls.push([0.73, 1.33, 2.4, D])
  if (p.fridge === 0) walls.push([0, 0.71, 2.16, D])
  if (p.fridge === 1) walls.push([W - 0.69, W, 1.26, 1.91])
  if (!r) walls.push([x - 0.85, x - 0.4, z - 0.23, z + 0.23], [x + 0.4, x + 0.85, z - 0.23, z + 0.23])
  else walls.push([x - 0.54, x + 0.54, z - 0.83, z - 0.4])
  return walls
}
