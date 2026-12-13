import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { kit, loadAssets } from './kit.js'
import { room } from './room.js'
import { kitchen } from './kitchen.js'
import { W, D, H, obstacles, project } from './design/project.js'

export async function viewport(canvas, pick) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.025, 38),
    plan = new T.OrthographicCamera(-3, 3, 2, -2, 0.01, 20)
  scene.background = new T.Color('#eeeae4')
  plan.position.set(W / 2, 6, D / 2)
  plan.up.set(0, 0, -1)
  plan.lookAt(W / 2, 0, D / 2)
  const environment = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(environment, 0.04).texture
  environment.dispose()
  pmrem.dispose()
  const ambient = new T.HemisphereLight('#fff8eb', '#e0c3ab', 1.33),
    sun = new T.DirectionalLight('#fff1d7', 2.03)
  sun.position.set(-1.7, 4.1, 3.8)
  sun.target.position.set(2, 0.8, 0.42)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, bottom: -2.6, top: 2.6, near: 0.1, far: 12 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.007
  sun.shadow.bias = -0.00016
  sun.shadow.radius = 4
  const warm = new T.PointLight('#ffbb78', 0.4, 6)
  warm.position.set(2.23, 2.18, 1.36)
  const windowLight = new T.PointLight('#f3f8ff', 2, 5)
  windowLight.position.set(0.35, 1.65, 1.42)
  scene.add(ambient, sun, sun.target, warm, windowLight)
  const controls = new OrbitControls(camera, canvas)
  controls.minDistance = 0.53
  controls.maxDistance = 7.8
  controls.maxPolarAngle = Math.PI * 0.55
  controls.minPolarAngle = 0.045
  controls.zoomSpeed = 0.84
  controls.panSpeed = 0.7
  const ray = new T.Raycaster(),
    ndc = new T.Vector2(),
    keys = new Set(),
    joystick = { x: 0, y: 0 }
  let root,
    sides,
    tools,
    mode = 'orbit',
    width = 0,
    height = 0,
    zoom = 1,
    night = false,
    before = false,
    current,
    queued = false,
    yaw = 0,
    pitch = 0,
    start,
    drag,
    previous = 0,
    walls = [],
    markers = []
  const viewCamera = () => (mode === 'plan' ? plan : camera)
  function draw() {
    if (!root) return
    const { x, y, z } = camera.position,
      overhead = mode === 'plan',
      free = mode === 'walk'
    sides.ceiling.visible = free || (!overhead && y < H && x >= 0 && x <= W)
    sides.front.visible = overhead || z > 0
    sides.back.visible = overhead || z < D
    sides.left.visible = overhead || x > 0
    sides.right.visible = sides.door.visible = overhead || x < W
    sides.upper.visible = !overhead
    sides.fridge.visible = overhead || free || current.fridge !== 0 || z < D || x > 0.8
    renderer.render(scene, viewCamera())
    for (const { node, point, top, upper } of markers) {
      const v = (overhead ? top : point).clone().project(viewCamera())
      node.hidden =
        free ||
        before ||
        (overhead && upper) ||
        v.z > 1 ||
        v.z < -1 ||
        Math.abs(v.x) > 0.98 ||
        Math.abs(v.y) > 0.98
      if (!node.hidden) {
        node.style.left = (v.x + 1) * 50 + '%'
        node.style.top = (1 - v.y) * 50 + '%'
      }
    }
  }
  function invalidate() {
    if (!queued) {
      queued = true
      requestAnimationFrame(() => {
        queued = false
        draw()
      })
    }
  }
  controls.addEventListener('change', invalidate)
  function rebuild(p, evening = false, original = false) {
    if (root) {
      scene.remove(root)
      tools.dispose()
    }
    current = original ? { ...project(), plan: 0, decor: false, led: false, original: true } : p
    walls = obstacles(current)
    night = evening
    before = original
    scene.environmentIntensity = night ? 0.14 : 0.345
    ambient.intensity = night ? 0.48 : 1.21
    sun.intensity = night ? 0.09 : 1.39
    windowLight.intensity = night ? 0.04 : 1.28
    warm.intensity = night ? 4.7 : 0.05
    root = new T.Group()
    scene.add(root)
    tools = kit(root, current, night)
    sides = room(root, tools, current)
    kitchen(root, sides, tools, current, before)
    renderer.shadowMap.needsUpdate = true
    if (mode === 'walk' && blocked(camera.position.x, camera.position.z)) reset()
    invalidate()
  }
  function look() {
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    invalidate()
  }
  function lens() {
    const a = width / height,
      v = Math.max(3.35, 4.67 / a) / zoom
    Object.assign(plan, { left: (-v * a) / 2, right: (v * a) / 2, top: v / 2, bottom: -v / 2 })
    plan.updateProjectionMatrix()
    camera.aspect = a
    camera.fov =
      mode === 'walk'
        ? Math.max(63, Math.min(89, 74 / a))
        : T.MathUtils.radToDeg(2 * Math.atan(Math.max(1.63, 2.39 / a) / 3.76))
    camera.updateProjectionMatrix()
  }
  function reset() {
    zoom = 1
    lens()
    if (mode === 'walk') {
      camera.position.set(2.51, 1.6, 1.345)
      yaw = 0.67
      pitch = -0.19
      look()
    }
    if (mode === 'orbit') {
      camera.position.set(2.73, 1.56, 4.32)
      controls.target.set(2.107, 1.166, 0.398)
      controls.update()
    }
    invalidate()
  }
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect()
    width = Math.max(1, rect.width)
    height = Math.max(1, rect.height)
    renderer.setSize(width, height, false)
    lens()
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas.parentElement)
  resize()
  function setMode(value) {
    mode = value
    controls.enabled = mode === 'orbit'
    keys.clear()
    start = null
    drag = null
    reset()
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function inspect(zone) {
    const vent = zone === 'vent'
    const x = vent ? 3.55 : 2.12
    const y = vent ? 2.24 : 1.94
    const distance =
      Math.max(vent ? 0.68 : 0.81, (vent ? 0.9 : 0.69) / camera.aspect) /
      Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    controls.target.set(x, y, 0.31)
    camera.position.set(x - (vent ? 0.16 : 0.1) * distance, y - 0.18 * distance, 0.31 + distance)
    controls.update()
    invalidate()
  }
  function magnify(ratio) {
    if (mode === 'orbit') {
      const offset = camera.position.clone().sub(controls.target)
      offset.setLength(T.MathUtils.clamp(offset.length() / ratio, 0.53, 7.8))
      camera.position.copy(controls.target).add(offset)
      controls.update()
    } else {
      zoom = T.MathUtils.clamp(zoom * ratio, 0.7, 1.7)
      lens()
      invalidate()
    }
  }
  function findTag(event) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((event.clientX - r.left) * 2) / r.width - 1, 1 - ((event.clientY - r.top) * 2) / r.height)
    ray.setFromCamera(ndc, viewCamera())
    for (const hit of ray.intersectObject(root, true)) {
      let tag,
        visible = true
      for (let n = hit.object; n; n = n.parent) {
        if (!n.visible) {
          visible = false
          break
        }
        tag ??= n.userData.tag
      }
      if (visible) return tag
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) {
      start = null
      return
    }
    canvas.setPointerCapture(e.pointerId)
    start = drag = [e.clientX, e.clientY]
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1]
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) start = null
    if (mode === 'walk') {
      yaw -= dx * 0.006
      pitch = T.MathUtils.clamp(pitch - dy * 0.006, -1.37, 1.25)
      look()
    }
    drag = [e.clientX, e.clientY]
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!e.isPrimary) return
    if (start && root && !before && mode !== 'walk') {
      const tag = findTag(e)
      if (tag) pick(tag)
    }
    start = drag = null
  })
  canvas.addEventListener('pointercancel', () => (start = drag = null))
  function blocked(x, z) {
    return (
      x < 0.14 ||
      x > W - 0.14 ||
      z < 0.14 ||
      z > D - 0.14 ||
      walls.some(([l, r, t, b]) => x > l - 0.105 && x < r + 0.105 && z > t - 0.105 && z < b + 0.105)
    )
  }
  function walk(t) {
    const dt = Math.min(0.042, (t - previous) / 1000)
    previous = t
    if (mode !== 'walk') return
    const f =
        -joystick.y +
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')),
      r =
        joystick.x +
        Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const speed = (dt * 0.94) / Math.max(1, Math.hypot(f, r))
    if (f || r) {
      const pos = camera.position,
        nx = pos.x + (r * Math.cos(yaw) - f * Math.sin(yaw)) * speed,
        nz = pos.z - (f * Math.cos(yaw) + r * Math.sin(yaw)) * speed
      if (!blocked(nx, pos.z)) pos.x = nx
      if (!blocked(pos.x, nz)) pos.z = nz
      draw()
    }
    if (keys.size || joystick.x || joystick.y) requestAnimationFrame(walk)
  }
  window.addEventListener('keydown', (e) => {
    if (
      mode !== 'walk' ||
      e.target.matches('input') ||
      e.metaKey ||
      !['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    )
      return
    e.preventDefault()
    if (!keys.size && !joystick.x && !joystick.y) requestAnimationFrame(walk)
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    move(0, 0)
  })
  function move(x, y) {
    if (!keys.size && !joystick.x && !joystick.y && (x || y)) requestAnimationFrame(walk)
    Object.assign(joystick, { x, y })
  }
  function shot(type = 'image/png', quality = 0.9) {
    draw()
    return canvas.toDataURL(type, quality)
  }
  await loadAssets()
  reset()
  function mark(items) {
    markers = items.map(({ node, x, y, z, upper }) => ({
      node,
      point: new T.Vector3(x, y, z),
      top: new T.Vector3(x, 1, z),
      upper,
    }))
    invalidate()
  }
  return { setMode, inspect, magnify, reset, rebuild, move, shot, mark }
}
