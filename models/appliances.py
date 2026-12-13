"""Build the seven self-contained kitchen assets (metres, Blender front -Y).

/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python models/appliances.py
The printed report is measured from the exported GLB vertex/index buffers, not scene estimates.
"""

import json
import math
import struct
import traceback
import os
from collections import defaultdict
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'public' / 'models'
TAU = math.tau
FRONT = (0, -1, 0)


def pbr(name, rgb, roughness, metallic=0, coat=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = roughness
    if coat:
        bs.inputs['Coat Weight'].default_value = coat
        bs.inputs['Coat Roughness'].default_value = min(roughness, .24)
    if glow:
        bs.inputs['Emission Color'].default_value = (*rgb, 1)
        bs.inputs['Emission Strength'].default_value = glow
    m.diffuse_color = (*rgb, 1)
    return m


def palette():
    return {k: pbr(k, *spec) for k, spec in {
        'White enamel': ((.82, .81, .77), .32, .04, .27),
        'Ivory plastic': ((.69, .69, .63), .40, 0, .13),
        'White ABS': ((.89, .89, .84), .42, 0, .12),
        'Satin black': ((.024, .026, .028), .32, .16, .20),
        'Piano black': ((.009, .011, .013), .18, .22, .42),
        'Smoked glass': ((.019, .025, .030), .14, .29, .45),
        'Microwave mesh': ((.035, .043, .048), .29, .32),
        'Graphite rubber': ((.013, .015, .016), .68),
        'Cast iron': ((.045, .046, .044), .59, .43),
        'Brushed stainless': ((.59, .60, .59), .33, .77, .12),
        'Pressed steel': ((.51, .53, .52), .42, .69),
        'Recessed stainless': ((.32, .35, .35), .44, .68),
        'Polished chrome': ((.67, .69, .69), .21, .85, .23),
        'Satin nickel': ((.56, .51, .41), .29, .72, .20),
        'Warm brass': ((.45, .29, .11), .37, .68),
        'Dark ink': ((.065, .069, .067), .57),
        'Panel markings': ((.57, .60, .60), .51, .23),
        'Lit segments': ((.50, .78, .76), .32, .10, 0, .65),
        'LCD grey-green': ((.29, .34, .27), .41, .05, .14),
        'Burgundy print': ((.49, .045, .072), .64),
        'Status green': ((.065, .41, .13), .38, 0, 0, .25),
    }.items()}


class Asset:
    def __init__(self):
        self.parts = defaultdict(lambda: ([], [], []))

    def add(self, mat, verts, faces, normals=None):
        v, f, n = self.parts[mat]
        start = len(v)
        v.extend(verts)
        f.extend(tuple(start + i for i in face) for face in faces)
        n.extend(normals if normals is not None else [None] * len(verts))

    def box(self, mat, center, size, bevel=0, seg=3):
        # Bevel geometry with explicit corner normals, independent of face area.
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = [a * b for a, b in zip(v.co, size)]
        r = min(bevel, min(size) * .485)
        if r:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg,
                           profile=.5, affect='EDGES')
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.verts.index_update()
        inner = [s * .5 - r for s in size]
        cx, cy, cz = center
        verts, norms = [], []
        for v in bm.verts:
            x, y, z = v.co
            verts.append((cx+x, cy+y, cz+z))
            if r:
                norms.append(Vector([a-min(k,max(-k,a)) for a,k in zip(v.co,inner)]).normalized())
        self.add(mat, verts, [tuple(v.index for v in f.verts) for f in bm.faces], norms if r else None)
        bm.free()

    def lathe(self, mat, center, profile, sides=32, front=False):
        """Closed cylinder with a profiled edge, axis +Z or -Y; profile is (axial, radius)."""
        cx, cy, cz = center
        verts, norms, faces = [], [], []
        slopes = [Vector((b[0]-a[0], a[1]-b[1])).normalized()
                  for a, b in zip(profile, profile[1:])]
        for i, (h, r) in enumerate(profile):
            nr, na = (slopes[0] if i == 0 else slopes[-1] if i == len(profile)-1
                      else (slopes[i-1]+slopes[i]).normalized())
            for j in range(sides):
                a = TAU*j/sides
                x, y = math.cos(a), math.sin(a)
                if front:
                    verts.append((cx+r*x, cy-h, cz+r*y))
                    norms.append((nr*x, -na, nr*y))
                else:
                    verts.append((cx+r*x, cy+r*y, cz+h))
                    norms.append((nr*x, nr*y, na))
                if i:
                    j2 = (j+1) % sides
                    faces.append(((i-1)*sides+j, (i-1)*sides+j2, i*sides+j2, i*sides+j))
        # Duplicate the end rings for flat faces and crisp transitions at the caps.
        last = len(verts) - sides
        for start, sign in ((0, -1), (last, 1)):
            cap = len(verts)
            verts.extend(verts[start:start+sides])
            norms.extend([(0, -sign, 0) if front else (0, 0, sign)]*sides)
            faces.append(tuple(cap+j for j in (range(sides) if sign > 0 else reversed(range(sides)))))
        self.add(mat, verts, faces, norms)

    def disk(self, mat, pos, r, h, bevel=.001, sides=28, front=False):
        b = min(bevel, h*.46, r*.45)
        profile = [(0,r-b), (.293*b,r-.293*b), (b,r), (h-b,r), (h-.293*b,r-.293*b), (h,r-b)] if b else [(0,r),(h,r)]
        self.lathe(mat, pos, profile, sides, front)

    def tube(self, mat, points, radii, sides=12, ref=(1, 0, 0)):
        pts = list(map(Vector, points))
        if isinstance(radii, (int, float)):
            radii = [radii] * len(pts)
        verts, norms, faces = [], [], []
        for i, (p, r) in enumerate(zip(pts, radii)):
            a = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized()
            u = (Vector(ref)-a*a.dot(Vector(ref))).normalized()
            v = a.cross(u)
            for j in range(sides):
                angle = TAU*j/sides
                normal = math.cos(angle)*u+math.sin(angle)*v
                verts.append(p+r*normal)
                norms.append(normal)
                if i:
                    j2 = (j+1) % sides
                    faces.append(((i-1)*sides+j, (i-1)*sides+j2, i*sides+j2, i*sides+j))
        for start, tangent, seq in ((0, pts[0]-pts[1], reversed(range(sides))),
                                      (len(verts)-sides, pts[-1]-pts[-2], range(sides))):
            cap = len(verts)
            verts.extend(verts[start:start+sides])
            norms.extend([tangent.normalized()]*sides)
            faces.append(tuple(cap+j for j in seq))
        self.add(mat, verts, faces, norms)

    def text(self, mat, s, pos, size, top=False, front_curve=None):
        font = bpy.data.curves.new('Font stencil', type='FONT')
        font.body = s
        font.size = size
        font.align_x = 'CENTER'
        font.align_y = 'CENTER'
        font.resolution_u = 3
        o = bpy.data.objects.new('Stencil', font)
        bpy.context.collection.objects.link(o)
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        x,y,z = pos
        verts = [(x+v.co.x, y+v.co.y, z) if top else
                 (x+v.co.x, y+(front_curve(x+v.co.x) if front_curve else 0), z+v.co.y)
                 for v in mesh.vertices]
        self.add(mat, verts, [p.vertices[:] for p in mesh.polygons],
                 [(0,0,1) if top else FRONT]*len(verts))
        bpy.data.meshes.remove(mesh)
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.curves.remove(font)

    def spots(self, mat, centers, r, front=False, sides=8):
        verts, faces = [], []
        for x,y,z in centers:
            base = len(verts)
            for j in range(sides):
                a = TAU*j/sides
                u, v = r*math.cos(a), r*math.sin(a)
                verts.append((x+u,y,z+v) if front else (x+u,y+v,z))
            faces.append(tuple(range(base, base+sides)))
        self.add(mat, verts, faces, [FRONT if front else (0,0,1)]*len(verts))

    def export(self, name, materials):
        coords = list(zip(*(v for vs, _, _ in self.parts.values() for v in vs)))
        offset = [(min(axis)+max(axis))*.5 for axis in coords[:2]] + [min(coords[2])]
        for mat, (vs, fs, ns) in self.parts.items():
            mesh = bpy.data.meshes.new(mat)
            mesh.from_pydata([tuple(v[i]-offset[i] for i in range(3)) for v in vs], [], fs)
            mesh.update()
            normals = [ns[loop.vertex_index] if ns[loop.vertex_index] is not None else p.normal
                       for p in mesh.polygons for loop in mesh.loops[p.loop_start:p.loop_start+p.loop_total]]
            for p in mesh.polygons:
                p.use_smooth = True
            mesh.normals_split_custom_set(normals)
            mesh.materials.append(materials[mat])
            ob = bpy.data.objects.new(f'{name} | {mat}', mesh)
            bpy.context.collection.objects.link(ob)
            ob.select_set(True)
        path = OUT / (name+'.glb')
        result = bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True,
                                           use_selection=True, export_animations=False,
                                           export_texcoords=False, export_tangents=False)
        if result != {'FINISHED'}:
            raise RuntimeError(f'{path}: export result {result}')
        return inspect_glb(path)


def feet(a, x, y, r, h):
    for i in (-1, 1):
        for j in (-1, 1):
            a.disk('Graphite rubber', (i*x,j*y,0),r,h,.002,16)


def front_knob(a, x, y, z, r, mat, angle=-.5):
    a.disk('Graphite rubber',(x,y+.001,z),r*1.14,.005,.001,24,True)
    a.disk(mat,(x,y-.003,z),r,.015,.002,32,True)
    dx,dz = math.sin(angle),math.cos(angle)
    a.tube('Panel markings' if mat != 'Brushed stainless' else 'Dark ink',
           [(x+dx*r*t,y-.0182,z+dz*r*t) for t in (.53,.82)], .00085, 6, (0,1,0))


def digits(a, s, x, y, z, height, mat='Lit segments'):
    h, w, st = height*.5, height*.46, height*.105
    segments = ((0,h,w,st),(w*.48,h*.5,st,h*.76),(w*.48,-h*.5,st,h*.76),
                (0,-h,w,st),(-w*.48,-h*.5,st,h*.76),(-w*.48,h*.5,st,h*.76),(0,0,w,st))
    mask = {'0':'012345','1':'12','2':'01643','3':'01236','4':'5612','5':'05623',
            '6':'056432','7':'012','8':'0123456','9':'012356'}
    step = height*.68
    for i,ch in enumerate(s):
        X = x+(i-(len(s)-1)*.5)*step
        if ch == ':':
            a.spots(mat, [(X,y,z+h*.38),(X,y,z-h*.38)], st*.48, True, 6)
        else:
            for j in mask[ch]:
                u,v,dx,dz = segments[int(j)]
                a.box(mat,(X+u,y,z+v),(dx,.00045,dz),.00019,1)


def oven(a):
    a.box('Pressed steel',(0,.024,.299),(.562,.539,.573),.006)
    feet(a,.240,.218,.019,.016)
    for s in (-1,1):
        a.box('Brushed stainless',(s*.281,.024,.317),(.004,.490,.516),.0018)
        a.box('Pressed steel',(s*.283,.051,.319),(.003,.367,.405),.0014)
        for k in range(9):
            a.box('Graphite rubber',(s*.2845,.121+k*.015,.535),(.0008,.009,.025),.0003,2)
        for y in (-.193,.245):
            for z in (.106,.481):
                a.box('Satin black',(s*.284,y,z),(.0018,.006,.006),.0008,2)
    a.box('Graphite rubber',(0,-.246,.300),(.589,.019,.590),.008)
    a.box('Piano black',(0,-.261,.547),(.600,.026,.106),.004)
    a.box('Satin black',(0,-.264,.285),(.600,.037,.507),.006)
    a.box('Piano black',(0,-.283,.284),(.585,.006,.488),.0025)
    a.box('Smoked glass',(0,-.2865,.270),(.479,.0028,.310),.0013)
    a.box('Satin black',(0,-.2881,.118),(.477,.0008,.004),.0003,2)
    for z in (.415,.123):
        a.box('Microwave mesh',(0,-.2881,z),(.464,.0008,.0016),.00035,2)
    for x in (-.214,.214):
        a.box('Satin black',(x,-.300,.478),(.034,.030,.023),.004)
    a.box('Satin black',(0,-.322,.478),(.536,.025,.025),.006)
    a.box('Piano black',(0,-.3335,.488),(.522,.005,.004),.0017)
    front_knob(a,-.172,-.275,.551,.020,'Satin black',.44)
    front_knob(a,.172,-.275,.551,.020,'Satin black',-.56)
    a.box('Satin black',(0,-.2747,.551),(.117,.003,.045),.0014)
    digits(a,'12:00',0,-.277,.554,.013)
    a.text('Panel markings','−         +', (0,-.277,.535),.009)
    for x,t in ((-.172,'FUNCTION'),(.172,'°C')):
        a.text('Panel markings',t,(x,-.2751,.514),.008)
        marks = [(x+.030*math.sin(i*.42),-.2752,.551+.030*math.cos(i*.42)) for i in range(-4,5)]
        a.spots('Panel markings',marks,.00085,True)


def micro(a):
    a.box('Pressed steel',(0,.019,.159),(.500,.366,.284),.006)
    a.box('Satin black',(0,-.003,.295),(.507,.325,.013),.004)
    feet(a,.201,.124,.016,.018)
    for s in (-1,1):
        a.box('Satin black',(s*.250,-.014,.156),(.003,.329,.250),.0014)
        for row in range(2):
            for i in range(10):
                a.box('Graphite rubber',(s*.2517,.013+i*.015,.213+row*.019),(.0009,.006,.013),.0004,2)
    a.box('Satin black',(0,-.163,.158),(.518,.031,.286),.005)
    a.box('Piano black',(-.056,-.180,.159),(.396,.014,.261),.004)
    a.box('Smoked glass',(-.056,-.188,.164),(.373,.004,.217),.0019)
    # Subtle perforated RF screen set against the smoked door; paint geometry only.
    a.spots('Microwave mesh', [(-.217+c*.0095+(r%2)*.00475,-.19015,.084+r*.009)
                               for r in range(19) for c in range(34)], .00105,True,4)
    a.box('Piano black',(.201,-.178,.158),(.112,.019,.263),.003)
    for z in (.029,.286):
        a.box('Brushed stainless',(0,-.179,z),(.518,.019,.019),.0025)
    a.box('Smoked glass',(.196,-.188,.241),(.079,.003,.035),.0014)
    digits(a,'1:52',.197,-.1905,.242,.0105)
    front_knob(a,.201,-.188,.187,.0165,'Brushed stainless',.6)
    for i,s in enumerate(('90','180','360','600','800','STOP')):
        x = .180 + (i%2)*.044
        z = .143 - (i//2)*.019
        a.box('Satin black',(x,-.189,z),(.037,.003,.013),.0014)
        a.text('Panel markings',s,(x,-.191,z),.0063)
    a.text('Panel markings','Bosch',(-.058,-.1903,.061),.017)
    # The small armature-in-a-circle mark that precedes the wordmark.
    a.disk('Panel markings',(-.098,-.1905,.061),.0052,.00052,.00016,24,True)
    a.disk('Piano black',(-.098,-.19105,.061),.00415,.0005,.00015,24,True)
    for x,w,h in ((-.098,.0053,.0011),(-.1004,.0010,.0056),(-.0956,.0010,.0056)):
        a.box('Panel markings',(x,-.1917,.061),(w,.0006,h),.00022,2)


def fridge(a):
    a.box('White enamel',(0,.043,.925),(.594,.553,1.798),.014,4)
    feet(a,.242,.239,.023,.032)
    a.box('Ivory plastic',(0,.025,.047),(.556,.528,.068),.012)
    a.box('Ivory plastic',(0,.302,.173),(.500,.038,.220),.007)
    a.box('White ABS',(0,.036,1.810),(.576,.537,.044),.015)
    for z,h in ((.398,.700),(1.282,1.055)):
        a.box('Graphite rubber',(0,-.237,z),(.576,.018,h-.008),.006)
        a.box('White enamel',(0,-.268,z),(.600,.081,h),.022,5)
    for z in (.657,.993):
        # Offset molded handles next to the dividing seam.
        pts = [(-.213,-.307,z+d) for d in (-.064,.064)]
        for p in pts:
            a.box('White ABS',p,(.034,.022,.035),.009)
        a.tube('White ABS',[(-.213,y,z+d) for y,d in
                            ((-.308,-.069),(-.322,-.070),(-.336,-.059),(-.342,-.037),
                             (-.343,.035),(-.336,.057),(-.322,.069),(-.308,.069))],
               [.012,.014,.015,.015,.015,.015,.014,.012],16)
    a.text('Dark ink','Indesit',(.199,-.309,1.722),.014)
    a.disk('Dark ink',(.159,-.309,1.723),.0062,.00045,.0001,24,True)
    a.disk('White enamel',(.159,-.3095,1.723),.0047,.00045,.0001,24,True)
    a.box('Dark ink',(.159,-.3102,1.723),(.0013,.0005,.0067),.0002,2)


def hob(a):
    a.box('Graphite rubber',(0,0,.009),(.563,.477,.018),.005)
    a.box('Pressed steel',(0,0,.022),(.586,.500,.023),.005)
    a.box('Brushed stainless',(0,0,.035),(.592,.506,.020),.008,4)
    for x in (-.143,.143):
        a.box('Pressed steel',(x,.044,.045),(.259,.379,.005),.0024,4)
    for x,y,r in ((-.143,-.067,.056),(.143,-.067,.041),(-.143,.148,.037),(.143,.148,.048)):
        a.disk('Brushed stainless',(x,y,.046),r*1.18,.006,.002,36)
        a.disk('Satin black',(x,y,.050),r,.008,.0018,36)
        a.disk('Warm brass',(x,y,.056),r*.92,.007,.0008,36)
        a.disk('Cast iron',(x,y,.062),r*.94,.008,.002,36)
        # Thin vertical gas port slots in the crown.
        for i in range(24):
            theta = TAU*i/24
            c,s = math.cos(theta),math.sin(theta)
            X,Y = x+r*.922*c,y+r*.922*s
            a.add('Graphite rubber',[(X-s*u,Y+c*u,.0594+v) for u,v in
                                     ((-.0011,-.00165),(.0011,-.00165),(.0011,.00165),(-.0011,.00165))],
                  [(0,1,2,3)],[(c,s,0)]*4)
        a.disk('White ABS',(x+r*1.04,y-.015,.049),.0031,.010,.0007,12)
        a.disk('Polished chrome',(x+r*1.04,y-.015,.058),.0016,.004,.0005,12)
    # Two separate cast-iron trivets with short inward pan supports.
    for x in (-.143,.143):
        for dx in (-.116,.116):
            a.box('Cast iron',(x+dx,.041,.070),(.015,.397,.018),.004)
            for y in (-.133,.214):
                a.box('Graphite rubber',(x+dx,y,.055),(.019,.028,.017),.003)
        for y in (-.155,.239):
            a.box('Cast iron',(x,y,.070),(.239,.015,.018),.004)
        for y in (-.067,.148):
            for dx in (-.090,.090):
                a.box('Cast iron',(x+dx,y,.079),(.062,.014,.016),.0035)
        for y in (-.130,.215):
            a.box('Cast iron',(x,y,.079),(.014,.064,.016),.0035)
    for i in range(4):
        x = -.058 + i*.088
        a.disk('Satin black',(x,-.207,.045),.021,.003,.001,28)
        a.disk('Brushed stainless',(x,-.207,.047),.017,.017,.0026,28)
        a.box('Dark ink',(x,-.198,.0643),(.0018,.008,.00075),.00031,2)
        a.spots('Dark ink',[(x+dx*.004,-.180+dy*.004,.0451)
                           for dx,dy in ((-1,-1),(1,-1),(-1,1),(1,1))],.00115,sides=6)
        a.spots('Burgundy print',[(x+(-1 if i%2==0 else 1)*.004,
                                 -.180+(-1 if i<2 else 1)*.004,.04525)],.00135,sides=6)
    a.text('Dark ink','GAS',(-.227,-.212,.0452),.013,top=True)


def tank(a):
    r = .242
    a.lathe('Ivory plastic',(0,0,0),[(0,.216),(.004,.225),(.012,.231),(.029,.232),(.033,.230)],64)
    a.lathe('White enamel',(0,0,0),[(.023,.225),(.030,.235),(.042,.240),(.058,r),
                                     (.811,r),(.824,.240),(.837,.233),(.845,.221)],80)
    a.lathe('White ABS',(0,0,0),[(.838,.224),(.842,.235),(.849,.240),(.855,.237),
                                  (.863,.221),(.872,.191),(.876,.115),(.878,.055)],64)
    for x,s in ((-.071,'LCD grey-green'),(.071,'Burgundy print')):
        a.disk('Ivory plastic',(x,.040,.862),.031,.020,.002,24)
        a.disk(s,(x,.040,.879),.022,.008,.001,24)
        a.disk('Warm brass',(x,.040,.885),.015,.031,.0014,24)
        for z in (.902,.907,.912):
            a.disk('Satin nickel',(x,.040,z),.0156,.0019,.00045,24)
    a.disk('Graphite rubber',(0,-.239,.707),.031,.013,.002,36,True)
    a.disk('Polished chrome',(0,-.250,.707),.0277,.006,.0018,36,True)
    a.disk('White ABS',(0,-.255,.707),.0230,.0015,.0005,36,True)
    a.spots('Dark ink',[(.0185*math.sin(t),-.257,.707+.0185*math.cos(t))
                        for t in (i*.40 for i in range(-5,6))],.0011,True,6)
    a.tube('Burgundy print',[(0,-.2575,.707),(.010,-.2575,.717)],.0012,8,(0,1,0))
    a.spots('Dark ink',[(0,-.259,.707)],.0024,True)
    # Printed label projected onto the cylindrical enamel, with enough strips for its curvature.
    def curve(x):
        return r-math.sqrt(r*r-x*x)
    def label(mat, x, z, w, h, lift):
        n = max(2,math.ceil(w/.012))
        vs = [(u,-r+curve(u)-lift,z+v) for i in range(n+1)
              for u in [x+w*(i/n-.5)] for v in (-h*.5,h*.5)]
        a.add(mat,vs,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)],
              [(u/r,-math.sqrt(r*r-u*u)/r,0) for u,_,_ in vs])
    label('Burgundy print',0,.443,.169,.307,.00105)
    label('White ABS',0,.443,.160,.298,.0018)
    for i,(title,sub) in enumerate((('INOX','STAINLESS STEEL'),('80 L','CAPACITY'),('2 kW','HEATING'),('ECO','THERMAL CONTROL'))):
        z = .514-i*.053
        label('Burgundy print',.017,z,.119,.047,.00215)
        a.text('White ABS',title,(.017,-r-.0027,z+.006),.020,front_curve=curve)
        a.text('White ABS',sub,(.017,-r-.0027,z-.012),.0083,front_curve=curve)
    a.text('Dark ink','THERMO  /  INOX',(0,-r-.0023,.573),.015,front_curve=curve)
    a.box('Ivory plastic',(0,-.226,.114),(.078,.030,.049),.012,4)
    a.spots('Status green',[(0,-.2413,.118)],.0030,True,10)


def boiler(a):
    a.box('Pressed steel',(0,.074,.369),(.397,.207,.623),.014,4)
    a.box('White enamel',(0,-.004,.370),(.424,.272,.621),.022,5)
    a.box('White ABS',(0,-.096,.379),(.418,.098,.590),.024,5)
    a.box('Ivory plastic',(0,-.101,.125),(.361,.084,.085),.021,5)
    a.box('Pressed steel',(0,.016,.078),(.363,.165,.030),.007)
    for s in (-1,1):
        for i in range(10):
            a.box('Dark ink',(s*.2124,.058,.489+i*.011),(.0008,.033,.004),.00035,2)
    a.box('Pressed steel',(0,-.147,.222),(.239,.020,.109),.009,4)
    a.box('Ivory plastic',(0,-.157,.224),(.224,.011,.096),.005,4)
    a.box('Satin black',(0,-.163,.239),(.087,.007,.046),.003,3)
    a.box('LCD grey-green',(0,-.167,.241),(.074,.004,.033),.0017)
    digits(a,'48',-.003,-.1695,.241,.015,'Dark ink')
    a.text('Dark ink','°C',(.023,-.1695,.243),.010)
    for x,t in ((-.059,'−'),(-.020,'i'),(.020,'+'),(.059,'OK')):
        a.box('White ABS',(x,-.163,.200),(.025,.007,.019),.0032)
        a.text('Dark ink',t,(x,-.167,.200),.0084)
    a.spots('Status green',[(.069,-.163,.243)],.0026,True,10)
    a.text('Dark ink','ECO',(0,-.1455,.333),.018)
    a.text('Dark ink','COMPACT',(0,-.1455,.319),.0082)
    a.disk('White ABS',(0,.033,.677),.063,.029,.003,40)
    a.disk('Pressed steel',(0,.033,.698),.051,.023,.0025,40)
    a.disk('Graphite rubber',(0,.033,.721),.039,.0009,.0003,40)
    for i,x in enumerate((-.151,-.080,0,.080,.151)):
        a.disk('Polished chrome',(x,.005,.035),.012,.045,.0015,24)
        a.disk('Warm brass',(x,.005,.021),.017,.021,.0015,6)
        a.disk('Burgundy print' if i in (0,4) else 'Warm brass',(x,.005,.015),.013,.009,.0013,24)
        a.disk('Warm brass',(x,.005,0),.010,.018,.0014,24)
        a.disk('Graphite rubber',(x,.005,0),.006,.00035,.0001,20)


def rounded_rect(x,y,w,d,r,z,n=9):
    return [Vector((x+sx*(w*.5-r)+r*math.cos(theta),
                    y+sy*(d*.5-r)+r*math.sin(theta),z))
            for i,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1)))
            for j in range(n) for theta in [(i+j/(n-1))*math.pi*.5]]


def sheet_loft(a, specs, layers):
    rings = [rounded_rect(*s) for s in specs]
    k = len(rings[0])
    norms = []
    for i, ring in enumerate(rings):
        ns = []
        for j in range(k):
            u = (ring[(j+1)%k]-ring[(j-1)%k]).normalized()
            v = Vector((0,0,0))
            if i:
                v += (ring[j]-rings[i-1][j]).normalized()
            if i+1<len(rings):
                v += (rings[i+1][j]-ring[j]).normalized()
            ns.append(u.cross(v).normalized())
        norms.append(ns)
    for i,mat in enumerate(layers):
        a.add(mat,rings[i]+rings[i+1],[(j,(j+1)%k,k+(j+1)%k,k+j) for j in range(k)],norms[i]+norms[i+1])
    a.add(layers[-1],rings[-1],[tuple(range(k))],[(0,0,1)]*k)


def sink(a):
    # The whole basin rises above the worktop plane, including its recessed floor.
    a.box('Pressed steel',(0,0,.003),(.772,.482,.006),.0025)
    sheet_loft(a, [
        (0,0,.780,.490,.029,.003), (0,0,.780,.490,.029,.032),
        (0,0,.777,.487,.028,.041), (0,0,.767,.477,.026,.047),
        (0,0,.749,.459,.028,.048), (0,0,.731,.441,.029,.044),
        (.169,-.013,.365,.360,.039,.043), (.169,-.013,.354,.349,.039,.042),
        (.169,-.013,.344,.339,.040,.036), (.169,-.013,.315,.309,.043,.015),
        (.169,-.013,.297,.289,.045,.009), (.174,-.017,.274,.260,.048,.008),
    ], ['Pressed steel','Brushed stainless','Brushed stainless','Polished chrome',
        'Brushed stainless','Brushed stainless','Brushed stainless','Brushed stainless',
        'Recessed stainless','Recessed stainless','Recessed stainless'])
    for i in range(7):
        y = -.157+i*.048
        a.box('Brushed stainless',(-.180,y,.044),(.283-abs(i-3)*.008,.012,.008),.0037,4)
    a.disk('Pressed steel',(.194,-.050,.008),.028,.0025,.0011,40)
    a.disk('Polished chrome',(.194,-.050,.010),.0225,.0029,.001,40)
    a.spots('Dark ink',[(.194+r*math.cos(j*TAU/n),-.050+r*math.sin(j*TAU/n),.0131)
                        for r,n in ((.015,12),(.008,6),(0,1)) for j in range(n)],.0019,sides=8)
    # Small slot for the overflow, let into the upper back of the bowl.
    a.box('Polished chrome',(.204,.152,.036),(.046,.010,.0038),.0017)
    a.box('Dark ink',(.204,.149,.038),(.034,.004,.0013),.00058,2)
    x,y = .031,.179
    a.disk('Ivory plastic',(x,y,.043),.027,.007,.0012,36)
    a.disk('Satin nickel',(x,y,.047),.026,.009,.0023,36)
    a.disk('Satin nickel',(x,y,.052),.020,.064,.004,36)
    a.disk('Polished chrome',(x,y,.112),.017,.013,.002,36)
    pts = [(x,y,.118),(x,y,.133),(x,y,.203)]
    for j in range(1,17):
        t = math.pi*j/16
        pts.append((x+.037*(1-math.cos(t)), y-.066*(1-math.cos(t)),.203+.059*math.sin(t)))
    pts.extend([(x+.074,y-.132,.192),(x+.074,y-.132,.175)])
    a.tube('Satin nickel',pts,.0095,16)
    a.disk('Polished chrome',(x+.074,y-.132,.169),.011,.010,.0014,28)
    a.disk('Graphite rubber',(x+.074,y-.132,.1684),.0078,.001,.0002,24)
    a.tube('Satin nickel',[(x-.015,y,.097),(x-.035,y,.104),(x-.055,y-.006,.100),
                            (x-.080,y-.016,.093)], [.008,.0085,.0078,.0055],12,(0,0,1))
    for dx,mat in ((-.008,'Burgundy print'),(.008,'LCD grey-green')):
        a.spots(mat,[(x+dx,y,.1252)],.0016,sides=8)


def inspect_glb(path):
    data = path.read_bytes()
    assert struct.unpack_from('<4sII',data) == (b'glTF',2,len(data)), path
    js_len, js_id = struct.unpack_from('<I4s',data,12)
    assert js_id == b'JSON', path
    doc = json.loads(data[20:20+js_len])
    bin_len, bin_id = struct.unpack_from('<I4s',data,20+js_len)
    assert bin_id == b'BIN\0' and 28+js_len+bin_len == len(data), path
    body = 28+js_len
    assert not doc.get('images') and not doc.get('animations'), path
    assert 'uri' not in doc['buffers'][0], path
    for node in doc['nodes']:
        assert not {'translation','rotation','scale','matrix'}.intersection(node), (path,node)
    accessors = doc['accessors']
    views = doc['bufferViews']

    def array(a, fmt):
        view = views[a['bufferView']]
        step = view.get('byteStride',struct.calcsize(fmt))
        offset = body+view.get('byteOffset',0)+a.get('byteOffset',0)
        return [struct.unpack_from(fmt,data,offset+i*step) for i in range(a['count'])]

    prims = [p for mesh in doc['meshes'] for p in mesh['primitives']]
    lo, hi = [math.inf]*3, [-math.inf]*3
    triangles = 0
    for p in prims:
        assert p.get('mode',4) == 4, path
        a = accessors[p['attributes']['POSITION']]
        assert a['componentType'] == 5126 and a['type'] == 'VEC3', path
        coords = array(a,'<fff')
        normals = array(accessors[p['attributes']['NORMAL']],'<fff')
        assert len(normals) == len(coords), path
        assert all(abs(sum(n*n for n in v)-1)<1e-4 for v in normals), path
        ix = accessors[p['indices']]
        indices = array(ix,{5121:'<B',5123:'<H',5125:'<I'}[ix['componentType']])
        assert len(indices)%3 == 0 and max(indices)[0] < len(coords), path
        triangles += len(indices)//3
        assert all(math.isfinite(x) for v in coords for x in v), path
        for j,axis in enumerate(zip(*coords)):
            mn,mx = min(axis),max(axis)
            assert abs(a['min'][j]-mn)<1e-6 and abs(a['max'][j]-mx)<1e-6, path
            lo[j],hi[j] = min(lo[j],mn),max(hi[j],mx)
    assert len(prims) <= 15 and len(set(p['material'] for p in prims)) == len(prims), path
    assert abs(lo[1])<1e-6 and abs(hi[0]+lo[0])<1e-6 and abs(hi[2]+lo[2])<1e-6, path
    return {'file': str(path.relative_to(OUT.parents[1])),
            'bbox_min_m': [round(n,6) for n in lo], 'bbox_max_m': [round(n,6) for n in hi],
            'size_m': [round(b-a,6) for a,b in zip(lo,hi)], 'draw_calls':len(prims),
            'triangles':triangles, 'bytes':len(data)}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    OUT.mkdir(parents=True,exist_ok=True)
    mats = palette()
    reports = []
    for fn in (oven,micro,fridge,hob,tank,boiler,sink):
        for obj in list(bpy.context.scene.objects):
            bpy.data.objects.remove(obj,do_unlink=True)
        for mesh in list(bpy.data.meshes):
            if not mesh.users:
                bpy.data.meshes.remove(mesh)
        asset = Asset()
        fn(asset)
        reports.append(asset.export(fn.__name__,mats))
    print('GLB_REPORT '+json.dumps(reports,separators=(',',':')),flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        traceback.print_exc()
        os._exit(1)  # Blender otherwise exits 0 on script exceptions without --python-exit-code.
