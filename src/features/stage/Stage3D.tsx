"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { QualityGovernor, type QualitySettings } from "./quality";

export type StageStats = { fps: number; dpr: number; drawCalls: number; triangles: number };

type Props = {
  quality: QualitySettings;
  /** Start measuring only once the scene is on show; loading always drops frames. */
  measure: boolean;
  /** Called about once a second. */
  onStats?: (stats: StageStats) => void;
  /** The device can't run 3D well, or WebGL crashed. Show the 2D version. */
  onGiveUp: (reason: string) => void;
  children: ReactNode;
};

/** The one canvas every 3D scene renders into. */
export default function Stage3D({ quality, measure, onStats, onGiveUp, children }: Props) {
  const [onScreen, setOnScreen] = useState(true);
  return (
    <SceneErrorBoundary onError={() => onGiveUp("scene error")}>
      <Canvas
        shadows="percentage"
        // Drawing a scene that has been scrolled away would slow the scrolling itself.
        frameloop={onScreen ? "always" : "never"}
        dpr={Math.min(window.devicePixelRatio, quality.maxDpr)}
        camera={{ fov: 35, near: 0.1, far: 40 }}
        gl={{ antialias: quality.antialias, powerPreference: "high-performance", stencil: false }}
        // Lets a vertical swipe on the cake still scroll the page.
        style={{ touchAction: "pan-y" }}
        aria-hidden
      >
        <Monitor onScreen={setOnScreen} measure={measure} onStats={onStats} onGiveUp={onGiveUp} />
        {children}
      </Canvas>
    </SceneErrorBoundary>
  );
}

type MonitorProps = Pick<Props, "measure" | "onStats" | "onGiveUp"> & { onScreen: (visible: boolean) => void };

function Monitor({ measure, onStats, onGiveUp, onScreen }: MonitorProps) {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);
  const governor = useRef<QualityGovernor | null>(null);
  const lastFps = useRef(0);

  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onGiveUp("graphics context lost");
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onGiveUp]);

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => onScreen(entry!.isIntersecting));
    watcher.observe(gl.domElement);
    return () => watcher.disconnect();
  }, [gl, onScreen]);

  useFrame((_, delta) => {
    if (!measure) return;
    const g = (governor.current ??= new QualityGovernor(gl.getPixelRatio()));
    const action = g.frame(delta * 1000);
    if (action === "lower-dpr") setDpr(g.dpr);
    if (action === "use-2d") onGiveUp(`only ${Math.round(g.fps)} fps`);
    if (g.fps !== lastFps.current) {
      lastFps.current = g.fps;
      onStats?.({
        fps: g.fps,
        dpr: g.dpr,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      });
    }
  });
  return null;
}

class SceneErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
