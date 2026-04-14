extends Node3D

var _js_callback # Keep this reference alive!

func _ready():
	if OS.has_feature("web"):
		# 1. Create the callback linking to a GDScript function
		_js_callback = JavaScriptBridge.create_callback(self._on_web_data_received)

		# 2. Attach it to the browser's window object
		var window = JavaScriptBridge.get_interface("window")
		window.sendToGodot = _js_callback

# The callback function always receives an array of arguments from JS
func _on_web_data_received(args):
	var command = args[0]
	var value = args[1]

	if command == "read_file":
		var manager = GDIFCManager.new()
		
		add_child(manager)
		
		manager.read_ifc(value)

# Called every frame. 'delta' is the elapsed time since the previous frame.
func _process(delta: float) -> void:
	pass
	
func _on_model_loaded() -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("console.log('The model was loaded')")