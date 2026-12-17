"""Write local joint geometry with palette slots, preserving split normals."""
import bpy, json, os, struct
from mathutils import Vector
from collections import defaultdict
scene=bpy.context.scene
objects=[o for o in scene.objects if 'part' in o]
for o in objects:o.hide_set(False)
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
data=bytearray()
table={}
for part in sorted(set(o['part'] for o in objects)):
    slots=[]
    vertices={}
    indices=[]
    for o in objects:
        if o['part']!=part:continue
        model=o.evaluated_get(deps)
        mesh=model.to_mesh()
        mesh.calc_loop_triangles()
        matrix=o.matrix_world.copy()
        rotation=matrix.to_3x3().inverted_safe().transposed()
        for tri in mesh.loop_triangles:
            mat=mesh.materials[tri.material_index].name
            if mat not in slots:slots.append(mat)
            for loop in tri.loops:
                v=matrix @ mesh.vertices[mesh.loops[loop].vertex_index].co
                n=(rotation @ mesh.corner_normals[loop].vector).normalized()
                record=struct.pack('<3h3bB',*[round(16000*a) for a in [v.x,v.z,-v.y]],*[round(127*a) for a in [n.x,n.z,-n.y]],slots.index(mat))
                indices.append(vertices.setdefault(record,len(vertices)))
        model.to_mesh_clear()
    table[part]=[len(data),len(vertices),len(indices),slots]
    data.extend(b''.join(vertices))
    data.extend(struct.pack('<%dH'%len(indices),*indices))
    print(part,len(indices)//3,'triangles',slots)
header=json.dumps(table).encode()
with open('public/players.bin','wb') as f:
    f.write(struct.pack('<I',len(header)))
    f.write(header)
    f.write(data)
print('Mesh library',len(data),'bytes')
# Keep an editable, organized library of the joint-local meshes.
for part in table:
    group=bpy.data.collections.get(part) or bpy.data.collections.new(part)
    if group.name not in scene.collection.children:scene.collection.children.link(group)
    for o in objects:
        if o['part']!=part:continue
        if group not in o.users_collection:group.objects.link(o)
        for col in list(o.users_collection):
            if col!=group:col.objects.unlink(o)
        o.hide_set(part not in ['head','style0','ears'])
        o.select_set(False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/Players.blend'),compress=True)
