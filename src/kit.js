import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { materials } from './design/catalog.js'

const files = [
  'oven',
  'micro',
  'hob',
  'sink',
  'fridge',
  'tank',
  'boiler',
  'hoodSteel',
  'hoodAngle',
  'hoodClassic',
  'jars',
  'bowl',
  'vase',
]
const images = ['oak', 'marble', 'stone', 'terrazzo', 'sky']
const assets = {},
  maps = {}
export async function loadAssets() {
  const loader = new GLTFLoader(),
    tex = new T.TextureLoader()
  await Promise.all([
    ...files.map(async (key) => {
      const model = (await loader.loadAsync(`./models/${key}.glb`)).scene
      assets[key] = model
    }),
    ...images.map(async (key) => {
      const t = await tex.loadAsync(`./maps/${key}.webp`)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 4
      maps[key] = t
    }),
  ])
}
function softTexture(radial) {
  const size = 128,
    data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / 127 - 0.5,
      y = Math.floor(i / size) / 127 - 0.5
    data.set(
      [
        255,
        255,
        255,
        Math.round(255 * (radial ? Math.max(0, 1 - 4 * (x * x + y * y)) ** 2 : Math.pow(y + 0.5, 2))),
      ],
      4 * i,
    )
  }
  const t = new T.DataTexture(data, size, size)
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
const radial = softTexture(true),
  fade = softTexture(false)
const custom = {
  white: '#f6f5f0',
  dark: '#332c27',
  gap: '#3d332b',
  line: '#635444',
  inner: '#967454',
  paper: '#f8ecd5',
  leaf: '#697052',
  terracotta: '#995638',
  cord: '#372e2a',
  ceramic: '#ece6d5',
  sand: '#bead91',
}
export function kit(root, p, night) {
  const geometries = new Map(),
    finishes = new Map(),
    own = []
  const ledUniform = { value: p.original ? -1 : p.led ? 1 : 0 }
  function mat(key) {
    if (typeof key !== 'string') return key
    if (finishes.has(key)) return finishes.get(key)
    const data = materials[key],
      type = data?.type
    const color = new T.Color(data?.color || custom[key] || key),
      map =
        type === 'wood'
          ? maps.oak
          : type === 'stone'
            ? key === 'terrazzo'
              ? maps.terrazzo
              : key.startsWith('marble')
                ? maps.marble
                : maps.stone
            : type === 'tile'
              ? maps.stone
              : null
    if (map) color.multiplyScalar(1.17)
    const material = new T.MeshStandardMaterial({
      color,
      map,
      roughness: data?.roughness ?? 0.66,
      metalness: type === 'metal' ? 0.69 : 0,
    })
    material.onBeforeCompile = (shader) => {
      shader.uniforms.strip = ledUniform
      shader.uniforms.hoodRise = { value: p.hood && !p.original ? 0.21 : 0 }
      shader.vertexShader =
        'varying vec3 wp;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 wp; uniform float strip, hoodRise;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 // Indirect occlusion at wall junctions and under the cabinet run.
 vec3 q=min(wp,vec3(4.12,2.46,2.86)-wp);
 vec3 a=exp(-max(q,vec3(0.0))*10.0);
 float occl=1.-.23*(a.x*a.y+a.x*a.z+a.y*a.z);
 occl*=1.-.24*exp(-abs(wp.y-2.46)*11.)*exp(-abs(wp.z-.35)*7.);
 occl*=1.-.19*exp(-abs(wp.x-1.31)*10.)*exp(-abs(wp.z-.35)*3.3);
 occl*=1.-.17*exp(-q.x*6.)*exp(-abs(wp.z-.4)*2.);
 float floorShadow=exp(-max(0.,wp.z-.59)*6.)*(1.-smoothstep(.0,.11,wp.y));
 occl*=1.-.44*floorShadow;
 occl*=1.-.21*exp(-abs(wp.y-.9)*21.)*(1.-smoothstep(.0,.2,wp.z));
 float ledLine=step(.73,wp.x)*(1.-smoothstep(3.96,4.12,wp.x));
 float rise=hoodRise*step(1.81,wp.x)*step(wp.x,2.43);
 float under=step(0.,strip)*(1.-smoothstep(.3,.72,wp.z))*step(.898,wp.y)*step(wp.y,1.52+rise)*ledLine;
 float spill=exp(-abs(1.50+rise-wp.y)*3.2)*under;
 outgoingLight*=occl*(1.-.29*spill);
 outgoingLight+=strip*diffuseColor.rgb*vec3(1.,.63,.24)*(1.14*spill+.12*under);
 #include <opaque_fragment>`,
        )
    }
    finishes.set(key, material)
    return material
  }
  function basic(color, params = {}) {
    const m = new T.MeshBasicMaterial({ color, ...params })
    own.push(m)
    return m
  }
  function group(parent, x = 0, y = 0, z = 0, rotation = 0, tag) {
    const g = new T.Group()
    g.position.set(x, y, z)
    g.rotation.y = rotation
    g.userData.tag = tag
    parent.add(g)
    return g
  }
  function put(parent, geometry, key, x, y, z, tag, cast = true) {
    const m = new T.Mesh(geometry, mat(key))
    m.position.set(x, y, z)
    m.userData.tag = tag
    m.castShadow = cast
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  function geo(id, fn) {
    if (!geometries.has(id)) geometries.set(id, fn())
    return geometries.get(id)
  }
  function box(parent, key, x, y, z, w, h, d, tag, r = 0.002, cast = true) {
    const useMap = typeof key === 'string' && mat(key).map
    const id = [w, h, d, r, useMap ? Math.round((x + z) * 30) : 0, !!useMap].join(':')
    const g = geo(id, () => {
      const a = r
        ? new RoundedBoxGeometry(w, h, d, 1, Math.min(w / 3, h / 3, d / 3, r))
        : new T.BoxGeometry(w, h, d)
      if (useMap) {
        const { position: v, normal: n, uv } = a.attributes
        for (let i = 0; i < v.count; i++) {
          const top = Math.abs(n.getY(i)) > 0.7,
            side = Math.abs(n.getX(i)) > 0.7
          uv.setXY(
            i,
            ((side ? v.getZ(i) : v.getX(i)) + x * 0.83 + z * 0.37) / 1.14,
            ((top ? v.getZ(i) : v.getY(i)) + z * 0.93) / 1.48,
          )
        }
      }
      return a
    })
    return put(parent, g, key, x, y + h / 2, z, tag, cast)
  }
  function pole(parent, key, x, y, z, r, h, tag, r2 = r) {
    return put(
      parent,
      geo('p' + [r, h, r2], () => new T.CylinderGeometry(r2, r, h, 24)),
      key,
      x,
      y + h / 2,
      z,
      tag,
    )
  }
  function model(parent, key, x, y, z, w, h, d, tag, rot = 0) {
    const g = group(parent, x, y, z, rot, tag),
      object = assets[key].clone(true)
    const bounds = new T.Box3().setFromObject(object),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3())
    center.y = bounds.min.y
    object.position.sub(center)
    object.traverse((m) => {
      if (m.isMesh) {
        m.receiveShadow = true
        m.castShadow = true
      }
    })
    g.add(object)
    g.scale.set(w / size.x, h / size.y, d / size.z)
    return g
  }
  function shade(parent, x, y, z, w, h, opacity = 0.35, vertical = false, color = '#392416') {
    const mesh = put(
      parent,
      geo('shade' + [w, h], () => new T.PlaneGeometry(w, h)),
      basic(color, { map: vertical ? fade : radial, transparent: true, opacity, depthWrite: false }),
      x,
      y,
      z,
      null,
      false,
    )
    if (!vertical) mesh.rotation.x = -Math.PI / 2
    mesh.raycast = () => {}
    return mesh
  }
  function perforated(canvas) {
    const map = new T.CanvasTexture(canvas)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(28, 114)
    own.push(map)
    return basic('#ffffff', { map, transparent: true })
  }
  function dispose() {
    for (const item of [...geometries.values(), ...finishes.values(), ...own]) item.dispose()
  }
  return {
    box,
    group,
    pole,
    model,
    mat,
    basic,
    shade,
    perforated,
    dispose,
    sky: basic(0xffffff, { map: maps.sky }),
    light: basic(p.led ? '#fff2c3' : '#a69988'),
    night,
  }
}
