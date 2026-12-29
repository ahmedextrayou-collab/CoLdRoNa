/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef } from "react";

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const gameUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return "/coldrona-3d.html";
    }
    return `/coldrona-3d.html${window.location.search}`;
  }, []);

  useEffect(() => {
    const syncViewport = () => {
      const vh = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty("--app-vh", `${Math.round(vh)}px`);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    window.visualViewport?.addEventListener("resize", syncViewport);
    const timer = window.setTimeout(() => iframeRef.current?.focus(), 120);
    return () => {
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
      window.visualViewport?.removeEventListener("resize", syncViewport);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <main
      className="fixed inset-0 w-full overflow-hidden bg-black"
      style={{ height: "var(--app-vh, 100dvh)" }}
    >
      <iframe
        ref={iframeRef}
        src={gameUrl}
        title=":COLDRONA: · مغامرة مكرونة الملكة 3D"
        allow="autoplay; fullscreen; gamepad"
        className="w-full h-full border-0 block bg-black"
        data-testid="game-frame"
      />
    </main>
  );
}
