"use client";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_ENVIRONMENT, type EnvironmentState } from "@/audio/environment";
import { qualityDefaults, SCENE_INDEX, type SceneKind, type VisualQuality } from "@/visuals/scenes";
import { fragmentShader, vertexShader } from "@/visuals/shader";
import { usePreferences } from "./PreferencesProvider";

export function LivingScene({ kind, running = false, quality = "auto", intensity = 0.7, clock, environment, variant = 0 }: {
  kind: SceneKind; running?: boolean; quality?: VisualQuality; intensity?: number; variant?: number;
  clock?: () => number; environment?: () => EnvironmentState;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { prefs } = usePreferences();
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const observer = new IntersectionObserver(entries => setInView(entries[0]?.isIntersecting ?? false));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const current = useRef({ clock, environment });
  useEffect(() => { current.current = { clock, environment }; }, [clock, environment]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !inView) return;
    const gl = el.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    if (!gl) { el.dataset.fallback = "true"; return; }
    const compile = (type: number, code: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, code); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn("[visual] shader unavailable", gl.getShaderInfoLog(shader)); gl.deleteShader(shader); return null; }
      return shader;
    };
    const v = compile(gl.VERTEX_SHADER, vertexShader), f = compile(gl.FRAGMENT_SHADER, fragmentShader);
    const program = gl.createProgram();
    if (!v || !f || !program) { if (v) gl.deleteShader(v); if (f) gl.deleteShader(f); if (program) gl.deleteProgram(program); return; }
    gl.attachShader(program, v); gl.attachShader(program, f); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn("[visual] scene unavailable", gl.getProgramInfoLog(program)); gl.deleteShader(v); gl.deleteShader(f); gl.deleteProgram(program); return; }
    gl.useProgram(program);
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, "position"); gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const names = ["resolution", "time", "scene", "rain", "wave", "phase", "wind", "impact", "intensity", "variant"] as const;
    const uniforms = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)])) as Record<typeof names[number], WebGLUniformLocation | null>;
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const config = qualityDefaults(quality, Boolean(device.connection?.saveData || (device.deviceMemory && device.deviceMemory <= 4) || navigator.hardwareConcurrency <= 4));
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, raf = 0, last = -Infinity, time = 0, prior = 0, lost = false;
    const draw = (now: number) => {
      if (lost) return;
      const reduced = config.still || prefs.lowStimulation || prefs.reduceMotion === "on" || motion.matches;
      if (visible && !document.hidden && now-last >= 1000/config.fps) {
        if (running && !reduced && prior) time += Math.min((now-prior)/1000, .1);
        const rect = el.getBoundingClientRect();
        const maxWidth = quality === "ultra" ? 1920 : 1280;
        const w = Math.max(1, Math.min(maxWidth, Math.round(rect.width*config.scale))), h = Math.max(1, Math.round(rect.height*w/Math.max(1,rect.width)));
        if (el.width !== w || el.height !== h) { el.width=w; el.height=h; }
        gl.viewport(0,0,w,h); gl.uniform2f(uniforms.resolution,w,h);
        const state = current.current.environment?.() ?? DEFAULT_ENVIRONMENT;
        gl.uniform1f(uniforms.time, reduced ? 0 : current.current.clock?.() ?? time);
        gl.uniform1f(uniforms.scene,SCENE_INDEX[kind]); gl.uniform1f(uniforms.rain,state.rainIntensity);
        gl.uniform1f(uniforms.wave,state.waveIntensity); gl.uniform1f(uniforms.phase,state.wavePhase);
        gl.uniform1f(uniforms.wind,state.windIntensity); gl.uniform1f(uniforms.impact,reduced ? 0 : state.leafImpact);
        gl.uniform1f(uniforms.intensity,reduced ? 0 : intensity); gl.uniform1f(uniforms.variant,variant);
        gl.drawArrays(gl.TRIANGLES,0,6); last=now;
      }
      prior=now;
      if (visible && !document.hidden && running && !reduced) raf=requestAnimationFrame(draw);
    };
    const restart = () => { cancelAnimationFrame(raf); prior=0; last=-Infinity; raf=requestAnimationFrame(draw); };
    const observer = new IntersectionObserver(entries => { visible=entries[0]?.isIntersecting ?? false; restart(); }); observer.observe(el);
    const resize = new ResizeObserver(restart); resize.observe(el);
    const lose = (event: Event) => { event.preventDefault(); lost=true; cancelAnimationFrame(raf); el.dataset.fallback="true"; };
    el.addEventListener("webglcontextlost",lose);
    document.addEventListener("visibilitychange",restart); motion.addEventListener("change",restart);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); resize.disconnect(); document.removeEventListener("visibilitychange",restart); motion.removeEventListener("change",restart); el.removeEventListener("webglcontextlost",lose); gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(v); gl.deleteShader(f); };
  }, [kind, running, quality, intensity, variant, inView, prefs.lowStimulation, prefs.reduceMotion]);
  return <canvas ref={canvas} className={`living-scene scene-${kind}`} aria-hidden="true" />;
}
