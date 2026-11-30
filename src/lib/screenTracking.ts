/**
 * Screen tracking — screen_view, screen_exit, scroll depth.
 * Web: GA4 (gtag) + Meta. Nativo: Firebase Analytics (screen_view + setCurrentScreen).
 */

import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { track, trackScreen, isNativeApp } from "./analyticsEvents";
import { logDb } from "./appEvents";

const SCROLL_MILESTONES = [25, 50, 75, 100];
const MIN_EXIT_MS = 2000;
const MAX_EXIT_MS = 30 * 60 * 1000;

function emitScreenExit(path: string, durationMs: number) {
  track("screen_exit", {
    screen_path: path,
    engagement_time_msec: durationMs,
  });
  if (durationMs >= MIN_EXIT_MS && durationMs <= MAX_EXIT_MS) {
    void logDb("screen_exit", { route: path, duration_ms: Math.round(durationMs) });
  }
}

function isDebug(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("ga_debug");
}

export function useScreenTracking() {
  const location = useLocation();
  const startTimeRef = useRef<number>(Date.now());
  const milestonesRef = useRef<Set<number>>(new Set());
  const lastPathRef = useRef<string>("");

  // screen_view em todas as plataformas (web + app nativo).
  useEffect(() => {
    const path = location.pathname + location.search;
    if (lastPathRef.current === path) return;

    if (lastPathRef.current) {
      const duration = Date.now() - startTimeRef.current;
      emitScreenExit(lastPathRef.current, duration);
    }
    lastPathRef.current = path;
    startTimeRef.current = Date.now();
    milestonesRef.current = new Set();

    trackScreen(path);
    void logDb("page_view", { route: path });

    if (isDebug()) {
       
      console.log("[analytics] screen_view", path);
    }
  }, [location.pathname, location.search]);


  // Scroll depth
  useEffect(() => {
    if (isNativeApp()) return;

    const handler = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const scrollHeight = doc.scrollHeight - doc.clientHeight;
      if (scrollHeight <= 0) return;
      const percent = Math.round((scrollTop / scrollHeight) * 100);

      SCROLL_MILESTONES.forEach((milestone) => {
        if (percent >= milestone && !milestonesRef.current.has(milestone)) {
          milestonesRef.current.add(milestone);
          track("scroll_depth", {
            percent: milestone,
            screen_path: location.pathname + location.search,
          });
        }
      });
    };

    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, [location.pathname, location.search]);

  // screen_exit ao desmontar/fechar ou ocultar aba/app
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && lastPathRef.current) {
        const duration = Date.now() - startTimeRef.current;
        emitScreenExit(lastPathRef.current, duration);
        startTimeRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        startTimeRef.current = Date.now();
      }
    };
    const onBeforeUnload = () => {
      if (!lastPathRef.current) return;
      const duration = Date.now() - startTimeRef.current;
      emitScreenExit(lastPathRef.current, duration);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!isNativeApp()) {
      window.addEventListener("beforeunload", onBeforeUnload);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (!isNativeApp()) {
        window.removeEventListener("beforeunload", onBeforeUnload);
      }
    };
  }, []);
}
