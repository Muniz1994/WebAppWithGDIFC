/* eslint-disable @typescript-eslint/no-explicit-any */

/** Godot Engine class – loaded from viewer.js */
interface GodotEngineConfig {
  args: string[];
  canvasResizePolicy: number;
  emscriptenPoolSize: number;
  ensureCrossOriginIsolationHeaders: boolean;
  executable: string;
  experimentalVK: boolean;
  fileSizes: Record<string, number>;
  focusCanvas: boolean;
  gdextensionLibs: string[];
  godotPoolSize: number;
  serviceWorker?: string;
  canvas?: HTMLCanvasElement;
}

interface GodotStartGameOptions {
  onProgress?: (current: number, total: number) => void;
}

declare class Engine {
  constructor(config: GodotEngineConfig);
  startGame(options?: GodotStartGameOptions): Promise<void>;
  copyToFS(path: string, buffer: ArrayBuffer): void;
  static getMissingFeatures(options: { threads: boolean }): string[];
  installServiceWorker(): Promise<void>;
}

interface Window {
  /**
   * Godot registers this callback in _ready() via JavaScriptBridge.
   * Call from React: window.sendToGodot("command", "value")
   */
  sendToGodot?: (command: string, value: string) => void;

  /**
   * React registers this so Godot can call back via JavaScriptBridge.eval().
   * Godot calls: JavaScriptBridge.eval("window.godotToReact('message')")
   */
  godotToReact?: (message: string) => void;
}
