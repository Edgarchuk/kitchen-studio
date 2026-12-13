"""Run from the repository root in Blender (or pass ROOT via the Blender MCP)."""
import bpy, math, mathutils, random, os
from math import sin,cos,pi
from pathlib import Path
random.seed(21)
root=Path(globals().get('ROOT',os.getcwd()))/'public'/'models'
scene=bpy.data.scenes.new('Kitchen · details')
window=bpy.context.window
previous=window.scene
window.scene=scene
mats={}
def paint(o,c):
    if c not in mats:
        m=bpy.data.materials.new('Kitchen '+c)
        m.diffuse_color=tuple((int(c[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
        m.roughness=.63
        m.use_nodes=True
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value=m.diffuse_color
        bsdf.inputs['Roughness'].default_value=.63
        mats[c]=m
    o.data.materials.append(mats[c]); return o
def lathe(x,y,z,profile,color,n=32):
    vs=[(x+r*cos(a*2*pi/n),y+r*sin(a*2*pi/n),z+h) for r,h in profile for a in range(n)]
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
    mesh=bpy.data.meshes.new('Clay');mesh.from_pydata(vs,[],fs);mesh.update()
    o=bpy.data.objects.new('Handmade',mesh);scene.collection.objects.link(o)
    for p in mesh.polygons:p.use_smooth=True
    return paint(o,color)
def oval(x,y,z,a,b,c,color,ang=0,tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=(x,y,z));o=bpy.context.object;o.scale=(a,b,c);o.rotation_euler=(0,tilt,ang);bpy.ops.object.shade_smooth();return paint(o,color)
def stem(p,q,r,color):
    v=mathutils.Vector(q)-mathutils.Vector(p);bpy.ops.mesh.primitive_cylinder_add(vertices=7,radius=r,depth=v.length,location=v/2+mathutils.Vector(p));o=bpy.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();paint(o,color)
def export(name):
    bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=list(scene.objects)[0];bpy.ops.object.join();o=bpy.context.object
    bpy.ops.export_scene.gltf(filepath=str(root/(name+'.glb')),use_selection=True,use_active_scene=True,export_format='GLB',export_cameras=False,export_lights=False)
    bpy.data.objects.remove(o,do_unlink=True)
try:
    lathe(0,0,0,[(0,0),(.049,0),(.062,.012),(.073,.066),(.068,.123),(.046,.154),(.032,.16),(.03,.207),(.023,.207),(.022,.18),(0,.18)],'a97d5a')
    for j in range(9):
        a=j*2.4;h=random.uniform(.38,.60);r=random.uniform(.045,.165);p=(0,0,.18);q=(r*cos(a),r*sin(a),h);stem(p,q,.0017,'665432')
        for k in range(8):
            t=.23+k*.105;u=a+(-1)**k*1.35;length=random.uniform(.029,.05)
            oval(q[0]*t+length*.75*cos(u),q[1]*t+length*.75*sin(u),.18+(h-.18)*t+.012,length,.014,.003,random.choice(['475839','657140','98a06b','374b2a']),u,-.45)
    export('vase')
    lathe(0,0,0,[(0,.001),(.061,0),(.066,.011),(.109,.033),(.151,.073),(.153,.084),(.145,.084),(.102,.043),(.071,.025),(0,.025)],'ede4cc')
    for j in range(8):
        a=j*2*pi/5;r=.08 if j<5 else .046
        oval(r*cos(a),r*sin(a),.079 if j<5 else .127,.044,.035,.034,['eeb322','efca3f','afbd43','ed9b17'][j%4],a,-.25)
    export('bowl')
    for j in range(3):
        x=j*.12-.12;h=[.205,.15,.12][j]
        lathe(x,0,0,[(0,0),(.047,0),(.053,.01),(.052,h-.01),(.048,h),(0,h)],['e8e1d4','6d7563','b99a73'][j]);lathe(x,0,h,[(0,0),(.052,0),(.052,.012),(.047,.016),(0,.016)],'795335')
    export('jars')
finally:
    window.scene=previous
    bpy.data.scenes.remove(scene)
