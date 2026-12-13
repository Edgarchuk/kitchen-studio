import './style.css'
import {
  bays,
  project,
  applyStyle,
  configure,
  existing,
  options,
  slots,
  surfaces,
} from './design/project.js'
import { styles, materials } from './design/catalog.js'
import { content, icon, esc, action, tabBar } from './panels.js'
import { viewport } from './view.js'

const $ = (s) => document.querySelector(s),
  btn = (a) => $(`[data-action="${a}"]`),
  panel = $('#panel'),
  dialog = $('dialog'),
  body = document.body
for (const el of document.querySelectorAll('i[data-icon]')) el.outerHTML = icon(el.dataset.icon)
let view,
  p = project(),
  title = 'Моя кухня',
  saved = [],
  night = false,
  before = false,
  mode = 'orbit',
  timer
const ui = { tab: 'styles', filter: 0 },
  past = [],
  future = []
function toast(msg) {
  $('#toast').textContent = msg
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').textContent = ''), 2900)
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('forma-1:' + key))
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    localStorage.setItem('forma-1:' + key, JSON.stringify(value))
    return true
  } catch {
    toast('Память браузера недоступна. Скопируйте ссылку в «Моих проектах».')
    return false
  }
}
const validSurface = (id) =>
  typeof id === 'string' && (Object.hasOwn(materials, id) || /^#[a-f0-9]{6}$/i.test(id))
function fromHash() {
  if (!location.hash.startsWith('#v1=')) return
  try {
    const o = JSON.parse(atob(location.hash.slice(4))),
      clean = project()
    if (!Number.isInteger(o.style) || !styles[o.style]) throw Error()
    applyStyle(clean, o.style)
    for (const [key, values] of Object.entries(options)) {
      const val = key === 'hood' && o.hood === undefined ? 0 : o[key],
        i = typeof clean[key] === 'number' ? val : values.indexOf(val)
      if (!Number.isInteger(i) || i < 0 || i >= values.length) throw Error()
      configure(clean, key, val)
    }
    for (const key of ['led', 'decor', 'cloth']) clean[key] = !!o[key]
    for (const key in clean.mat) if (validSurface(o.mat[key])) clean.mat[key] = o.mat[key]
    for (const [key, v] of Object.entries(o.overrides))
      if (/^[a-zA-Z0-9]{1,24}$/.test(key) && validSurface(v)) clean.overrides[key] = v
    for (const s of slots(clean)) if (s.choices.includes(o.slots[s.id])) clean.slots[s.id] = o.slots[s.id]
    return clean
  } catch {
    toast('Не удалось открыть этот вариант кухни')
  }
}
// Older drafts have a normal cupboard above the hob. Preserve it until a hood is selected.
function upgrade(data) {
  data.hood ??= 0
  return data
}
saved = read('projects') || []
const draft = read('draft'),
  shared = fromHash()
if (shared) {
  p = shared
  title = 'Вариант по ссылке'
  history.replaceState(null, '', location.pathname + location.search)
} else if (draft) {
  p = upgrade(draft.p)
  title = draft.title
}
window.addEventListener('hashchange', () => {
  const variant = fromHash()
  if (!variant) return
  history.replaceState(null, '', location.pathname + location.search)
  title = 'Вариант по ссылке'
  change(() => (p = variant))
  openTab('styles')
})
panel.addEventListener('change', (e) => {
  if (e.target.matches('#tint') && validSurface(e.target.value)) handle('mat:' + e.target.value)
})
function pins() {
  if (!view) return
  document.querySelectorAll('.pin').forEach((el) => el.remove())
  let items = []
  if (ui.tab === 'modules' && !ui.slot) {
    for (const slot of slots(p)) {
      const bay = bays.find(([id]) => id === slot.id.replace(/Up$/, '')),
        upper = slot.group === 'upper'
      const x = bay ? (bay[2] + bay[3]) / 2 : slot.id === 'back' ? 1.04 : 3.72
      const z = bay ? (upper ? 0.38 : 0.5) : slot.id === 'back' ? 2.54 : slot.id === 'side' ? 1.02 : 1.55
      const node = document.createElement('button')
      node.className = 'pin'
      node.hidden = true
      node.dataset.action = 'pin:' + slot.id
      node.innerHTML = icon(slot.value === 'empty' ? 'Plus' : 'PanelsTopLeft', 16)
      node.title = surfaces[slot.group] + ' · ' + slot.name
      node.setAttribute('aria-label', node.title)
      $('#scene').insertBefore(node, $('.modes'))
      items.push({ node, x, y: upper ? 1.83 : slot.id === 'back' ? 1.05 : 0.86, z, upper })
    }
  }
  view.mark(items)
}
function editor(top = false) {
  pins()
  const offset = top ? 0 : panel.scrollTop,
    focus = document.activeElement?.dataset.action
  $('#tabs').innerHTML = tabBar(ui.tab)
  panel.innerHTML = content(p, ui)
  panel.scrollTop = offset
  if (focus && document.querySelector(':focus-visible') === null && document.activeElement === body)
    btn(focus)?.focus({ preventScroll: true })
  btn('undo').disabled = !past.length
  btn('redo').disabled = !future.length
  $('#project').textContent = title
}
function openTab(tab, extra = {}) {
  Object.assign(ui, { tab, surface: null, slot: null, face: null }, extra)
  body.classList.remove('collapse', 'expand')
  editor(true)
}
function refresh() {
  view?.rebuild(p, night, before)
  body.classList.toggle('original', before)
  btn('compare').setAttribute('aria-pressed', before)
  $('.compare span').textContent = before ? 'К проекту' : 'До / После'
  note()
}
let noteTimer
function note() {
  clearTimeout(noteTimer)
  if (mode === 'walk' && !before) noteTimer = setTimeout(() => ($('#view-note').textContent = ''), 3800)
  $('#view-note').textContent = before
    ? 'До ремонта · реконструкция по скану'
    : mode === 'plan'
      ? '≈ 4,12 × 2,86 м  ·  11,8 м²'
      : mode === 'walk'
        ? 'Осмотр — свайп · шаг — джойстик или WASD'
        : ''
}
function change(update) {
  const old = structuredClone(p)
  update()
  if (JSON.stringify(p) !== JSON.stringify(old)) {
    past.push(old)
    if (past.length > 60) past.shift()
    future.length = 0
  }
  commit()
}
function commit() {
  before = false
  refresh()
  write('draft', { p, title })
  editor()
}
function pick(tag) {
  if (body.classList.contains('expand')) return
  const [key, g, id] = tag.split(':')
  if (key === 'face') {
    const slot = slots(p).find((s) => s.id === id || s.id === id.replace(/\d$/, ''))?.id
    openTab('materials', { surface: g, face: id, slot })
    return
  }
  if (key === 'slot' && slots(p).some((s) => s.id === g)) {
    openTab('modules', { slot: g })
    return
  }
  if (surfaces[key]) {
    openTab('materials', { surface: key })
    return
  }
  if (key === 'gas') return pick('hood')
  if (key === 'window' || key === 'radiator') {
    toast(
      {
        window: 'Окно остаётся на месте',
        radiator: 'Радиатор остаётся на месте',
      }[key],
    )
    return
  }
  const target = ['fridge', 'oven', 'micro', 'sink'].includes(key) ? 'modules' : 'details'
  openTab(target)
  const section = $('#option-' + key)
  if (section) {
    panel.scrollTop = section.offsetTop - 15
    section.classList.add('flash')
  }
}
function show(name, html) {
  dialog.innerHTML = `<div class="modal-head"><h2 id="modal-title">${name}</h2><button data-action="close" aria-label="Закрыть">${icon('X')}</button></div>${html}`
  if (!dialog.open) dialog.showModal()
}
function save() {
  show(
    'Сохранить вариант',
    `<form><label for="name">Название</label><input id="name" required maxlength="60" autocomplete="off" value="${esc(title === 'Моя кухня' ? styles[p.style].name : title)}"><p>Новая копия останется в этом браузере. Для другого устройства скопируйте ссылку в «Моих проектах».</p><button class="primary" type="submit">${icon('Save')}Сохранить</button></form>`,
  )
  $('#name').select()
  $('dialog form').onsubmit = (e) => {
    e.preventDefault()
    const name = $('#name').value.trim()
    if (!name) return
    const list = [
      { title: name, p: structuredClone(p), date: new Date().toLocaleDateString('ru') },
      ...saved,
    ]
    if (!write('projects', list)) return
    saved = list
    title = name
    write('draft', { title, p })
    editor()
    dialog.close()
    toast('Вариант сохранён')
  }
}
function projects() {
  show(
    'Мои проекты',
    `<div class="project-ops">${action('new', icon('Plus', 17) + ' Новый проект', 'chip')}${action('share', icon('Link2', 17) + ' Ссылка', 'chip')}</div><p>Ссылка открывает текущий вариант на другом устройстве. Все сохранённые копии хранятся только в этом браузере.</p>` +
      saved
        .map(
          (o, i) =>
            `<div class="saved">${action('open:' + i, `<img width="68" height="50" alt="" src="./styles/${o.p.style}.webp"><span>${esc(o.title)}<small>${o.date} · ${options.plan[o.p.plan]}</small></span>`, 'row')}<button data-action="delete:${i}" aria-label="Удалить ${esc(o.title)}">${icon('Trash2', 18)}</button></div>`,
        )
        .join('') +
      (saved.length ? '' : '<p class="note">Сохранённых вариантов пока нет.</p>'),
  )
}
let inspected = null
function setMode(m) {
  inspected = null
  mode = m
  body.dataset.mode = m
  for (const b of document.querySelectorAll('.modes button'))
    b.setAttribute('aria-pressed', b.dataset.action === 'mode:' + m)
  view?.setMode(m)
  note()
}
function full() {
  const on = body.classList.toggle('expand')
  const b = btn('expand')
  b.innerHTML = icon(on ? 'Minimize2' : 'Maximize2')
  b.title = on ? 'Вернуть редактор' : 'На весь экран'
  b.setAttribute('aria-label', b.title)
}
function resetSlot() {
  if (ui.slot && !slots(p).some((s) => s.id === ui.slot)) ui.slot = null
}
async function handle(str) {
  const [a, b, c] = str.split(':'),
    i = Number(b)
  switch (a) {
    case 'style':
      change(() => applyStyle(p, i))
      break
    case 'filter':
      ui.filter = i
      editor(true)
      break
    case 'tab':
      if (inspected && b !== 'details') setMode('orbit')
      openTab(b)
      break
    case 'back':
      openTab(ui.tab)
      break
    case 'collapse':
      body.classList.toggle('collapse')
      break
    case 'surface':
      openTab('materials', { surface: b })
      break
    case 'scope':
      if (b === 'all') openTab('materials', { surface: ui.surface })
      break
    case 'restore':
      change(() => {
        p.mat[b] = existing[b]
        if (b === 'table') p.cloth = true
      })
      break
    case 'same':
      change(() => delete p.overrides[ui.face])
      break
    case 'mat':
      change(() => {
        if (ui.face) p.overrides[ui.face] = b
        else {
          p.mat[ui.surface] = b
          for (const key of Object.keys(p.overrides)) {
            const part =
              key.endsWith('Cap') || key === 'overFridge' ? 'loft' : key.endsWith('Up') ? 'upper' : 'lower'
            if (part === ui.surface) delete p.overrides[key]
          }
          if (ui.surface === 'table') p.cloth = false
        }
      })
      break
    case 'pin':
    case 'slot':
      openTab('modules', { slot: b })
      break
    case 'replace':
      change(() => (p.slots[b] = c))
      break
    case 'air':
      pick(b)
      break
    case 'inspect':
      if (before) {
        before = false
        refresh()
      }
      setMode('orbit')
      inspected = b
      view?.inspect(b)
      break
    case 'option': {
      const airZone = b === 'vent' || b === 'hood'
      if (airZone && mode === 'plan') setMode('orbit')
      if (inspected && inspected !== b) {
        if (airZone) {
          inspected = b
          view?.inspect(b)
        } else setMode('orbit')
      }
      change(() => configure(p, b, ['front', 'grip'].includes(b) ? options[b][Number(c)] : Number(c)))
      break
    }
    case 'toggle':
      change(() => (p[b] = !p[b]))
      break
    case 'undo':
    case 'redo': {
      const [from, to] = a === 'undo' ? [past, future] : [future, past]
      if (from.length) {
        to.push(p)
        p = from.pop()
        resetSlot()
        commit()
      }
      break
    }
    case 'mode':
      setMode(b)
      break
    case 'compare':
      before = !before
      refresh()
      break
    case 'lighting':
      night = !night
      btn(a).innerHTML = icon(night ? 'Moon' : 'Sun')
      btn(a).title = night ? 'Дневное освещение' : 'Вечернее освещение'
      btn(a).setAttribute('aria-label', btn(a).title)
      refresh()
      break
    case 'zoomIn':
    case 'zoomOut':
      view?.magnify(a === 'zoomIn' ? 1.16 : 1 / 1.16)
      break
    case 'reset':
      inspected = null
      view?.reset()
      break
    case 'expand':
      full()
      break
    case 'save':
      save()
      break
    case 'close':
      dialog.close()
      break
    case 'projects':
      projects()
      break
    case 'open':
    case 'new': {
      const o = a === 'open' ? saved[i] : { p: project(), title: 'Моя кухня' }
      title = o.title
      change(() => (p = upgrade(structuredClone(o.p))))
      openTab('styles')
      dialog.close()
      setMode('orbit')
      break
    }
    case 'delete':
      show(
        'Удалить вариант?',
        `<p>${esc(saved[i].title)}</p>` + action('remove:' + i, 'Удалить', 'primary'),
      )
      break
    case 'remove': {
      const list = saved.filter((_, idx) => idx !== i)
      if (write('projects', list)) saved = list
      projects()
      break
    }
    case 'share': {
      const url = location.href.split('#')[0] + '#v1=' + btoa(JSON.stringify(p))
      try {
        await navigator.clipboard.writeText(url)
        dialog.close()
        toast('Ссылка на текущий вариант скопирована')
      } catch {
        show('Ссылка на проект', `<input readonly aria-label="Ссылка на проект" value="${esc(url)}">`)
        $('dialog input').select()
      }
      break
    }
    case 'photo':
      if (view) {
        const link = document.createElement('a')
        link.download = 'Кухня.png'
        link.href = view.shot()
        link.click()
      }
      break
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-action]')
  if (b) handle(b.dataset.action)
})
document.addEventListener('keydown', (e) => {
  if (dialog.open) return
  if (e.key === 'Escape') {
    if (body.classList.contains('expand')) full()
    else setMode('orbit')
  }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
    e.preventDefault()
    handle(e.shiftKey ? 'redo' : 'undo')
  }
})
const stick = $('#stick')
function drive(e) {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const r = stick.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2,
    f = Math.max(32, Math.hypot(x, y))
  view?.move(x / f, y / f)
  stick.firstChild.style.transform = `translate(${(32 * x) / f}px,${(32 * y) / f}px)`
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  drive(e)
}
stick.onpointermove = drive
stick.onlostpointercapture = () => {
  stick.firstChild.style.transform = ''
  view?.move(0, 0)
}
const grip = $('#grip')
let start = 0
grip.onpointerdown = (e) => {
  start = e.clientY
  grip.setPointerCapture(e.pointerId)
}
grip.onpointerup = (e) => {
  if (Math.abs(e.clientY - start) > 15) {
    body.classList.toggle('collapse', e.clientY > start)
    grip.onclick = (e) => {
      e.stopPropagation()
      grip.onclick = null
    }
  }
}
editor()
viewport($('canvas'), pick)
  .then((v) => {
    view = v
    view.setMode(mode)
    refresh()
    pins()
    $('#loading').remove()
  })
  .catch((e) => {
    console.error(e)
    $('#loading').innerHTML =
      '<p>Не удалось загрузить 3D. Проверьте соединение и поддержку WebGL 2.</p><button class="primary">Повторить</button>'
    $('#loading button').onclick = () => location.reload()
  })
