"""Start the installed add-on for this Blender process only."""
import bpy, addon_utils
if not addon_utils.check("blender_mcp")[1]:
    addon_utils.enable("blender_mcp", default_set=False)
bpy.ops.blendermcp.start_server()
