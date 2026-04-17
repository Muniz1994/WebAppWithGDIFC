import { useRef, useState } from "react";
import GodotViewer, { type GodotViewerHandle } from "@/components/GodotViewer";
import { useGodotBridge } from "@/hooks/useGodotBridge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

function App() {
  const { isReady, sendToGodot, messages, markReady, handleMessage } =
    useGodotBridge();
  const viewerRef = useRef<GodotViewerHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleLoadFile = async () => {
    if (!selectedFile || !viewerRef.current) return;
    setUploading(true);
    try {
      const buffer = await selectedFile.arrayBuffer();
      const vfsPath = `/tmp/${selectedFile.name}`;
      viewerRef.current.copyToFS(vfsPath, buffer);
      sendToGodot("read_file", vfsPath);
    } catch (err) {
      console.error("Failed to upload file to Godot VFS:", err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen bg-background text-foreground">
      {/* Left Panel: Controls */}
      <aside className="w-80 shrink-0 border-r border-border flex flex-col">
        <div className="p-4 border-b border-border">
          <h1 className="text-lg font-semibold tracking-tight">
            Godot Viewer
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            React + Godot bridge demo
          </p>
        </div>

        <div className="p-4 space-y-4 flex-1 flex flex-col">
          {/* Status */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Engine status</span>
            <Badge variant={isReady ? "default" : "secondary"}>
              {isReady ? "Ready" : "Loading..."}
            </Badge>
          </div>

          <Separator />

          {/* Send command to Godot */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Load IFC File</CardTitle>
              <CardDescription className="text-xs">
                Pick an IFC file from your computer to load in Godot
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".ifc"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                variant="outline"
                className="w-full justify-start font-normal truncate"
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? selectedFile.name : "Choose file…"}
              </Button>
              <Button
                className="w-full"
                onClick={handleLoadFile}
                disabled={!isReady || !selectedFile || uploading}
              >
                {uploading ? "Uploading…" : "Load in Godot"}
              </Button>
            </CardContent>
          </Card>

          <Separator />

          {/* Messages from Godot */}
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-sm font-medium mb-2">
              Messages from Godot{" "}
              <Badge variant="outline" className="ml-1">
                {messages.length}
              </Badge>
            </h2>
            <ScrollArea className="flex-1 rounded-md border border-border">
              <div className="p-3 space-y-2">
                {messages.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    No messages yet. Godot will send messages here.
                  </p>
                ) : (
                  messages.map((msg, i) => (
                    <div
                      key={i}
                      className="text-xs bg-muted rounded px-2 py-1.5 font-mono break-all"
                    >
                      {msg}
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </aside>

      {/* Right Panel: Godot Canvas */}
      <main className="flex-1 min-w-0 relative">
        <GodotViewer
          ref={viewerRef}
          className="w-full h-full"
          onReady={markReady}
          onMessage={handleMessage}
        />
      </main>
    </div>
  );
}

export default App;
