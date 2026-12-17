"""Rebuild the editable player library and bake its evaluated meshes for WebGL.
Run from the repository root with blender -b -t 2 -P art/players.py.
"""
import bpy
import sys
import os
import math
import struct
import json
from mathutils import Vector
from math import sin,cos,pi
sys.path.insert(0, os.path.dirname(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
palette={'hair':'512f32','light':'764736','glint':'9d6144','deep':'382134','skin':'f6aa73','ear':'dc735c','kit':'fa3938','shadow':'ba2139'}
cream='#fff9e6'
def color(key):
    h=palette.get(key,key).lstrip('#')
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
def material(key):
    m=bpy.data.materials.get(key) or bpy.data.materials.new(key)
    m.diffuse_color=color(key)
    return m
def xyz(p):
    x,y,z=p
    return (x,-z,y)
def make(name,part,verts,faces,mat,sub=1):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([xyz(v) for v in verts],[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    obj['part']=part
    scene.collection.objects.link(obj)
    mesh.materials.append(material(mat))
    for poly in mesh.polygons:poly.use_smooth=True
    if sub:
        mod=obj.modifiers.new('Round silhouette','SUBSURF')
        mod.levels=mod.render_levels=sub
    return obj
def loft(name,part,mat,rings,n=20,offset=None):
    verts=[]
    for y,rx,rz,z in rings:
        for i in range(n):
            t=2*pi*i/n
            verts.append((rx*sin(t),y+(offset(t) if offset else 0),z+rz*cos(t)))
    return make(name,part,verts,quads(len(rings),n),mat)
def quads(rows,n):
    faces=[]
    for j in range(rows-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    return faces
def oval(part,mat,center,radii,name='Curl'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=xyz(center))
    ob=bpy.context.object
    ob.name=name
    ob.scale=radii[0],radii[2],radii[1]
    ob['part']=part
    ob.data.materials.append(material(mat))
    for f in ob.data.polygons:f.use_smooth=True
def lock(part,mat,points,depth=1,name='Swoop',n=8):
    # Tapered cross sections follow a groomed spine. Off-axis highlights are
    # separate ribbons so they remain visible over dark hair at match scale.
    verts=[]
    for j,(x,y,z,r) in enumerate(points):
        b=points[min(j+1,len(points)-1)]
        a=points[max(0,j-1)]
        dx,dy=b[0]-a[0],b[1]-a[1]
        l=math.hypot(dx,dy) or 1
        for i in range(n):
            t=i*2*pi/n
            verts.append((x+dy/l*r*sin(t),y-dx/l*r*sin(t),z+depth*r*cos(t)))
    make(name,part,verts,quads(len(points),n),mat)

loft('Peach • cheek & jaw','head','skin',[
 (-.507,.001,.001,.08),(-.49,.18,.19,.085),(-.441,.37,.352,.075),
 (-.354,.524,.461,.062),(-.235,.598,.518,.038),(-.115,.606,.54,.028),
 (.089,.586,.536,.02),(.247,.56,.52,.008),(.412,.43,.424,0),(.507,.245,.243,0),(.545,.001,.001,0)
],32)
for s in [-1,1]:
    oval('ears','skin',(s*.566,-.152,.008),(.108,.113,.083),'Ear')
    oval('ears','ear',(s*.591,-.157,.068),(.054,.065,.028),'Concha')

for index in range(4):
    p='style'+str(index)
    # Continuous sculpt from nape to crown with a forward hairline.
    rings=[(-.411,.17,.13,-.237),(-.335,.42,.25,-.237),(-.16,.592,.402,-.174),(.052,.621,.505,-.114),(.252,.632,.581,-.046),(.443,.54,.519,-.028),(.585,.403,.392,-.044),(.664,.18,.18,-.045),(.673,.001,.001,-.04)]
    loft('Crown',p,'hair',rings)
    for s in [-1,1]:
        lock(p,'hair',[(s*.442,.36,.25,.04),(s*.514,.215,.23,.105),(s*.563,.056,.206,.063),(s*.513,-.13,.23,.002)],1.26)
        for i in range(3):
            x=s*(.38+.086*i)
            lock(p,'deep',[(x*.8,-.012,-.31,.04),(x,-.185,-.28+i*.065,.102),(x*.95,-.356+i*.04,-.26+i*.064,.001)],1.21)
    # Rolled edge, off-white piping and embroidered sun on a tilted terry band.
    tilt=lambda t:.042*sin(t)-.039*(1-cos(t))
    loft('Terry band',p,'kit',[(.132,.602,.56,-.014),(.14,.649,.612,-.02),(.218,.655,.622,-.02),(.34,.648,.607,-.024),(.359,.597,.588,-.022)],32,tilt)
    loft('Piping',p,cream,[(.166,.651,.618,-.02),(.181,.655,.619,-.02),(.19,.654,.62,-.02)],32,tilt)
    oval(p,cream,(0,.257,.6),(.07,.049,.015),'Sun patch')
    for s in [-1,1]:
        lock(p,'#ffb826',[(s*.059,.264,.61,.006),(s*.028,.279,.616,.015),(0,.278,.62,.009)],.7,'Ray')
    # Folded tie ends, readable from the baseline.
    if index!=3:
        oval(p,'kit',(-.34,.154,-.53),(.122,.091,.092),'Knot')
        for d in [0,1]:
            lock(p,'kit',[(-.344,.153,-.535,.042),(-.435,.119,-.59,.094),(-.537+.08*d,.043-.102*d,-.553,.075),(-.72+.24*d,.02-.272*d,-.472,.009)],.38,'Ribbon')
    if index==0:
        # Large interleaving forelocks, layered temples, split tips at the crown.
        for s in [-1,1]:
            lock(p,'hair',[(s*.211,.536,.167,.076),(s*.398,.483,.259,.166),(s*.531,.348,.316,.126),(s*.691,.281,.239,.002)],1.42)
            lock(p,'hair',[(s*.335,.432,.126,.12),(s*.543,.291,.097,.15),(s*.647,.168,.126,.092),(s*.719,.201,.152,.001)],1.18)
        lock(p,'hair',[(.254,.431,.252,.04),(.147,.606,.25,.192),(-.118,.641,.276,.19),(-.38,.543,.291,.142),(-.57,.61,.236,.001)],1.28)
        lock(p,'light',[(.11,.567,.115,.029),(.009,.709,.149,.124),(-.159,.847,.1,.079),(-.243,.976,.117,.001)])
        lock(p,'hair',[(.171,.489,-.01,.108),(.192,.697,.006,.097),(.336,.893,.024,.002)])
        lock(p,'hair',[(.272,.407,.364,.074),(.146,.543,.436,.179),(-.093,.505,.479,.178),(-.25,.417,.506,.128),(-.474,.374,.504,.076),(-.596,.449,.393,.001)],1.16)
        lock(p,'light',[(.186,.514,.522,.003),(.079,.581,.595,.037),(-.062,.567,.682,.039),(-.245,.469,.642,.02),(-.354,.433,.612,.001)],.43)
        lock(p,'glint',[(-.195,.479,.656,.001),(-.147,.517,.681,.019),(-.064,.539,.694,.002)],.56)
        lock(p,'hair',[(.085,.508,.405,.058),(.286,.485,.389,.166),(.383,.395,.439,.132),(.412,.255,.492,.013)],1.26)
        lock(p,'light',[(.239,.567,.527,.003),(.31,.53,.564,.023),(.372,.455,.592,.003)],.55)
    if index==1:
        for s in [-1,1]:
            oval(p,'kit',(s*.469,.433,-.152),(.192,.148,.176))
            for i in range(7):
                t=i*2*pi/7
                oval(p,'hair',(s*(.569+.127*cos(t)),.544+.118*sin(t),-.201),(.155,.156,.198))
            oval(p,'light',(s*.568,.572,-.131),(.19,.188,.196))
            for i in range(3):
                x=.091+.16*i
                lock(p,'hair',[(s*x,.532,.236,.061),(s*x,.471,.406,.148),(s*(x+.085),.328,.492-x*x*.68,.122),(s*(x+.126),.24,.531-x*x*.62,.003)])
    if index==2:
        for i in range(5):
            x=(i-2)*.201
            h=[.534,.719,.834,.733,.558][i]
            lock(p,'hair',[(x-.13,.312,.301,.014),(x,.422,.35,.167),(x+.061,.549,.358,.141),(x+[.082,.173,.238,.267,.233][i],h,.25,.002)],1.67)
            if i in (1,2):lock(p,'light',[(x-.023,.387,.58,.001),(x+.04,.453,.59,.019),(x+.109,.531,.548,.001)])
    if index==3:
        oval(p,'kit',(0,.413,-.501),(.205,.172,.145))
        for i in [-1,0,1]:
            lock(p,'hair',[(0,.441,-.504,.09),(.185,.481+i*.103,-.588,.18),(.383,.371+i*.122,-.664,.19),(.479+i*.083,.089,-.713,.146),(.565+i*.08,-.125,-.721,.086),(.718,-.247+i*.068,-.662,.002)],1.1)
        for s in [-1,1]:
            lock(p,'hair',[(0,.444,.344,.068),(.19*s,.54,.371,.167),(.364*s,.414,.393,.134),(.59*s,.201,.217,.092),(.547*s,-.193,.17,.002)],1.3)

import kit
kit.build()
exec(open('art/export.py').read())
