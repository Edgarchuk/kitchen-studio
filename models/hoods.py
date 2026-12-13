"""Build three 596 mm hoods: blender -b --factory-startup --python models/hoods.py.

Metres; Blender front is -Y, exported glTF front is +Z. One mesh per material.
"""

import json
import math
import os
import sys
import traceback
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bmesh
import bpy
from mathutils import Vector

from appliances import Asset, palette, pbr, sheet_loft

STEEL = 'Brushed stainless'
FILTER = 'Pressed steel'
DARK = 'Graphite rubber'
BLACK = 'Satin black'
GLASS = 'Piano black'
INK = 'Panel markings'
BRASS = 'Warm brass'
LAMP = 'Warm LED diffuser'
CREAM = 'Warm cream enamel'
OAK = 'Honey oak'
GRAIN = 'Oak grain'


def underside(a, y, depth, lamp_y, trim, lamp_x=.221):
    """Two removable grease filters with folded flutes and separate downlights."""
    for x in (-.105, .105):
        a.box(FILTER, (x, y, .006), (.199, depth, .010), .002, 2)
        a.box(DARK, (x, y, .0028), (.182, depth-.019, .003), .001, 2)
        pitch = .0054
        count = int((depth-.027)/pitch)
        for i in range(count):
            v = y + (i-(count-1)*.5)*pitch
            # Two faces of each inexpensive folded-metal louver, viewed from below.
            a.add(FILTER, [(x+dx, v+dy, z) for dx in (-.089, .089)
                           for dy, z in ((-.0021, .00165), (.0003, .0008), (.0021, .00165))],
                  [(0, 1, 4, 3), (1, 2, 5, 4)])
        a.box(FILTER, (x, y+depth*.5-.017, .002), (.037, .019, .0034), .0015, 2)
        a.box(DARK, (x, y+depth*.5-.017, .0008), (.024, .006, .001), .00045, 2)
    for x in (-lamp_x, lamp_x):
        a.disk(DARK, (x, lamp_y, .0022), .024, .006, .0011, 24)
        a.disk(trim, (x, lamp_y, .0011), .0215, .004, .0009, 24)
        a.disk(LAMP, (x, lamp_y, 0), .0177, .0018, .00055, 24)


def chimney(a, mat, bottom, split, width, depth):
    # Telescopic upper section sits behind the rolled edges of the lower shroud.
    a.box(mat, (0, -depth*.5, (split+bottom)*.5), (width, depth, split-bottom), .004, 3)
    a.box(mat, (0, -(depth-.007)*.5, (split+.726)*.5),
          (width-.012, depth-.007, .734-split), .003, 3)


def controls(a, y, z, mat, label_mat, touch=False):
    for x, label in zip((-.045, -.023, 0, .023, .045), ('I', '1', '2', '3', '+')):
        if not touch:
            a.disk(mat, (x, y+.0005, z), .0052, .0021, .00055, 12, True)
        a.text(label_mat, label, (x, y-(.0017 if not touch else .0003), z), .0067)
    if touch:
        a.spots(LAMP, [(.023, y-.0004, z+.006)], .00135, True, 8)


def angled(a):
    chimney(a, BLACK, .375, .578, .258, .183)
    # The body grows towards the front as it rises; the solid glass overhangs its edges.
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        t = v.co.z+.5
        f = -.190-.199*t
        v.co = (v.co.x*(.553-.012*t), (v.co.y+.5)*(-.003-f)+f, .020+.376*t)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.004, segments=2, affect='EDGES')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.verts.index_update()
    a.add(BLACK, [tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces])
    bm.free()
    a.box(BLACK, (0, -.098, .017), (.566, .180, .021), .004, 2)
    underside(a, -.076, .105, -.126, STEEL, .240)

    z0, slope = .216, .55
    # Build the face in its own coordinate plane, then slant the whole assembly.
    # Set the top-front extremum from the *beveled* panel, not its sharp envelope.
    face = Asset()
    for x in (-.185, .185):
        face.box(BLACK, (x, .018, z0), (.032, .027, .280), .003, 2)
    face.box(BLACK, (0, .005, z0), (.590, .014, .356), .006, 3)
    face.box(GLASS, (0, -.002, z0), (.596, .008, .352), .0035, 3)
    face.box(BLACK, (0, -.0065, .136), (.134, .002, .025), .00085, 2)
    controls(face, -.00755, .136, BLACK, INK, touch=True)
    a_offset = -.410 - min(y-slope*(z-z0) for vs, _, _ in face.parts.values() for _, y, z in vs)
    for mat, (vs, fs, ns) in face.parts.items():
        a.add(mat, [(x, y+a_offset-slope*(z-z0), z) for x, y, z in vs], fs,
              [(Vector((n[0], n[1], n[2]+slope*n[1])).normalized() if n is not None else None) for n in ns])


def steel(a):
    chimney(a, STEEL, .041, .541, .259, .207)
    a.box(STEEL, (0, -.2475, .029), (.596, .495, .036), .004, 3)
    a.box(STEEL, (0, -.25, .043), (.592, .500, .012), .0028, 3)
    a.box(FILTER, (0, -.238, .012), (.569, .451, .012), .0035, 2)
    a.box(BLACK, (0, -.4945, .024), (.533, .006, .018), .0025, 3)
    controls(a, -.4976, .024, BLACK, INK, touch=True)
    underside(a, -.196, .278, -.384, STEEL, .225)


def oak_trim(a):
    # Bullnose cap and fine stepped reveal make the timber band read in silhouette.
    for width, depth, z, height, bevel in (
        (.596, .490, .015, .015, .0034),
        (.587, .483, .032, .027, .0025),
        (.593, .487, .047, .010, .0027),
    ):
        a.box(OAK, (0, -depth*.5, z), (width, depth, height), bevel, 3)
    # Tapered, irregular grain ribbons, baked as a single extra primitive.
    for i in range(10):
        length = .107+.034*(i % 5)
        x0 = -.277+.035*((7*i) % 12)
        z0 = .0224+.002*i
        vs = []
        for j in range(13):
            t = j/12
            x = x0+length*t
            z = z0+.00052*math.sin(9*t+i)+.00031*math.sin(21*t+.8*i)
            w = .00036*max(.06, math.sin(math.pi*t))*(.62+.38*math.cos(7*t+i)**2)
            if i % 2:
                vs.extend(((.29366, -.462+(x+.277)*.76, z-w), (.29366, -.462+(x+.277)*.76, z+w)))
            else:
                vs.extend(((x, -.48315, z-w), (x, -.48315, z+w)))
        a.add(GRAIN, vs, [(2*j, 2*j+2, 2*j+3, 2*j+1) for j in range(12)])
        if i % 2:
            a.add(GRAIN, [(-x, y, z) for x, y, z in vs],
                  [(2*j+1, 2*j+3, 2*j+2, 2*j) for j in range(12)])


def classic(a):
    chimney(a, CREAM, .338, .545, .254, .221)
    specs = [
        (.580, .478, .016, .049), (.583, .480, .017, .056),
        (.578, .474, .017, .068), (.559, .456, .019, .086),
        (.293, .258, .015, .299), (.274, .236, .013, .323),
        (.274, .236, .013, .343), (.260, .226, .012, .352),
    ]
    sheet_loft(a, [(0, -d*.5, w, d, r, z, 5) for w, d, r, z in specs], [CREAM]*(len(specs)-1))
    oak_trim(a)
    a.box(FILTER, (0, -.236, .012), (.535, .422, .013), .003, 2)
    underside(a, -.194, .262, -.378, BRASS, .223)
    a.box(BRASS, (0, -.4833, .032), (.137, .0021, .018), .002, 3)
    controls(a, -.4846, .032, BRASS, DARK)
    for x in (-.086, .086):
        a.disk(BRASS, (x, -.4827, .032), .0034, .0017, .00055, 12, True)
        a.box(DARK, (x, -.4845, .032), (.0026, .0003, .00046), .00013, 1)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    mats = palette()
    for name, spec in {
        LAMP: ((1., .85, .62), .39, 0, 0, .48),
        CREAM: ((.83, .741, .589), .34, .03, .23),
        OAK: ((.39, .214, .102), .39, 0, .19),
        GRAIN: ((.275, .132, .054), .43),
    }.items():
        mats[name] = pbr(name, *spec)
    report = []
    for name, build, depth in (('hoodAngle', angled, .410), ('hoodSteel', steel, .500),
                               ('hoodClassic', classic, .490)):
        for obj in list(bpy.context.scene.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        asset = Asset()
        build(asset)
        info = asset.export(name, mats)
        assert info['size_m'] == [.596, .730, depth], info
        assert info['bbox_min_m'][1] == 0 and info['bbox_max_m'][1] == .730, info
        assert info['draw_calls'] <= 10, info
        report.append(info)
    print('GLB_REPORT '+json.dumps(report, separators=(',', ':')), flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        traceback.print_exc()
        os._exit(1)  # Blender does not otherwise fail the shell command on script errors.
