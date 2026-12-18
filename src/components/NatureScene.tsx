"use client";
import { useEffect, useRef, useState } from "react";
import type { EnvironmentState } from "@/audio/environment";
import { mediaTimeline, type NatureMedia } from "@/visuals/media";
import type { VisualQuality } from "@/visuals/scenes";
import { usePreferences } from "./PreferencesProvider";

export function NatureScene({ media, running = false, clock, quality = "auto", intensity = 0.7, priority = false, environment }: {
  media: NatureMedia; running?: boolean; clock?: () => number; quality?: VisualQuality; intensity?: number; priority?: boolean; environment?: () => EnvironmentState;
}) {
  const root = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLVideoElement>(null), b = useRef<HTMLVideoElement>(null);
  const { prefs } = usePreferences();
  const [visible, setVisible] = useState(false);
  const latest = useRef({ clock, running, environment });
  useEffect(() => { latest.current = { clock, running, environment }; }, [clock,running,environment]);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(entries => setVisible(entries[0]?.isIntersecting ?? false));
    observer.observe(root.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const videos = [a.current,b.current];
    if (!videos[0] || !videos[1] || !root.current) return;
    const device = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const low = quality === "battery" || (quality === "auto" && (device.connection?.saveData || (device.deviceMemory ?? 8) <= 4));
    const source = low ? media.lowVideo : media.video;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let previewTime = 0, previous = 0, timer: ReturnType<typeof setTimeout> | undefined, playFailed = false;
    function tick() {
      const reduced = motion.matches || prefs.reduceMotion === "on" || prefs.lowStimulation || quality === "reduced" || intensity === 0;
      const active = visible && !document.hidden && latest.current.running && !reduced && !playFailed;
      const now = performance.now();
      if (!active) { videos.forEach(v => v?.pause()); previous = 0; return; }
      if (previous) previewTime += Math.min(.3,(now-previous)/1000);
      previous=now;
      const duration=videos[0]?.duration;
      if (duration && Number.isFinite(duration)) {
        const state=latest.current.environment?.();
        const waveClock=state?.waveEventIndex !== undefined ? state.waveEventIndex*(duration-1.5)+state.wavePhase*(duration-1.5) : undefined;
        const timeline=mediaTimeline(waveClock ?? latest.current.clock?.() ?? previewTime,duration);
        videos.forEach((video,index) => {
          if (!video) return;
          const target=timeline.positions[index] ?? 0;
          video.playbackRate=state?.waveDuration ? Math.max(.5,Math.min(2,(duration-1.5)/state.waveDuration)) : 1;
          // Keep both clips aligned to the session audio clock across pauses/interruption.
          if (target<duration && Math.abs(video.currentTime-target)>.35) video.currentTime=target;
          const top=index===timeline.active;
          video.style.zIndex=top ? "2" : "1";
          video.style.opacity=top ? String(timeline.blend) : "1";
          if (video.paused && target<duration) void video.play().catch(() => { playFailed=true; video.pause(); console.warn("[visual] video playback unavailable; using poster"); });
        });
      }
      timer=setTimeout(tick,low ? 125 : 80);
    }
    function start() {
      if (timer) clearTimeout(timer);
      const reduced = motion.matches || prefs.reduceMotion === "on" || prefs.lowStimulation || quality === "reduced" || intensity === 0;
      if (visible && running && !reduced) {
        videos.forEach(video => { if (video && video.getAttribute("src")!==source) { video.src=source; video.load(); } });
        timer=setTimeout(tick,50);
      } else { videos.forEach(video => video?.pause()); previous=0; }
    }
    videos.forEach(video => video?.addEventListener("loadeddata",start));
    document.addEventListener("visibilitychange",start); motion.addEventListener("change",start); start();
    return () => { if (timer) clearTimeout(timer); videos.forEach(video => { video?.pause(); video?.removeEventListener("loadeddata",start); }); document.removeEventListener("visibilitychange",start); motion.removeEventListener("change",start); };
  }, [media, visible, running, quality, intensity, prefs.reduceMotion, prefs.lowStimulation]);
  return <div ref={root} className="nature-scene" aria-hidden="true" data-dim={intensity < .35}>
    {/* Local photographic poster remains visible during load, offline and reduced motion. */}
    {/* eslint-disable-next-line @next/next/no-img-element -- local poster, no optimizer network dependency */}
    <img src={media.poster} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} />
    <video ref={a} muted playsInline preload="none" poster={media.poster} tabIndex={-1} />
    <video ref={b} muted playsInline preload="none" poster={media.poster} tabIndex={-1} />
  </div>;
}
