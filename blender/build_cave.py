"""
Blender (bpy) step for the cave art test.
Loads the marching-cubes mesh, cleans and decimates it, keeps the
baked vertex colours, and exports public/models/cave_skylight.glb.
Run: python3 blender/build_cave.py
"""
import os
import bpy
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
data = np.load(os.path.join(ROOT, "blender", "cave_raw.npz"))
verts, faces, colors = data["verts"], data["faces"], data["colors"]

bpy.ops.wm.read_factory_settings(use_empty=True)

mesh = bpy.data.meshes.new("cave")
mesh.from_pydata(verts.tolist(), [], faces.tolist())
mesh.update()

attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
flat = np.concatenate([colors, np.ones((len(colors), 1), np.float32)], axis=1).ravel()
attr.data.foreach_set("color", flat)
mesh.color_attributes.active_color = attr

obj = bpy.data.objects.new("CaveSkylight", mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)

# merge marching-cubes duplicates, then decimate to a web budget
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.01)
bpy.ops.object.mode_set(mode="OBJECT")

dec = obj.modifiers.new("dec", "DECIMATE")
dec.ratio = 0.45
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier="dec")

for p in mesh.polygons:
    p.use_smooth = True

# material that uses the colour attribute so the exporter keeps it
mat = bpy.data.materials.new("Basalt")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
vc = nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"
nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.88
mesh.materials.append(mat)

mesh.validate(clean_customdata=False)
mesh.update()
print("tris after decimate:", sum(len(p.vertices) - 2 for p in mesh.polygons))

out = os.path.join(ROOT, "public", "models", "cave_skylight.glb")
kw = dict(filepath=out, export_format="GLB", use_selection=True, export_apply=True)
for extra in ({"export_vertex_color": "ACTIVE"}, {"export_colors": True}, {}):
    try:
        bpy.ops.export_scene.gltf(**kw, **extra)
        print("exported with", extra)
        break
    except TypeError as e:
        print("retry export:", e)
print("size MB", os.path.getsize(out) / 1e6)
