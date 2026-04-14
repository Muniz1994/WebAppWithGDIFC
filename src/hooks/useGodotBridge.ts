import { useState, useCallback, useRef, useEffect } from "react";

export interface GodotBridge {
  /** Whether the Godot engine has loaded and registered window.sendToGodot */
  isReady: boolean;
  /** Send a command to the Godot app via window.sendToGodot(command, value) */
  sendToGodot: (command: string, value: string) => void;
  /** Messages received from Godot (most recent first) */
  messages: string[];
  /** Mark the bridge as ready (called by GodotViewer onReady) */
  markReady: () => void;
  /** Handle an incoming message from Godot */
  handleMessage: (message: string) => void;
}

/**
 * Custom hook that manages bidirectional communication between React and Godot.
 *
 * React → Godot: via `window.sendToGodot(command, value)` (registered by Godot's `_ready()`)
 * Godot → React: via `window.godotToReact(message)` (registered by GodotViewer component)
 */
export function useGodotBridge(): GodotBridge {
  const [isReady, setIsReady] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const markReady = useCallback(() => {
    setIsReady(true);
  }, []);

  const handleMessage = useCallback((message: string) => {
    setMessages((prev) => [message, ...prev]);
  }, []);

  const sendToGodot = useCallback((command: string, value: string) => {
    if (window.sendToGodot) {
      window.sendToGodot(command, value);
    } else {
      console.warn("Godot not ready: window.sendToGodot is not available yet.");
    }
  }, []);

  // Poll for window.sendToGodot becoming available
  // (Godot registers it asynchronously after _ready())
  useEffect(() => {
    if (isReady && !window.sendToGodot) {
      pollRef.current = setInterval(() => {
        if (window.sendToGodot) {
          if (pollRef.current) clearInterval(pollRef.current);
        }
      }, 250);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isReady]);

  return { isReady, sendToGodot, messages, markReady, handleMessage };
}
