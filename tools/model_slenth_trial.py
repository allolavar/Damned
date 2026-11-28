"""Build the editable Slenth trial and its skinned glTF asset with Blender 4.3."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

TAU = math.tau
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "prototype-3d" / "assets" / "slenth-trial.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)

# Coordinates use Blender Z up and -Y forward. The glTF model faces +Z.
skeleton = {
    "Root": ((0, 0, 0), (0, 0, .16), None),
    "Hips": ((0, .035, .94), (0, .02, 1.09), "Root"),
    "Spine": ((0, .02, 1.09), (0, .01, 1.30), "Hips"),
    "Chest": ((0, .01, 1.30), (0, .02, 1.50), "Spine"),
    "Neck": ((0, .02, 1.50), (0, .006, 1.63), "Chest"),
    "Head": ((0, .006, 1.63), (0, .01, 1.91), "Neck"),
}
for side, sign in (("L", 1), ("R", -1)):
    def pt(x, y, z):
        return (x * sign, y, z)

    skeleton.update({
        f"Shoulder.{side}": (pt(.045, .012, 1.485), pt(.215, .018, 1.455), "Chest"),
        f"UpperArm.{side}": (pt(.215, .018, 1.455), pt(.288, .013, 1.166), f"Shoulder.{side}"),
        f"Forearm.{side}": (pt(.288, .013, 1.166), pt(.315, -.028, .933), f"UpperArm.{side}"),
        f"Hand.{side}": (pt(.315, -.028, .933), pt(.320, -.048, .830), f"Forearm.{side}"),
        f"Thigh.{side}": (pt(.113, .040, .990), pt(.123, -.002, .543), "Hips"),
        f"Shin.{side}": (pt(.123, -.002, .543), pt(.139, .044, .135), f"Thigh.{side}"),
        f"Foot.{side}": (pt(.139, .044, .135), pt(.146, -.122, .067), f"Shin.{side}"),
    })

data = bpy.data.armatures.new("Slenth joints")
rig = bpy.data.objects.new("Slenth rig", data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, (head, tail, parent) in skeleton.items():
    bone = data.edit_bones.new(name)
    bone.head, bone.tail = head, tail
    if parent:
        bone.parent = data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

def palette(name, hex_rgb, rough=.78, metal=0):
    rgb = [int(hex_rgb[i:i+2], 16)/255 for i in (0, 2, 4)]
    linear = tuple(((x+.055)/1.055)**2.4 if x > .04045 else x/12.92 for x in rgb)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*linear, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return mat

skin = palette("Skin / warm porcelain", "e4ae8e")
skin_dark = palette("Skin / shadow", "b87761")
shirt = palette("Shirt / pale gray", "b8b6be")
seams = palette("Shirt / shaded seams", "85808e")
collar = palette("Shirt / collar", "d0cdd2")
pants = palette("Trousers / charcoal", "3c3b44")
pant_seams = palette("Trousers / seams", "55505a")
belt = palette("Leather / umber", "45332d")
leather = palette("Leather / brown", "5b4031")
edge = palette("Leather / saddle stitching", "927158")
iron = palette("Iron / buckle", "b2a6a0", .48, .28)
sole = palette("Boots / soles", "2b2224")
hair_root = palette("Hair / sand shadow", "8e795d")
hair = [palette("Hair / ivory " + str(i), color) for i, color in enumerate(
    ["e8d9ad", "f6e8bf", "d6c49b", "f4e0b2", "eadab4", "c6ae83"])]
ink = palette("Lashes / charcoal", "31292b")
white = palette("Eyes / warm white", "fff1e6", .35)
gray_eye = palette("Iris / slate", "5a616d", .38)
amber_eye = palette("Iris / amber", "d78b2a", .38)
pupil = palette("Pupil", "221e25", .34)
mark = palette("Mark / ochre", "ad652d", .48)
mark_light = palette("Mark / light gold", "f6c668", .48)
lip = palette("Lips / warm line", "8f554b")

def mesh(name, verts, faces, material, weights, sub=0):
    shape = bpy.data.meshes.new(name)
    shape.from_pydata(verts, [], faces)
    shape.update()
    obj = bpy.data.objects.new(name, shape)
    bpy.context.collection.objects.link(obj)
    shape.materials.append(material)
    groups = {}
    for index, vertex in enumerate(verts):
        influence = {weights: 1} if isinstance(weights, str) else weights(vertex)
        for bone, weight in influence.items():
            if weight <= .001:
                continue
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name=bone)
            groups[bone].add([index], weight, 'REPLACE')
    if sub:
        modifier = obj.modifiers.new("Curved surfaces", "SUBSURF")
        modifier.levels = sub
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    for poly in shape.polygons:
        poly.use_smooth = True
    # All surfaces use outward winding, including after the subdivision modifier.
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = rig
    modifier = obj.modifiers.new("Skin", "ARMATURE")
    modifier.object = rig
    return obj

def loft(name, rings, material, weights, segments=16, sub=1, sculpt=None):
    """Closed surface through shaped elliptical cross-sections."""
    verts = []
    for j, (z, x, y, width, depth) in enumerate(rings):
        for i in range(segments):
            a = TAU * i / segments
            point = (x + width*math.sin(a), y - depth*math.cos(a), z)
            verts.append(sculpt(point, a, j) if sculpt else point)
    faces = [tuple(reversed(range(segments)))]
    for j in range(len(rings)-1):
        for i in range(segments):
            ni = (i + 1) % segments
            k, nk = j * segments, (j + 1) * segments
            faces.append((k+i, k+ni, nk+ni, nk+i))
    faces.append(tuple(range(len(verts)-segments, len(verts))))
    return mesh(name, verts, faces, material, weights, sub)

def sweep(name, path, material, weights, segments=8, sub=1):
    """Tapered shaped strip along a curved centreline."""
    verts = []
    for j, (xyz, width, depth) in enumerate(path):
        here = Vector(xyz)
        diff = Vector(path[min(j+1, len(path)-1)][0]) - Vector(path[max(0,j-1)][0])
        tangent = diff.normalized()
        guide = Vector((0, 1, 0)) if abs(tangent.y) < .94 else Vector((0, 0, 1))
        across = tangent.cross(guide).normalized()
        normal = across.cross(tangent).normalized()
        for i in range(segments):
            a = TAU*i/segments
            verts.append(tuple(here+across*(math.cos(a)*width)+normal*(math.sin(a)*depth)))
    faces = [tuple(reversed(range(segments)))]
    for j in range(len(path)-1):
        for i in range(segments):
            n = (i+1) % segments
            a, b = segments*j, segments*(j+1)
            faces.append((a+i, a+n, b+n, b+i))
    faces.append(tuple(range(len(verts)-segments, len(verts))))
    return mesh(name, verts, faces, material, weights, sub)

def trim(name, coords, radii, mat, group):
    return sweep(name, [(p,r,r*.75) for p,r in zip(coords,radii)], mat, group, 6, 1)

def weights_for(z, knots):
    if z <= knots[0][0]:
        return {knots[0][1]:1}
    for (lo, bone), (hi, other) in zip(knots, knots[1:]):
        if z <= hi:
            weight = (z-lo)/(hi-lo)
            return {bone:1-weight, other:weight}
    return {knots[-1][1]:1}

body_weight = lambda v: weights_for(v[2], ((1.00,"Hips"),(1.15,"Spine"),(1.34,"Chest")))
loft("Shirt shaped torso", [
    (.948,0,.030,.135,.084),(.980,0,.024,.153,.099),
    (1.058,0,.024,.146,.099),(1.128,0,.022,.148,.099),
    (1.22,0,.018,.163,.104),(1.33,0,.006,.203,.109),
    (1.396,0,.012,.220,.100),(1.449,0,.017,.211,.082),
    (1.488,0,.020,.151,.062),(1.511,0,.022,.070,.054),
], shirt, body_weight, 24, 2, lambda v,a,j: (
    v[0],v[1] + .006*math.cos(a*5+j*.6)*abs(math.cos(a)),v[2]))

loft("Neck", [
    (1.439,0,-.041,.049,.050),(1.501,0,.004,.060,.056),
    (1.556,0,.009,.060,.056),(1.613,0,.017,.054,.058),
    (1.660,0,.016,.066,.060),
], skin, lambda v: weights_for(v[2], ((1.48,"Chest"),(1.56,"Neck"),(1.64,"Head"))), 20, 1)
# The open V, folded collar and placket follow the torso.
mesh("Open collar / skin", [
    (-.056,-.065,1.501),(.056,-.065,1.501),(.034,-.094,1.438),
    (.019,-.102,1.399),(0,-.110,1.350),(-.021,-.103,1.399),(-.041,-.093,1.443),
], [(0,1,2,3,4,5,6)], skin, "Chest")
for x in (-1,1):
    mesh("Collar folded panel", [
        (.014*x,-.109,1.362),(.060*x,-.105,1.431),(.091*x,-.076,1.455),
        (.087*x,-.045,1.536),(.064*x,-.025,1.552),(.055*x,-.067,1.501),
        (.034*x,-.094,1.438),
    ], [(0,1,2,3,4,5,6)], collar, "Chest")
    trim("Fold at chest", [(x*.052,-.105,1.299),(x*.103,-.102,1.286),(x*.166,-.066,1.309)], [.001,.0038,.001], seams, "Chest")
    trim("Fold at waist", [(x*.052,-.082,1.056),(x*.098,-.080,1.072),(x*.149,-.054,1.130)], [.001,.0033,.001], seams, "Spine")
trim("Shirt placket", [(0,-.111,1.358),(0,-.112,1.300),(0,-.089,1.169),(0,-.084,1.035)], [.002,.004,.004,.002], seams, body_weight)
loft("Belt", [(z,0,.025,.155,.108) for z in (.944,.949,.981,.986)], belt, "Hips", 24, 1)
trim("Buckle rim", [
    (-.033,-.087,.950),(-.035,-.088,.978),(.031,-.090,.978),(.032,-.090,.952),(-.033,-.087,.950)
], [.004]*5, iron, "Hips")
trim("Leather shoulder strap", [
    ((-.171,-.021,1.503)),((-.181,-.067,1.438)),((-.137,-.105,1.345)),
    ((-.108,-.101,1.251)),((-.090,-.088,1.134)),((-.092,-.084,1.015)),
], [.016,.021,.021,.022,.021,.016], belt, body_weight)
trim("Shoulder strap over back", [(-.169,-.021,1.504),(-.179,.068,1.486),(-.168,.103,1.382),(-.158,.105,1.234),(-.143,.098,1.033)], [.016,.020,.019,.019,.016], belt, body_weight)
loft("Travel satchel", [
    (.775,-.156,.087,.034,.033),(.792,-.159,.090,.057,.047),
    (.856,-.162,.096,.061,.052),(.930,-.163,.089,.056,.046),
    (.946,-.152,.078,.039,.033)
], leather, "Hips", 16, 2)
trim("Satchel flap", [(-.199,.128,.923),(-.162,.149,.899),(-.117,.121,.913)], [.003,.007,.003], edge, "Hips")

for side, sign in (("L",1),("R",-1)):
    def rings(rows):
        return [(z,x*sign,y,w,d) for z,x,y,w,d in rows]
    arm = lambda v: weights_for(v[2], ((.99,f"Forearm.{side}"),(1.125,f"Forearm.{side}"),(1.22,f"UpperArm.{side}"),(1.44,f"UpperArm.{side}"),(1.51,f"Shoulder.{side}")))
    loft("Sleeve " + side, rings([
        (.923,.315,-.025,.039,.037),(.949,.315,-.021,.044,.043),
        (.978,.311,-.014,.045,.045),(1.048,.304,.003,.053,.051),
        (1.113,.294,.012,.057,.054),(1.151,.290,.017,.055,.054),
        (1.194,.281,.017,.060,.059),(1.258,.264,.017,.065,.065),
        (1.351,.240,.016,.072,.075),(1.430,.216,.018,.083,.078),
        (1.472,.205,.016,.074,.069),(1.492,.194,.018,.050,.050),
    ]), shirt, arm, 16, 2)
    loft("Cuff " + side, rings([
        (.925,.315,-.029,.041,.039),(.931,.312,-.026,.045,.044),
        (.958,.312,-.025,.046,.044),(.968,.310,-.023,.044,.042),
    ]), collar, f"Forearm.{side}", 16, 1)
    loft("Hand " + side, rings([
        (.826,.319,-.050,.019,.025),(.846,.324,-.052,.029,.031),
        (.883,.324,-.041,.036,.032),(.909,.316,-.033,.028,.025),
        (.945,.314,-.026,.027,.022),
    ]), skin, f"Hand.{side}", 16, 2)
    trim("Thumb " + side, [(sign*.294,-.032,.896),(sign*.289,-.052,.870),(sign*.313,-.063,.857)], [.011,.014,.007], skin, f"Hand.{side}")
    for i in range(3):
        x = sign*(.305+.012*i)
        trim("Curled finger crease", [(x,-.079,.847),(x,-.081,.849),(x,-.079,.859)], [.0005,.0016,.0005], skin_dark, f"Hand.{side}")
    leg = lambda v: weights_for(v[2], ((.43,f"Shin.{side}"),(.62,f"Thigh.{side}"),(.923,f"Thigh.{side}"),(.99,"Hips")))
    loft("Trousers leg " + side,rings([
        (.248,.139,.037,.045,.047),(.330,.136,.031,.058,.058),
        (.443,.130,.016,.064,.063),(.511,.123,-.002,.066,.073),
        (.564,.121,-.006,.067,.073),(.623,.119,.007,.077,.079),
        (.746,.114,.020,.086,.093),(.839,.107,.033,.096,.105),
        (.920,.100,.033,.102,.105),(.973,.085,.026,.102,.095),
    ]), pants, leg, 20, 2)
    trim("Trouser side seam", [(sign*.192,-.027,.882),(sign*.193,-.035,.709),(sign*.180,-.032,.579),(sign*.177,-.017,.458)], [.001,.002,.002,.001], pant_seams, leg)
    boot = lambda v: weights_for(v[2], ((.10,f"Foot.{side}"),(.205,f"Shin.{side}")))
    boot_profile = [
        (.018,.141,-.037,.059,.118),(.028,.141,-.038,.064,.123),
        (.056,.140,-.043,.062,.119),(.078,.140,-.042,.058,.111),
        (.099,.140,-.029,.055,.094),(.124,.140,.009,.055,.071),
        (.167,.138,.033,.053,.057),(.21,.137,.039,.056,.058),
        (.272,.137,.037,.057,.057),(.321,.135,.030,.060,.060),
        (.335,.134,.029,.057,.057),
    ]
    loft("Boot leather " + side, rings(boot_profile), leather, boot, 20, 2)
    loft("Boot sole " + side, rings([
        (.011,.141,-.038,.060,.120),(.016,.141,-.038,.064,.126),
        (.035,.141,-.038,.064,.125),(.041,.141,-.034,.060,.117),
    ]), sole, f"Foot.{side}", 20, 1)
    loft("Boot cuff " + side, rings([(z,.135,.030,w,w) for z,w in [
        (.301,.057),(.304,.065),(.321,.065),(.328,.059)
    ]]), belt, f"Shin.{side}", 16, 1)
    for i in range(3):
        z=.178 + i*.028
        trim("Boot lacing", [(sign*.112,-.021,z),(sign*.137,-.025,z+.008),(sign*.160,-.021,z+.013)], [.001,.0022,.001], edge, f"Shin.{side}")

# Skin cross-sections and facial marks share the same fitted front surface.
head_profile = [
    (1.605,.023,.024,.015),(1.626,.046,.066,.014),(1.655,.068,.080,.015),
    (1.697,.084,.089,.018),(1.738,.091,.083,.020),(1.765,.092,.082,.021),
    (1.799,.093,.088,.026),(1.829,.087,.083,.034),(1.872,.064,.064,.038),
    (1.900,.027,.036,.040),(1.907,.005,.010,.040),
]
def facial_y(x,z):
    for (lo,w1,d1,y1),(hi,w2,d2,y2) in zip(head_profile,head_profile[1:]):
        if z <= hi:
            t=max(0,(z-lo)/(hi-lo))
            width=w1+(w2-w1)*t
            depth=d1+(d2-d1)*t
            y=y1+(y2-y1)*t
            circle=math.sqrt(max(0,1-(x/width)**2))
            nose=(.028*math.exp(-((z-1.709)/.016)**2)+.009*math.exp(-((z-1.747)/.029)**2))*math.exp(-(x/.020)**2)
            return y-depth*circle**.63-nose
    return .008

def face_shape(point,a,j):
    x,y,z=point
    return (x,facial_y(x,z) if math.cos(a)>=0 else y,z)
# Dense profiles around the nose and lids keep the front sculpt continuous.
rings=[]
for z1,z2 in zip(head_profile, head_profile[1:]):
    for i in range(4):
        z,w,d,y=(a+(b-a)*i/4 for a,b in zip(z1,z2))
        rings.append((z,0,y,w,d))
z,w,d,y=head_profile[-1]
rings.append((z,0,y,w,d))
loft("Head / fitted face and cranium",rings,skin,"Head",52,1,face_shape)

def facial_patch(name, coords, mat, depth=.004):
    cx=sum(x for x,z in coords)/len(coords)
    cz=sum(z for x,z in coords)/len(coords)
    verts=[(cx,facial_y(cx,cz)-depth,cz)]
    verts.extend((x,facial_y(x,z)-depth*.73,z) for x,z in coords)
    return mesh(name,verts,[(0,i+1,(i+1)%len(coords)+1) for i in range(len(coords))],mat,"Head")

def facial_line(name, coords, mat, widths, depth=.005):
    trim(name,[(x,facial_y(x,z)-depth,z) for x,z in coords],widths,mat,"Head")

for s in (-1,1):
    loft("Ear", [(z,s*x,y,w,d) for z,x,y,w,d in [
        (1.683,.088,.011,.006,.011),(1.703,.097,.008,.014,.016),
        (1.728,.099,.010,.015,.016),(1.748,.093,.013,.012,.013),
    ]], skin,"Head",14,2)
    trim("Inner ear",[(s*.094,-.004,1.701),(s*.106,-.007,1.725),(s*.099,-.004,1.738)],[.001,.003,.001],skin_dark,"Head")
    eye=[(.016,1.744),(.029,1.752),(.044,1.755),(.061,1.753),(.073,1.748),(.061,1.739),(.044,1.736),(.029,1.737)]
    facial_patch("Eye white",[(s*x,z) for x,z in eye],white,.005)
    for name,material,rx,rz,layer in (
        ("Iris",amber_eye if s>0 else gray_eye,.012,.010,.007),
        ("Pupil",pupil,.005,.008,.009),
        ("Catchlight",white,.0025,.003,.011)
    ):
        x0,z0=(s*.046,1.746) if name!="Catchlight" else (s*.042,1.749)
        facial_patch(name,[(x0+rx*math.cos(i*TAU/20),z0+rz*math.sin(i*TAU/20)) for i in range(20)],material,layer)
    facial_line("Upper lash",[(s*x,z) for x,z in eye[:5]],ink,[.001,.002,.003,.0025,.001],.008)
    facial_line("Brow",[(s*.021,1.770),(s*.037,1.778),(s*.055,1.780),(s*.075,1.773)],hair_root,[.001,.004,.004,.001],.004)
    facial_line("Nostril",[(s*.008,1.702),(s*.014,1.702),(s*.018,1.706)],skin_dark,[.001,.0015,.001],.0025)

facial_line("Mouth", [(-.023,1.665),(-.008,1.668),(0,1.667),(.008,1.668),(.020,1.667)],lip,[.0005,.0017,.0014,.0015,.0005],.0025)
facial_line("Lower lip", [(-.012,1.660),(0,1.660),(.011,1.662)],skin_dark,[.0003,.001,.0003],.0025)
facial_line("Amber eye mark", [(.069,1.745),(.062,1.738),(.068,1.727),(.076,1.718),(.079,1.705)],mark,[.001,.0028,.0024,.0017,.0007],.004)
facial_line("Gold mark line", [(.068,1.741),(.065,1.734),(.075,1.722),(.087,1.717)],mark_light,[.0005,.0013,.001,.0004],.006)

# Scalp and individually swept hair forms. The rear strands taper toward
# the neck and the parted locks fall across the temples and forehead.
loft("Scalp",[
    (1.750,0,.065,.074,.034),(1.793,0,.050,.092,.058),
    (1.843,0,.039,.100,.069),(1.878,0,.040,.087,.071),
    (1.910,0,.042,.062,.062),(1.927,0,.043,.025,.033),
],hair_root,"Head",24,2)
locks = [
    ([(.036,.040,1.914),(.012,-.003,1.921),(-.047,-.048,1.891),(-.086,-.067,1.829),(-.104,-.056,1.770)], [.017,.035,.033,.024,.002]),
    ([(.036,.015,1.911),(.011,-.036,1.906),(-.027,-.070,1.872),(-.054,-.079,1.799),(-.064,-.072,1.757)], [.011,.035,.030,.018,.001]),
    ([(.038,.003,1.907),(.025,-.045,1.891),(.008,-.079,1.851),(-.016,-.080,1.800),(-.027,-.078,1.777)], [.016,.028,.024,.012,.001]),
    ([(.046,.027,1.911),(.058,-.015,1.895),(.069,-.052,1.865),(.082,-.059,1.831),(.091,-.052,1.819)], [.012,.029,.021,.011,.001]),
    ([(.048,.046,1.920),(.080,.034,1.893),(.099,.004,1.855),(.112,-.015,1.829),(.124,-.021,1.827)], [.012,.026,.025,.013,.001]),
    ([(.022,.072,1.921),(.067,.071,1.915),(.101,.039,1.890),(.123,.020,1.876),(.129,.013,1.884)], [.014,.034,.022,.012,.001]),
    ([(.015,.069,1.918),(.020,.047,1.950),(.006,.023,1.980),(-.023,.009,1.987)], [.015,.023,.012,.001]),
    ([(.010,.076,1.930),(-.034,.064,1.943),(-.072,.039,1.937),(-.096,.018,1.922)], [.015,.026,.018,.001]),
    ([(-.020,.060,1.919),(-.058,.037,1.927),(-.090,.011,1.902),(-.119,-.014,1.877),(-.133,-.027,1.884)], [.018,.027,.023,.014,.001]),
    ([(-.048,.040,1.911),(-.080,.018,1.891),(-.111,-.012,1.862),(-.134,-.032,1.836)], [.017,.031,.025,.001]),
    ([(-.065,.058,1.880),(-.099,.020,1.852),(-.100,-.011,1.796),(-.093,-.004,1.747)], [.025,.025,.017,.001]),
    ([(.074,.050,1.884),(.098,.015,1.854),(.093,-.004,1.810),(.086,-.013,1.772)], [.025,.027,.019,.001]),
    ([(-.070,.069,1.874),(-.096,.073,1.831),(-.093,.050,1.767),(-.090,.012,1.682)], [.025,.024,.016,.001]),
    ([(.070,.078,1.863),(.096,.077,1.816),(.094,.051,1.760),(.080,.027,1.693)], [.024,.022,.016,.001]),
    ([(-.034,.071,1.891),(-.062,.108,1.856),(-.064,.114,1.806),(-.074,.097,1.752),(-.063,.080,1.712)], [.032,.034,.029,.017,.001]),
    ([(.026,.070,1.892),(.066,.101,1.856),(.067,.112,1.801),(.062,.101,1.744),(.056,.075,1.717)], [.029,.030,.028,.019,.001]),
    ([(-.023,.080,1.898),(.011,.118,1.860),(.019,.129,1.805),(.019,.110,1.748),(.022,.075,1.716)], [.035,.038,.035,.026,.001]),
]
for i,(points,widths) in enumerate(locks):
    sweep("Sculpted hair lock %02d" % (i+1),[(p,w,w*.62) for p,w in zip(points,widths)],hair[i%len(hair)],"Head",10,2)

# Join geometry by material into one skinned mesh. The bones remain editable
# and the exporter writes a primitive per surface material.
objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = "Slenth skinned costume"

rig.animation_data_create()
for bone in rig.pose.bones:
    bone.rotation_mode = "QUATERNION"

def rotate_world(bone_name, degrees):
    bone=rig.pose.bones[bone_name]
    rest=bone.bone.matrix_local.to_quaternion()
    quat=Quaternion()
    for axis,amount in zip(((1,0,0),(0,1,0),(0,0,1)),degrees):
        quat=quat @ Quaternion(axis,math.radians(amount))
    bone.rotation_quaternion=rest.inverted() @ quat @ rest

neutral={"UpperArm.L":(0,-4,-5),"UpperArm.R":(0,4,5),"Forearm.L":(-11,0,0),"Forearm.R":(-10,0,0)}
def pose(t, changes, root):
    for bone in rig.pose.bones:
        base=neutral.get(bone.name,(0,0,0))
        delta=changes.get(bone.name,(0,0,0))
        rotate_world(bone.name,tuple(a+b for a,b in zip(base,delta)))
        bone.keyframe_insert("rotation_quaternion",frame=t,group=bone.name)
    hips=rig.pose.bones["Root"]
    hips.location=hips.bone.matrix_local.to_3x3().inverted() @ Vector(root)
    hips.keyframe_insert("location",frame=t,group="Root")

def animate(name, keys):
    action=bpy.data.actions.new(name)
    rig.animation_data.action=action
    for frame, bones, root in keys:
        pose(frame,bones,root)
    rig.animation_data.action=None
    track=rig.animation_data.nla_tracks.new()
    track.name=name
    strip=track.strips.new(name,0,action)
    strip.blend_type="REPLACE"
    track.mute=True

zero=(0,0,0)
def walk(stride):
    return {"Thigh.L":(stride*27,0,0),"Thigh.R":(-stride*27,0,0),
            "Shin.L":(-max(0,-stride)*35-5,0,0),"Shin.R":(-max(0,stride)*35-5,0,0),
            "UpperArm.L":(-stride*20,0,0),"UpperArm.R":(stride*20,0,0),
            "Spine":(3,0,stride*6),"Chest":(2,0,-stride*7)}
animate("idle",[(0,{},zero),(30,{"Chest":(-2,2,0),"Head":(1,-2,-3)},(0,0,.008)),(60,{},zero)])
animate("move",[(0,walk(.1),zero),(5,walk(1),(0,0,.014)),(10,walk(.05),zero),
                (15,walk(-1),(0,0,.016)),(20,walk(.1),zero)])
animate("attack",[(0,{},zero),(4,{"Chest":(-5,0,-26),"UpperArm.R":(34,5,4),"Forearm.R":(-40,0,-19)},(.012,.024,0)),
                  (8,{"Chest":(13,0,26),"UpperArm.R":(90,-11,6),"Forearm.R":(3,0,0),"UpperArm.L":(35,11,-12),"Forearm.L":(-32,0,0),"Thigh.L":(19,0,0)},(-.018,-.069,-.018)),
                  (12,{"Chest":(8,0,15),"UpperArm.R":(74,-11,4),"Forearm.R":(-8,0,0)},(0,-.038,-.009)),(20,{},zero)])
animate("hit",[(0,{},zero),(5,{"Root":(-11,-9,0),"Chest":(-15,-10,0),"Head":(-14,9,-10),"UpperArm.L":(20,-12,0),"UpperArm.R":(-6,20,0)},(.01,.08,-.025)),(16,{},zero)])
animate("death",[(0,{},zero),(7,{"Root":(-20,10,-10),"Chest":(-13,0,15),"Thigh.L":(26,0,0),"Forearm.L":(-27,0,0)},(.02,.06,-.09)),
                 (17,{"Root":(-76,12,-12),"Head":(12,0,8),"Thigh.L":(23,0,6),"Shin.L":(-36,0,0),"UpperArm.L":(20,14,0)},(.18,.36,.05)),
                 (25,{"Root":(-88,10,-8),"Head":(4,3,0),"Thigh.L":(12,0,6),"Shin.L":(-12,0,0)},(.24,.38,.03))])
animate("skill",[(0,{},zero),(8,{"UpperArm.R":(47,-20,-12),"Forearm.R":(-55,0,-31),"UpperArm.L":(46,21,12),"Forearm.L":(-57,0,30),"Spine":(5,0,0)},(0,0,-.025)),
                 (20,{"UpperArm.R":(44,-22,-11),"Forearm.R":(-49,0,-29),"UpperArm.L":(43,19,11),"Forearm.L":(-48,0,30)},(0,0,-.02)),(29,{},zero)])
animate("promotion",[(0,{},zero),(18,{"UpperArm.L":(16,-28,0),"UpperArm.R":(16,28,0),"Head":(-12,0,0)},(0,0,.09)),(33,{},zero)])
animate("victory",[(0,{},zero),(15,{"UpperArm.R":(36,19,-6),"Forearm.R":(-99,0,2),"Head":(-9,-2,8)},(0,0,.04)),
                   (25,{"UpperArm.R":(40,19,-6),"Forearm.R":(-101,0,2),"Head":(-9,-2,8)},(0,0,.04)),(40,{},zero)])

bpy.context.scene.render.fps=30
bpy.context.scene.frame_set(0)
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
OUT.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format="GLB",use_selection=True,export_animations=True,
                         export_animation_mode="NLA_TRACKS",export_frame_range=False,export_optimize_animation_size=True)
if "--blend" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT.with_suffix(".blend")))
