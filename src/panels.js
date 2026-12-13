import {
  Box,
  PencilRuler,
  Footprints,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Camera,
  Save,
  ChevronDown,
  Palette,
  SwatchBook,
  PanelsTopLeft,
  SlidersHorizontal,
  Check,
  Plus,
  Minus,
  Focus,
  Maximize2,
  Minimize2,
  Columns2,
  X,
  ChevronRight,
  Info,
  FolderOpen,
  Trash2,
  ArrowLeft,
  LayoutGrid,
  Layers,
  Settings2,
  Ruler,
  AirVent,
  Refrigerator,
  RotateCcw,
  Armchair,
  CookingPot,
  ImageDown,
  PanelTop,
  Link2,
  LampCeiling,
  Blinds,
  BookOpen,
} from 'lucide'
import { materials, styles } from './design/catalog.js'
import { existing, surfaces, slots, slotNames, options } from './design/project.js'

const icons = {
  Box,
  PencilRuler,
  Footprints,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Camera,
  Save,
  ChevronDown,
  Palette,
  SwatchBook,
  PanelsTopLeft,
  SlidersHorizontal,
  Check,
  Plus,
  Minus,
  Focus,
  Maximize2,
  Minimize2,
  Columns2,
  X,
  ChevronRight,
  Info,
  FolderOpen,
  Trash2,
  ArrowLeft,
  LayoutGrid,
  Layers,
  Settings2,
  Ruler,
  AirVent,
  Refrigerator,
  RotateCcw,
  Armchair,
  CookingPot,
  ImageDown,
  PanelTop,
  Link2,
  LampCeiling,
  Blinds,
  BookOpen,
}
export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${icons[
    name
  ]
    .map(
      ([tag, attr]) =>
        `<${tag} ${Object.entries(attr)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`
}
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const action = (a, text, cls = '', active) =>
  `<button data-action="${a}" class="${cls}" ${active === undefined ? '' : `aria-pressed="${active}"`}>${text}</button>`
const tabs = [
  ['styles', 'Palette', 'Стили'],
  ['materials', 'SwatchBook', 'Материалы'],
  ['modules', 'PanelsTopLeft', 'Модули'],
  ['details', 'SlidersHorizontal', 'Детали'],
]
export const tabBar = (tab) =>
  tabs.map(([id, i, name]) => action('tab:' + id, icon(i, 22) + name, '', tab === id)).join('')
const finish = (id) => materials[id] ?? { color: id, name: id.toUpperCase(), type: 'plain' }
export function swatch(id) {
  const c = finish(id),
    map =
      c.type === 'wood'
        ? 'oak'
        : c.type === 'tile'
          ? 'stone'
          : c.type === 'stone'
            ? id.startsWith('marble')
              ? 'marble'
              : id === 'terrazzo'
                ? 'terrazzo'
                : 'stone'
            : ''
  return `<span class="swatch ${c.type}" style="--tone:${c.color};${map ? `--map:url('${new URL(`./maps/${map}.webp`, document.baseURI).href}')` : ''}"></span>`
}
const filters = ['Все', 'Светлые', 'Тёмные', 'Цветные']
const groups = [
  [0, 1, 2, 6],
  [4, 7, 10, 11],
  [3, 5, 8, 9, 12, 13, 14, 15],
]
function gallery(p, ui) {
  const list = ui.filter ? groups[ui.filter - 1] : styles.map((_, i) => i)
  return `<h1>Стили кухни <small>${list.length}</small></h1><div class="filters">${filters.map((name, i) => action('filter:' + i, name, 'chip', ui.filter === i)).join('')}</div><div class="gallery">${list
    .map((i) => {
      const s = styles[i]
      return action(
        'style:' + i,
        `<div class="render"><img src="./styles/${i}.webp" alt="" width="420" height="288"><span class="selected">${icon('Check', 14)}</span></div><b>${s.name}</b><div class="palette">${[s.lower, s.upper, s.top, s.splash, s.handle].map(swatch).join('')}</div>`,
        'card',
        i === p.style,
      )
    })
    .join('')}</div>`
}
function row(a, image, title, sub = '') {
  return action(
    a,
    `${image}<span>${title}${sub ? `<small>${sub}</small>` : ''}</span>${icon('ChevronRight', 17)}`,
    'row',
  )
}
const heading = (name, actionId = 'back') =>
  `<div class="heading"><button data-action="${actionId}" aria-label="Назад">${icon('ArrowLeft')}</button><h1>${name}</h1></div>`
const typeNames = {
  plain: 'Эмали',
  wood: 'Дерево',
  tile: 'Плитка',
  stone: 'Камень',
  metal: 'Металл',
  glass: 'Стекло',
}
function palette(p, ui) {
  if (!ui.surface)
    return (
      '<h1>Материалы</h1><p>Выберите поверхность здесь или коснитесь её в 3D.</p>' +
      Object.entries(surfaces)
        .map(([id, name]) => row('surface:' + id, swatch(p.mat[id]), name, finish(p.mat[id]).name))
        .join('')
    )
  const s = ui.surface,
    active = ui.face ? p.overrides[ui.face] || p.mat[s] : p.mat[s]
  const types =
    s === 'handle'
      ? ['metal', 'plain', 'wood']
      : ['floor', 'splash', 'top'].includes(s)
        ? ['stone', 'tile', 'wood', 'plain']
        : ['plain', 'wood', 'glass', 'metal', 'stone', 'tile']
  return (
    heading(ui.face ? 'Фасад' : surfaces[s]) +
    (ui.face
      ? `<div class="scope">${action('scope:one', 'Этот фасад', 'chip', true)}${action('scope:all', 'Весь ряд', 'chip', false)}</div>`
      : '') +
    `<div class="now">${swatch(active)}<span>${finish(active).name}</span><label class="tint">Свой цвет<input type="color" id="tint" value="${finish(active).color}"></label></div>` +
    (existing[s] ? action('restore:' + s, icon('RotateCcw', 16) + ' Как сейчас', 'link') : '') +
    (ui.face && p.overrides[ui.face]
      ? action('same', icon('RotateCcw', 16) + ' Как у всего ряда', 'link')
      : '') +
    (ui.slot ? row('slot:' + ui.slot, icon('PanelsTopLeft'), 'Заменить модуль') : '') +
    types
      .map(
        (type) =>
          `<h2>${typeNames[type]}</h2><div class="chips">${Object.entries(materials)
            .filter(([, c]) => c.type === type)
            .map(([id, c]) =>
              action(
                'mat:' + id,
                `${swatch(id)}<span class="selected">${icon('Check', 13)}</span><span>${c.name}</span>`,
                'sample',
                id === active,
              ),
            )
            .join('')}</div>`,
      )
      .join('')
  )
}
const labels = { front: ['Гладкие', 'Рамочные', 'Рифлёные'], grip: ['Скобы', 'Кнопки', 'Без ручек'] }
const choices = (p, key, name, symbol) =>
  `<section class="choice" id="option-${key}"><h2>${icon(symbol, 18)}${name}</h2><div class="scope">${options[key].map((v, i) => action('option:' + key + ':' + i, labels[key]?.[i] || v, 'chip', labels[key] ? p[key] === v : p[key] === i)).join('')}</div></section>`
const toggle = (p, key, name) =>
  action('toggle:' + key, `<span>${name}</span><span class="toggle"></span>`, 'switch', p[key])
const planIcons = ['M3 5H31', 'M3 5H31V18', 'M3 5H31 M3 18H14']
function modules(p, ui) {
  const all = slots(p),
    item = all.find((s) => s.id === ui.slot)
  if (item)
    return (
      heading(item.name) +
      `<p>${surfaces[item.group]}</p>` +
      item.choices
        .map((ch) =>
          action(
            `replace:${item.id}:${ch}`,
            `${icon(ch === 'empty' ? 'Plus' : 'PanelsTopLeft')}<span>${slotNames[ch]}</span>${item.value === ch ? icon('Check') : ''}`,
            'row',
            ch === item.value,
          ),
        )
        .join('') +
      `<p>Границы модуля заданы планировкой. Соседние шкафы и коммуникации останутся на месте.</p>`
    )
  return (
    `<h1>Модули</h1><p>Коснитесь значка на кухне, чтобы выбрать наполнение. Плюс отмечает свободное место.</p><h2>Планировка</h2><div class="plans">${options.plan.map((name, i) => action('option:plan:' + i, `<svg width="38" height="26" viewBox="0 0 34 24"><path d="${planIcons[i]}" fill="none" stroke="currentColor" stroke-width="5"/></svg>${name}`, '', i === p.plan)).join('')}</div>` +
    `<p>${['Вся рабочая поверхность вдоль одной стены.', 'Дополнительная столешница до дверного проёма.', 'Неглубокий буфет на стене напротив плиты.'][p.plan]}</p>` +
    choices(p, 'sink', 'Мойка', 'CookingPot') +
    row('air:hood', icon('AirVent'), 'Вытяжка над плитой', options.hood[p.hood]) +
    choices(p, 'oven', 'Духовка', 'PanelTop') +
    choices(p, 'micro', 'Микроволновка', 'Box') +
    choices(p, 'fridge', 'Холодильник', 'Refrigerator') +
    `<p>Пенал вмещает духовку с СВЧ или холодильник. Мойка на боковой стене требует угловой кухни. Связанные настройки меняются вместе.</p>` +
    ['upper', 'lower']
      .map(
        (key) =>
          `<h2>${surfaces[key]}</h2>` +
          all
            .filter((s) => s.group === key)
            .map((s) =>
              row(
                'slot:' + s.id,
                icon(s.value === 'empty' ? 'Plus' : 'PanelsTopLeft'),
                s.name,
                slotNames[s.value],
              ),
            )
            .join(''),
      )
      .join('') +
    `<p>Тумбу «Хранение» можно выделить под комбайн и сушилку. Подберите дверцу вместо ящиков, если технике нужна высота.</p>`
  )
}
function airChoices(p, key, title, symbol) {
  const order = key === 'vent' ? [4, 5, 6, 7, 0, 1, 2, 3] : [1, 2, 3, 4, 5, 0]
  const cards = order
    .map((i) =>
      action(
        'option:' + key + ':' + i,
        `<div class="render"><img alt="" src="./air/${key}${i}.webp"><span class="selected">${icon('Check', 14)}</span></div><b>${options[key][i]}</b>`,
        'card',
        p[key] === i,
      ),
    )
    .join('')
  return `<section class="choice" id="option-${key}">
    <div class="air-head"><h2>${icon(symbol, 18)}${title}</h2>
      ${action('inspect:' + key, icon('Focus', 16) + ' Ближе', 'link')}
    </div>
    <div class="gallery air-grid">${cards}</div>
  </section>`
}
function details(p) {
  return (
    `<h1>Детали</h1>` +
    airChoices(p, 'vent', 'Решётки над мойкой', 'AirVent') +
    airChoices(p, 'hood', 'Вытяжка над плитой', 'CookingPot') +
    '<p>Вытяжка заменит шкаф над плитой. Выберите «Без вытяжки», чтобы вернуть его. Подключение к решёткам не предполагается.</p>' +
    choices(p, 'cover', 'Бойлер и котёл', 'Blinds') +
    choices(p, 'cap', 'Шкафы до потолка', 'Layers') +
    '<p class="note">Это эскизы. До монтажа специалист должен проверить вентиляцию, тягу котла, расстояние до газовой плиты и доступ к обоим приборам.</p>' +
    choices(p, 'front', 'Фасады', 'PanelTop') +
    choices(p, 'grip', 'Ручки', 'Settings2') +
    choices(p, 'tablePos', 'Обеденный стол', 'Armchair') +
    toggle(p, 'led', 'Подсветка фартука') +
    toggle(p, 'decor', 'Декор и посуда') +
    toggle(p, 'cloth', 'Дорожка на столе') +
    `<h2>${icon('Ruler', 18)}Размеры по скану</h2><p>Около 4,12 × 2,86 м. Потолок — 2,46 м. Площадь — 11,8 м². Размеры ориентировочные, не для заказа мебели.</p>`
  )
}
export const content = (p, ui) =>
  ({ styles: gallery, materials: palette, modules, details })[ui.tab](p, ui)
