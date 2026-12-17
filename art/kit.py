"""PLAYDAY court kit. Build local meshes for the articulated tennis rig in Blender.

All drafting coordinates are x (across), y (up), z (forward), in metres.
The output meshes have the Blender Z-up convention and joint-local origins.
"""
from math import cos, sin, sqrt, pi, tau
import bpy

MILK = '#fff9ea'
BLUE = '#17304b'
INK = '#102339'
SUN = '#ffcb2a'
MIST = '#bcdbe6'
KIT = 'kit'
SKIN = 'skin'


def _material(name):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        rgb = {SKIN: '#eea36c', KIT: '#ff403e'}.get(name, name)
        mat.diffuse_color = [pow(int(rgb[i:i+2],16)/255,2.2) for i in [1,3,5]] + [1]
        mat.roughness = .85
    return mat


def _mesh(part, label, rows, color, loop=True, closed=False, caps=False):
    """Loft quads. Panel seams are edges in the same mesh so the kit can be recoloured."""
    n = len(rows[0])
    verts = [(x,-z,y) for row in rows for x,y,z in row]
    faces, paint = [], []
    for i in range(len(rows) if closed else len(rows)-1):
        a,b = i*n, ((i+1)%len(rows))*n
        for j in range(n if loop else n-1):
            k = (j+1)%n
            faces.append((a+j,a+k,b+k,b+j))
            paint.append(color(i,j) if callable(color) else color)
    if caps:
        faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
        paint.extend([paint[0],paint[-1]])
    geo = bpy.data.meshes.new(label)
    geo.from_pydata(verts, [], faces)
    slots = list(dict.fromkeys(paint))
    for swatch in slots:
        geo.materials.append(_material(swatch))
    for poly, value in zip(geo.polygons,paint):
        poly.material_index = slots.index(value)
        poly.use_smooth = len(poly.vertices) == 4
    geo.update()
    obj = bpy.data.objects.new(label,geo)
    obj['part'] = part
    bpy.context.collection.objects.link(obj)
    return obj


def _soft(value,p):
    return (-1 if value < 0 else 1) * abs(value)**p


def _shell(part, label, profile, color, n=16, power=1, warp=None):
    rows = []
    for i, ring in enumerate(profile):
        y,w,d = ring[:3]
        cx,cz = ring[3:] if len(ring)==5 else (0,0)
        row=[]
        for j in range(n):
            t=tau*j/n
            x=cx+w*_soft(sin(t),power)
            z=cz+d*_soft(cos(t),power)
            point=(x,y,z)
            row.append(warp(i,j,t,*point) if warp else point)
        rows.append(row)
    if isinstance(color,list):
        palette=color
        color=lambda i,j: palette[i]
    _mesh(part,label,rows,color,caps=True)


def _trim(part,label,points,color,n=6):
    """Rounded piping, varying width along an XY centreline."""
    rows=[]
    for i,(x,y,z,r) in enumerate(points):
        a,b = points[max(0,i-1)], points[min(len(points)-1,i+1)]
        dx,dy=b[0]-a[0],b[1]-a[1]
        radius=r/sqrt(dx*dx+dy*dy)
        rows.append([(x+dy*radius*sin(tau*j/n),y-dx*radius*sin(tau*j/n),z+r*cos(tau*j/n)) for j in range(n)])
    _mesh(part,label,rows,color,caps=True)


def _jersey():
    # Short-sleeve court polo. The stripe follows one continuous cut around the ribs.
    def seams(i,j,t,x,y,z):
        if 4<=i<=8:
            y+=.146*x+.037*abs(sin(t))
        if i>=10 and cos(t)>0:
            y-=max(0,1-abs(sin(t))*2.2)*[.072,.087,.078,.073][i-10]
        return x,y,z

    def panel(i,j):
        if i in (0,2): return BLUE
        if i in (1,5,11): return MILK
        if i==7: return SUN
        if i==12: return BLUE
        if 5<=j<=6 or 17<=j<=18: return BLUE if i<9 else MILK
        return KIT

    _shell('uniform','Tide polo',[
        (.017,.284,.189),(.026,.301,.214),(.041,.314,.222),(.049,.315,.223),
        (.107,.311,.221),(.129,.303,.215),(.171,.291,.209),
        (.187,.288,.205),(.209,.283,.201),(.382,.28,.198),
        (.453,.289,.188),(.486,.226,.173),(.526,.166,.149),(.538,.113,.101)
    ],panel,24,.9,seams)
    _shell('uniform','Neck',[(.426,.107,.099),(.573,.112,.103),(.641,.121,.11)],SKIN,14)

    # Inset side flashes and tipped hems, with an inner short to bridge the legs.
    _shell('uniform','Waistband', [(-.089,.188,.169),(-.048,.305,.188),(.051,.285,.18)],INK)
    for s in (-1,1):
        def trim(i,j):
            if i==0: return INK
            if (j in (3,4) and s>0) or (j in (11,12) and s<0):
                return MILK if i!=2 else SUN
            return KIT if i==1 else BLUE

        _shell('uniform','Rally shorts',[
            (-.157,.141,.174,.165*s,0),(-.15,.16,.193,.165*s,0),
            (-.136,.16,.195,.165*s,0),(-.106,.158,.196,.165*s,0),
            (-.064,.165,.199,.157*s,0),(.03,.149,.174,.145*s,0)
        ],trim,16,.82,lambda i,j,t,x,y,z:(x,y+.018*s*sin(t),z))

    # Sunbeam badge, a yellow disc rising through a pair of white ripples.
    def front(x,y):
        return .21*(1-abs(x/.282)**(2/.9))**.45

    crest=[]
    for r in (.005,.05):
        crest.append([(-.128+r*sin(a),.324+r*cos(a),front(-.128+r*sin(a),.324))
                      for a in [tau*j/16 for j in range(16)]])
    _mesh('uniform','Sun disc',crest,SUN)
    for h in (.298,.321):
        _trim('uniform','Breakers',[
            (x,h+.006*sin(a),front(x,h)+.004,w)
            for x,a,w in [(-.193,0,.001),(-.159,1.3,.008),(-.123,3,.009),
                          (-.092,4.7,.008),(-.059,6.6,.001)]
        ],MILK)

    # A contemporary cut-corner number one follows the curved back panel.
    def number(x,y):
        return x,y,-.211*(1-abs(x/.277)**(2/.9))**.45

    for left,right,bottom,top in [
        (-.033,.033,.257,.447),(-.072,.063,.252,.281),(.033,.085,.396,.447)
    ]:
        _mesh('uniform','Player 1',[
            [number(right,y),number(left,y)] for y in [bottom,top]
        ],MILK,loop=False)


def _arm():
    _shell('arm','Raglan sleeve',[
        (-.122,.034,.032),(-.098,.089,.085),(-.052,.124,.116),(.004,.139,.129),
        (.096,.132,.122),(.111,.129,.12),(.121,.126,.118),(.149,.125,.116),
        (.162,.123,.114),(.168,.099,.094)
    ],[KIT,KIT,KIT,KIT,SUN,KIT,MILK,BLUE,BLUE],14)
    _shell('arm','Forearm',[
        (.135,.092,.084),(.225,.085,.077),(.271,.081,.078),
        (.313,.085,.081),(.416,.076,.073)
    ],SKIN,12)
    _shell('arm','Sweatband',[
        (.292,.083,.082),(.299,.095,.092),(.311,.099,.097),(.338,.101,.099),
        (.355,.102,.101),(.375,.1,.098),(.383,.094,.093),(.388,.078,.077)
    ],[MIST,MILK,MILK,KIT,MILK,MILK,MIST],14)


def _hands():
    for part,s in [('fistL',-1),('fistR',1)]:
        _shell(part,'Palm',[
            (-.121,.064,.057),(-.102,.098,.086),(-.055,.122,.104),
            (.031,.123,.108),(.078,.106,.102),(.107,.081,.082),(.117,.047,.05)
        ],SKIN,14,.86)
        _shell(part,'Thumb',[
            (-.023,.024,.021,-.088*s,.073),(-.006,.046,.039,-.093*s,.079),
            (.041,.058,.056,-.083*s,.084),(.083,.052,.045,-.061*s,.074),
            (.109,.042,.034,-.042*s,.072),(.118,.019,.016,-.036*s,.071)
        ],SKIN,10,.89)


def _leg():
    _shell('leg','Calf',[
        (.023,.07,.07),(.172,.084,.085),(.271,.096,.092),(.388,.089,.094)
    ],SKIN,12)
    _shell('leg','Striped crew sock',[
        (-.047,.082,.08),(.034,.091,.09),(.084,.093,.092),(.099,.094,.093),
        (.108,.096,.094),(.131,.098,.095),(.15,.098,.096),(.157,.094,.092),(.159,.088,.086)
    ],[MIST,MILK,BLUE,MILK,KIT,MILK,MILK,MIST],14)


def _shoe():
    # Raised toe spring, heel counter and broken colour across the uppers.
    def toe(i,j,t,x,y,z):
        return x,y+.025*max(0,cos(t))**4-.053*max(0,cos(t))*max(0,i-6)/5,z
    def panel(i,j):
        if i<2: return INK
        if i==2: return MIST
        if i<=4: return MILK
        if i==5: return BLUE
        if i==10: return BLUE
        if j in (0,1,18,19): return MILK
        if j in (9,10): return SUN
        return KIT
    _shell('shoe','Sunbeam trainer',[
        (.004,.102,.168,0,.032),(.007,.124,.211,0,.058),(.023,.134,.218,0,.061),
        (.031,.138,.222,0,.063),(.067,.141,.221,0,.063),(.074,.136,.219,0,.061),
        (.083,.132,.215,0,.061),(.127,.131,.205,0,.059),(.161,.122,.177,0,.037),
        (.185,.113,.151,0,.022),(.208,.109,.106,0,-.013),(.206,.084,.079,0,-.009)
    ],panel,20,.78,toe)
    for s in (-1,1):
        _trim('shoe','Heel flash',[
            (.121*s,.158,-.074,.003),(.128*s,.127,-.02,.024),
            (.132*s,.108,.042,.017),(.129*s,.138,.117,.002)
        ],MILK)
    for i in range(3):
        y=.199-i*.011
        z=.097+i*.035
        _trim('shoe','Flat laces',[
            (-.078,y-.017,z,.009),(-.04,y-.004,z,.012),(.04,y-.005,z,.012),(.078,y-.017,z,.009)
        ],MILK if i!=1 else SUN)


def _racket():
    # Faceted graphite rim with recessed bumper and interrupted speed stripes.
    section=[(-.044,-.016),(-.029,-.036),(.016,-.036),(.037,-.021),(.039,.017),
             (.021,.035),(-.026,.036),(-.044,.018)]
    hoop=[]
    n=48
    for i in range(n):
        a=tau*i/n
        hoop.append([((.279+dr)*sin(a),.699+(.341+dr)*cos(a),z) for dr,z in section])
    def paint(i,j):
        sector=min(i,n-1-i)
        if j in (0,6,7): return BLUE
        if sector in (13,15): return SUN if sector==13 else MILK
        if sector>13: return INK
        if j==3 and sector<7: return BLUE
        return KIT
    _mesh('racket','Carbon frame',hoop,paint,closed=True)
    for s in (-1,1):
        _trim('racket','Yoke',[
            (0,.204,0,.036),(.034*s,.267,0,.031),(.096*s,.352,0,.024),
            (.188*s,.462,0,.027)
        ],BLUE,8)
        _trim('racket','Yoke collar',[(.032*s,.264,0,.032),(.057*s,.297,0,.031)],SUN,8)
    for i in range(-5,6):
        x,y=.044*i,.052*i
        w=.251*sqrt(1-(y/.314)**2)
        h=.314*sqrt(1-(x/.251)**2)
        _trim('racket','Main',[(x,.699-h,-.002,.0048),(x,.699+h,-.002,.0048)],MILK,4)
        _trim('racket','Cross',[(-w,.699+y,.002,.0048),(w,.699+y,.002,.0048)],MILK,4)
    profile=[(-.186,.038,.038),(-.18,.057,.057),(-.156,.057,.057),(-.148,.051,.051)]
    colors=[INK,BLUE,SUN]
    for i in range(7):
        y=-.126+i*.044
        r=.051-i*.001
        profile.extend([(y,r,r),(y+.008,r-.002,r-.002)])
        colors.extend([MILK,MIST])
    profile.extend([(.167,.045,.045),(.184,.046,.046),(.203,.039,.039),(.233,.034,.034)])
    colors.extend([MILK,KIT,BLUE,BLUE])
    _shell('racket','Wrapped grip',profile,colors,10,.92,
           lambda i,j,t,x,y,z:(x,y+.014*sin(t) if 4<=i<=17 else y,z))


def build():
    _jersey()
    _arm()
    _hands()
    _leg()
    _shoe()
    _racket()
