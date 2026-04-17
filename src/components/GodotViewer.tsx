import { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle } from "react";

// Track whether we've already patched WebAssembly.instantiate (module-level)
let _wasmPatched = false;

export interface GodotViewerHandle {
  /** Write a file into the Emscripten virtual filesystem so Godot can read it */
  copyToFS: (path: string, buffer: ArrayBuffer) => void;
}

interface GodotViewerProps {
  /** Fires when the Godot engine has fully started */
  onReady?: () => void;
  /** Fires when Godot sends a message to React via window.godotToReact */
  onMessage?: (message: string) => void;
  /** CSS class applied to the outer container */
  className?: string;
}

const GODOT_CONFIG: GodotEngineConfig = {
  args: [],
  canvasResizePolicy: 2,
  emscriptenPoolSize: 8,
  ensureCrossOriginIsolationHeaders: true,
  executable: "/godot/viewer",
  experimentalVK: false,
  fileSizes: { "/godot/viewer.pck": 26056, "/godot/viewer.wasm": 1601076 },
  focusCanvas: true,
  gdextensionLibs: ["libgdifc.web.template_debug.wasm32.wasm"],
  godotPoolSize: 4,
};

const GodotViewer = forwardRef<GodotViewerHandle, GodotViewerProps>(function GodotViewer({
  onReady,
  onMessage,
  className = "",
}, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);

  const [status, setStatus] = useState<"loading" | "progress" | "ready" | "error">("loading");
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState("");

  // Stable ref for onMessage to avoid re-registering the window callback
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useImperativeHandle(ref, () => ({
    copyToFS(path: string, buffer: ArrayBuffer) {
      if (!engineRef.current) {
        throw new Error("Engine not initialized yet");
      }
      engineRef.current.copyToFS(path, buffer);
    },
  }), []);

  const startEngine = useCallback(() => {
    if (engineRef.current || !canvasRef.current) return;

    const config = { ...GODOT_CONFIG, canvas: canvasRef.current };
    const engine = new Engine(config);
    engineRef.current = engine;

    // Check for missing features (threads must be true to validate SharedArrayBuffer/COOP/COEP)
    const missing = Engine.getMissingFeatures({ threads: true });
    if (missing.length > 0) {
      setErrorMessage(
        `Missing browser features:\n${missing.join("\n")}`
      );
      setStatus("error");
      return;
    }

    setStatus("progress");

    engine
      .startGame({
        onProgress: (current: number, total: number) => {
          setProgress({ current, total });
        },
      })
      .then(() => {
        setStatus("ready");
        onReadyRef.current?.();
      })
      .catch((err: unknown) => {
        console.error("Godot engine error:", err);
        setErrorMessage(
          err instanceof Error ? err.message : String(err)
        );
        setStatus("error");
      });
  }, []);

  // Load the Godot engine script and start the game
  useEffect(() => {
    // Register React's callback so Godot can call back
    window.godotToReact = (message: string) => {
      onMessageRef.current?.(message);
    };

    // Patch WebAssembly.instantiate to use streaming compilation.
    // Chrome/V8 has a lower function-size limit for non-streaming
    // instantiation. Godot's loadWebAssemblyModule uses the non-streaming
    // path for dynamic libraries (gdextension), which can exceed that limit.
    // Wrapping the ArrayBuffer in a Response lets us use instantiateStreaming
    // instead, which has no such limit.
    if (!_wasmPatched) {
      const _origInstantiate = WebAssembly.instantiate;
      WebAssembly.instantiate = function (
        source: BufferSource | WebAssembly.Module,
        importObject?: WebAssembly.Imports
      ) {
        if (
          source instanceof ArrayBuffer ||
          ArrayBuffer.isView(source)
        ) {
          const resp = new Response(source as ArrayBuffer, {
            headers: { "Content-Type": "application/wasm" },
          });
          return WebAssembly.instantiateStreaming(resp, importObject);
        }
        return _origInstantiate.call(WebAssembly, source, importObject);
      } as typeof WebAssembly.instantiate;
      _wasmPatched = true;
    }

    // Guard: only load viewer.js once (prevents duplicate declaration errors)
    const existingScript = document.querySelector(
      'script[src="/godot/viewer.js"]'
    );

    if (existingScript) {
      // Script already loaded — just start the engine
      if (typeof Engine !== "undefined") {
        startEngine();
      } else {
        existingScript.addEventListener("load", () => startEngine());
      }
      return () => {
        delete window.godotToReact;
      };
    }

    // Load viewer.js dynamically
    const script = document.createElement("script");
    script.src = "/godot/viewer.js";
    script.async = true;
    script.onload = () => {
      startEngine();
    };
    script.onerror = () => {
      setErrorMessage("Failed to load Godot engine script.");
      setStatus("error");
    };
    document.body.appendChild(script);

    return () => {
      // Cleanup
      delete window.godotToReact;
    };
  }, [startEngine]);

  const progressPercent =
    progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <div ref={containerRef} className={`relative w-full h-full ${className}`}>
      {/* Godot canvas */}
      <canvas
        ref={canvasRef}
        id="canvas"
        className="block w-full h-full outline-none"
        tabIndex={-1}
      >
        Your browser does not support the canvas tag.
      </canvas>

      {/* Status overlay */}
      {status !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-900/95 z-10">
          {status === "loading" && (
            <div className="text-white text-sm animate-pulse">
              Loading Godot engine…
            </div>
          )}

          {status === "progress" && (
            <div className="flex flex-col items-center gap-3 w-1/2 max-w-xs">
              <img
                src="/godot/viewer.png"
                alt="Loading"
                className="max-h-32 object-contain"
              />
              <div className="w-full bg-neutral-700 rounded-full h-2">
                <div
                  className="bg-white h-2 rounded-full transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-neutral-400 text-xs">
                {progressPercent}%
              </span>
            </div>
          )}

          {status === "error" && (
            <div className="bg-red-900/80 border border-red-600 text-red-100 rounded-lg p-4 mx-8 text-center text-sm leading-relaxed max-w-md">
              {errorMessage.split("\n").map((line, i) => (
                <span key={i}>
                  {line}
                  <br />
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default GodotViewer;
