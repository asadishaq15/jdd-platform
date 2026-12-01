"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSlideLayerActive } from "./BetaSlideLayer";

const FADE_MS = 600;
const PLAY_RETRIES = 3;
const PLAY_RETRY_MS = 280;
const CAN_PLAY_TIMEOUT_MS = 2500;

function isNightTheme() {
  if (typeof document === "undefined") return false;
  return document.body.classList.contains("night");
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isAbortError(error: unknown) {
  return (
    typeof error === "object"
    && error !== null
    && "name" in error
    && (error as { name?: string }).name === "AbortError"
  );
}

async function playVideo(video: HTMLVideoElement | null) {
  if (!video) return;
  for (let attempt = 0; attempt < PLAY_RETRIES; attempt += 1) {
    try {
      await video.play();
      return;
    } catch (error) {
      if (isAbortError(error)) return;
      if (attempt < PLAY_RETRIES - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, PLAY_RETRY_MS));
      }
    }
  }
}

function whenCanPlay(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener("loadeddata", done);
      video.removeEventListener("canplay", done);
      resolve();
    };
    video.addEventListener("loadeddata", done);
    video.addEventListener("canplay", done);
  });
}

/** Resolve when data is ready, or after timeout so theme never sticks on the wrong plate. */
function whenCanPlayOrTimeout(
  video: HTMLVideoElement,
  ms = CAN_PLAY_TIMEOUT_MS,
): Promise<"ready" | "timeout"> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: "ready" | "timeout") => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish("timeout"), ms);

    void whenCanPlay(video).then(() => finish("ready"));
  });
}

function waitForVideoFrame(video: HTMLVideoElement): Promise<void> {
  const rvfc = (
    video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    }
  ).requestVideoFrameCallback;

  if (typeof rvfc === "function") {
    return new Promise((resolve) => {
      rvfc.call(video, () => resolve());
    });
  }
  return Promise.resolve();
}

function pauseVideo(video: HTMLVideoElement | null) {
  if (!video) return;
  video.pause();
}

export default function BetaLoopVideo({
  src,
  lightSrc,
  poster,
  className,
}: {
  src: string;
  lightSrc?: string;
  poster: string;
  className?: string;
}) {
  const slideActive = useSlideLayerActive();
  const nightRef = useRef<HTMLVideoElement | null>(null);
  const lightRef = useRef<HTMLVideoElement | null>(null);
  const singleRef = useRef<HTMLVideoElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const [night, setNight] = useState(isNightTheme);
  const [activeLayer, setActiveLayer] = useState<"night" | "light">(() =>
    isNightTheme() ? "night" : "light",
  );
  /** Only paint the active layer after a real frame (or timeout fallback). */
  const [layerReady, setLayerReady] = useState(false);
  const preload = slideActive ? "auto" : "metadata";

  useLayoutEffect(() => {
    const initialNight = isNightTheme();
    setNight(initialNight);
    setActiveLayer(initialNight ? "night" : "light");
    setLayerReady(false);
    const observer = new MutationObserver(() => {
      setNight(isNightTheme());
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Single-source path (no light variant)
  useEffect(() => {
    if (lightSrc) return;
    const video = singleRef.current;
    if (!video) return;

    if (prefersReducedMotion() || !slideActive) {
      pauseVideo(video);
      video.removeAttribute("autoplay");
      return;
    }

    void playVideo(video);
  }, [lightSrc, src, slideActive]);

  // Dual-source: theme layer only; hide until frame (underlay covers gap); timeout forces night off light
  useEffect(() => {
    if (!lightSrc) return;

    const nightVideo = nightRef.current;
    const lightVideo = lightRef.current;
    if (!nightVideo || !lightVideo) return;

    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }

    const nextLayer: "night" | "light" = night ? "night" : "light";

    if (prefersReducedMotion()) {
      pauseVideo(nightVideo);
      pauseVideo(lightVideo);
      nightVideo.removeAttribute("autoplay");
      lightVideo.removeAttribute("autoplay");
      setActiveLayer(nextLayer);
      setLayerReady(true);
      return;
    }

    if (!slideActive) {
      pauseVideo(nightVideo);
      pauseVideo(lightVideo);
      setActiveLayer(nextLayer);
      setLayerReady(false);
      return;
    }

    // Drop the outgoing plate immediately (especially light→night) so white never sticks.
    setActiveLayer(nextLayer);
    setLayerReady(false);

    const incoming = nextLayer === "night" ? nightVideo : lightVideo;
    const outgoing = nextLayer === "night" ? lightVideo : nightVideo;

    let cancelled = false;

    void (async () => {
      const status = await whenCanPlayOrTimeout(incoming);
      if (cancelled) return;

      await playVideo(incoming);
      if (cancelled) return;

      if (status === "ready") {
        await waitForVideoFrame(incoming);
        if (cancelled) return;
      }

      // Reveal night (poster/frames) or light frames; timeout still flips off the wrong plate.
      setLayerReady(true);

      fadeTimerRef.current = window.setTimeout(() => {
        if (!cancelled && outgoing !== incoming) {
          pauseVideo(outgoing);
        }
        fadeTimerRef.current = null;
      }, FADE_MS);
    })();

    return () => {
      cancelled = true;
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [lightSrc, night, slideActive]);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  if (!lightSrc) {
    return (
      <video
        ref={singleRef}
        className={className}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload={preload}
        autoPlay={slideActive && !prefersReducedMotion()}
      />
    );
  }

  const wrapClass = ["beta-loop-video", className].filter(Boolean).join(" ");
  const autoPlayActive = slideActive && !prefersReducedMotion();
  const nightClass = [
    "beta-loop-video-layer",
    activeLayer === "night" ? "is-active" : "",
    activeLayer === "night" && layerReady ? "is-ready" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const lightClass = [
    "beta-loop-video-layer",
    activeLayer === "light" ? "is-active" : "",
    activeLayer === "light" && layerReady ? "is-ready" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapClass}>
      <video
        ref={nightRef}
        className={nightClass}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload={preload}
        autoPlay={autoPlayActive && night}
      />
      {/* No poster on light layer — avoids flashing the shared night plate in light mode */}
      <video
        ref={lightRef}
        className={lightClass}
        src={lightSrc}
        muted
        loop
        playsInline
        preload={preload}
        autoPlay={autoPlayActive && !night}
      />
    </div>
  );
}
