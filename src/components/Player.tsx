"use client";
import Link from "next/link";
import { useMediaSession, playbackFor } from "@/audio/mediaSession";
import { Transport } from "./Transport";
import { DRIFT_MINUTES, type DriftMinutes } from "@/audio/drift";
import { useCallback, useEffect, useId, useReducer, useRef, useState } from "react";
import type { AudioSession } from "@/audio/engine";
import { formatClock, initialMachine, transition, type PlaybackEvent, type PlaybackState } from "@/audio/playbackMachine";
import type { PlayableSession } from "@/domain/session";
import { formatChoice, type DurationChoice } from "@/domain/durationPolicy";
import { NightScreen } from "./NightScreen";
import { BreathingCue } from "./BreathingCue";
import { useLocalStore } from "@/storage/useLocalStore";
import type { EndReason, Reflection } from "@/storage/localStore";
import { usePreferences } from "./PreferencesProvider";
import { EvidenceBadge } from "./EvidenceBadge";
import { natureMedia } from "@/visuals/media";
import { NatureScene } from "./NatureScene";
import { LivingScene } from "./LivingScene";
import { sceneForSession, type VisualQuality } from "@/visuals/scenes";
import { DEFAULT_ENVIRONMENT, DEFAULT_MIX, type EnvironmentMix } from "@/audio/environment";

interface Props {
  session: PlayableSession;
  /** Extra preflight text (e.g. engineering notes). Safety guidance is always included. */
  preflightExtra?: React.ReactNode;
  /** Record in local history (off for engineering signals). */
  record?: boolean;
  initialDurationMin?: number;
  /** Start with the optional breathing cue switched on ("Slow my breathing"). */
  initialBreath?: boolean;
  /** Display titles for a music playlist's tracks, in order. */
  trackTitles?: readonly string[];
  /** Blend layer levels owned by the caller (the mixer). Changes apply live, without restarting. */
  layerGains?: readonly number[];
}

const STATUS_TEXT: Partial<Record<PlaybackState, string>> = {
  loading: "Preparing sound.",
  ready: "Ready. Press Play when you want to start.",
  playing: "Playing.",
  paused: "Paused.",
  interrupted: "Sound was interrupted and is now silent. Press Resume when you are ready.",
  completed: "Session ended.",
  error: "Something went wrong and sound has stopped.",
  unsupported: "This browser can't play this sound.",
};

const BREAK_EVERY_SEC = 60 * 60;
const ACTIVE: PlaybackState[] = ["ready", "playing", "pausing", "paused", "interrupted", "resuming", "ending"];

export function Player({ session, preflightExtra, record = true, initialDurationMin, initialBreath = false, trackTitles = [], layerGains }: Props) {
  const { prefs, update } = usePreferences();
  const { store } = useLocalStore();
  const [machine, dispatch] = useReducer(transition, initialMachine);
  const [choice, setChoice] = useState<DurationChoice>(() => {
    const m = initialDurationMin && session.durationsMin.includes(initialDurationMin) ? initialDurationMin : session.defaultDurationMin;
    return { kind: "minutes", minutes: m };
  });
  const [volume, setVolume] = useState<number | null>(null);
  const [showElapsed, setShowElapsed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [favorite, setFavorite] = useState(false);
  const [seenBefore, setSeenBefore] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [reflected, setReflected] = useState(false);
  const session_ = useRef<AudioSession | null>(null);
  const immersiveRef = useRef<HTMLDivElement>(null);
  const keyboardInteraction = useRef(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [nightOn, setNightOn] = useState(false);
  const [driftMin, setDriftMin] = useState<0 | DriftMinutes>(0);
  const nightBtnRef = useRef<HTMLButtonElement>(null);
  const exitNight = useCallback(() => { setNightOn(false); requestAnimationFrame(() => nightBtnRef.current?.focus()); }, []);
  const [hiddenControls, setHiddenControls] = useState(false);
  const [visualQuality, setVisualQuality] = useState<VisualQuality>("auto");
  const [visualIntensity, setVisualIntensity] = useState(0.7);
  const [layerMix, setLayerMix] = useState(() => session.source.kind === "blend" ? session.source.layers.map(l => l.gain) : []);
  const [mix, setMix] = useState<EnvironmentMix>({ ...DEFAULT_MIX });
  const effectiveLayerMix = layerGains ?? layerMix;
  useEffect(() => {
    layerGains?.forEach((gain, i) => session_.current?.setLayerMix(i, gain));
  }, [layerGains]);
  const [fullscreenError, setFullscreenError] = useState("");
  const scene = session.lane === "wellness" || session.source.kind === "soundscape" ? (sceneForSession(session.id, session.category) ?? (natureMedia(session.id) ? "forest" : null)) : null;
  const portrait = usePortraitPhone();
  const media = session.category === "music" && portrait ? undefined : natureMedia(session.id);
  const sceneKind = session.category === "music" && portrait ? "aurora" : scene;
  const readClock = useCallback(() => session_.current?.elapsedSec() ?? 0, []);
  const readEnvironment = useCallback(() => session_.current?.environment ?? DEFAULT_ENVIRONMENT, []);
  const startedAt = useRef<number>(0);
  const recorded = useRef(false);
  const controlsRef = useRef<HTMLHeadingElement>(null);
  const ids = { vol: useId(), volHelp: useId(), dur: useId(), drift: useId(), driftHelp: useId(), sound: useId(), breath: useId(), about: useId() };
  const [panel, setPanel] = useState<"sound" | "breath" | "about" | null>(initialBreath ? "breath" : null);
  const togglePanel = (p: "sound" | "breath" | "about") => setPanel((cur) => (cur === p ? null : p));

  const effectiveVolume = volume ?? prefs.defaultVolume;
  const durationSec = choice.kind === "minutes" ? choice.minutes * 60 : null;
  const state = machine.state;
  const active = ACTIVE.includes(state);
  const listening = state === "playing" || state === "resuming" || state === "pausing";

  const isPlaylist = session.source.kind === "recording" && Boolean((session.source as { tracks?: unknown[] }).tracks?.length);
  // Music has a timeline worth moving through; nature loops are endless by design.
  const hasTimeline = isPlaylist || (session.source.kind === "recording" && session.category === "music");
  const readPosition = useCallback(() => session_.current?.position() ?? null, []);
  useMediaSession({
    title: session.name, artwork: natureMedia(session.id)?.poster, playback: playbackFor(state),
    onPlay: () => { if (state === "paused" || state === "interrupted") resume(); },
    onPause: () => { if (listening) pause(); },
    onStop: () => { if (active) stop("user-stop"); },
    ...(hasTimeline ? {
      onNext: () => void session_.current?.nextTrack(),
      onPrevious: () => void session_.current?.previousTrack(),
      onSeek: (sec: number) => void session_.current?.seek(sec),
      readPosition: () => session_.current?.position() ?? null,
    } : {}),
  }, active);
  const immersive = Boolean(scene && (listening || state === "paused" || state === "interrupted" || state === "ending"));
  const wakeControls = useCallback(() => {
    if (document.activeElement?.classList.contains("reveal-controls")) requestAnimationFrame(() => controlsRef.current?.focus());
    setHiddenControls(false);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (listening) idleTimer.current = setTimeout(() => {
      const root = immersiveRef.current;
      if ((!keyboardInteraction.current || !root?.contains(document.activeElement)) && !root?.querySelector("details[open]")) setHiddenControls(true);
    }, 6000);
  }, [listening]);
  useEffect(() => {
    const id = requestAnimationFrame(wakeControls);
    return () => { cancelAnimationFrame(id); if (idleTimer.current) clearTimeout(idleTimer.current); };
  }, [wakeControls]);
  useEffect(() => {
    const root = immersiveRef.current;
    if (!immersive || !root) return;
    const previous: [HTMLElement, boolean][] = [];
    let child: HTMLElement = root;
    while (child.parentElement && child !== document.body) {
      for (const sibling of child.parentElement.children) {
        if (sibling !== child && sibling instanceof HTMLElement) { previous.push([sibling, sibling.inert]); sibling.setAttribute("inert", ""); }
      }
      child = child.parentElement;
    }
    return () => {
      for (const [element, inert] of previous) { if (!inert) element.removeAttribute("inert"); }
      if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => setFullscreenError("Fullscreen could not close automatically."));
    };
  }, [immersive]);
  function handleScenePointer(event: React.PointerEvent<HTMLDivElement>) {
    keyboardInteraction.current = false;
    if (event.target instanceof Element && event.target.closest(".reveal-controls")) return;
    wakeControls();
  }
  function handleImmersiveKey(event: React.KeyboardEvent<HTMLDivElement>) {
    keyboardInteraction.current = true;
    if (!(event.target instanceof Element && event.target.closest(".reveal-controls"))) wakeControls();
    if (!immersive || event.key !== "Tab") return;
    const elements = Array.from(immersiveRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, summary, a[href]') ?? []).filter(el => !el.closest("[inert]") && el.getClientRects().length > 0);
    const first = elements[0], last = elements.at(-1);
    if (event.shiftKey && (document.activeElement === first || !elements.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (immersiveRef.current?.requestFullscreen) await immersiveRef.current.requestFullscreen();
      else setFullscreenError("Fullscreen is unavailable here. The scene still fills your browser.");
    } catch { setFullscreenError("Fullscreen could not open. The scene still fills your browser."); }
  }
  function changeMix(next: EnvironmentMix) {
    setMix(next);
    session_.current?.setEnvironmentMix(next);
  }

  const choices: DurationChoice[] = [
    ...session.durationsMin.map((m): DurationChoice => ({ kind: "minutes", minutes: m })),
    ...(session.continuousAllowed ? [{ kind: "continuous" } as DurationChoice] : []),
  ];

  // Returning-user state: favorite + whether this sound has been used before (compact preflight).
  useEffect(() => {
    if (!store) return;
    void store.favorites().then((f) => setFavorite(f.some((x) => x.sessionId === session.id)));
    void store.history(200).then((h) => setSeenBefore(h.some((x) => x.sessionId === session.id)));
  }, [store, session.id]);

  // Chrome recedes while listening (CSS keyed on data-listening); restored on leave.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.listening = String(listening || state === "paused" || state === "interrupted");
    return () => {
      delete root.dataset.listening;
    };
  }, [listening, state]);

  const writeHistory = useCallback(
    (endReason: EndReason) => {
      if (!record || recorded.current || !store) return;
      recorded.current = true;
      const id = `${session.id}-${startedAt.current}`;
      setHistoryId(id);
      void store.addHistory({ id, sessionId: session.id, startedAt: startedAt.current, plannedSec: durationSec, listenedSec: Math.round(session_.current?.elapsedSec() ?? elapsed), endReason });
    },
    [record, store, session.id, durationSec, elapsed],
  );

  const onEngineEvent = useCallback((e: PlaybackEvent) => {
    // Hardware/lock-screen play & pause route through the same commands as the buttons.
    if (e.type === "RESUME") {
      dispatch(e);
      void session_.current?.resume();
      return;
    }
    if (e.type === "PAUSE") {
      dispatch(e);
      void session_.current?.pause();
      return;
    }
    dispatch(e);
  }, []);

  useEffect(() => {
    if (state === "completed" && machine.endReason) writeHistory(machine.endReason);
  }, [state, machine.endReason, writeHistory]);

  // Display-only clock; reads the audio clock and never drives audio.
  useEffect(() => {
    if (state !== "playing" && state !== "resuming") return;
    const id = window.setInterval(() => setElapsed(session_.current?.elapsedSec() ?? 0), 500);
    return () => window.clearInterval(id);
  }, [state]);

  useEffect(
    () => () => {
      // Leaving the page mid-session counts as the user stopping it.
      if (session_.current && startedAt.current && !recorded.current) writeHistory("user-stop");
      void session_.current?.dispose();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount only
    [],
  );

  async function prepare() {
    dispatch({ type: "CONFIRM" });
    const { AudioSession } = await import("@/audio/engine"); // lazy: DSP stays off the first-load path
    const s = new AudioSession(
      { title: session.name, source: session.source.kind === "recording" && session.category === "music" ? { ...session.source, fromStart: true } : session.source, durationSec, fadeInSec: session.fadeInSec, fadeOutSec: session.fadeOutSec, levelDb: session.levelDb },
      onEngineEvent,
      effectiveVolume,
    );
    session_.current = s;
    await s.load();
    s.setEnvironmentMix(mix);
    effectiveLayerMix.forEach((gain,i) => s.setLayerMix(i,gain));
    controlsRef.current?.focus();
  }

  function play() {
    startedAt.current = Date.now();
    recorded.current = false;
    dispatch({ type: "PLAY" });
    void session_.current?.play().then(() => { if (driftMin) session_.current?.startDrift(driftMin); });
  }
  function changeDrift(next: 0 | DriftMinutes) {
    setDriftMin(next);
    if (state === "ready") return; // applied when Play is pressed
    if (next) session_.current?.startDrift(next);
    else session_.current?.cancelDrift();
  }
  function pause() {
    dispatch({ type: "PAUSE" });
    void session_.current?.pause();
  }
  function resume() {
    dispatch({ type: "RESUME" });
    void session_.current?.resume();
  }
  function stop(reason: "user-stop" | "discomfort") {
    if (reason === "discomfort") update({ defaultVolume: Math.max(0, Math.min(prefs.defaultVolume, effectiveVolume) - 10) });
    void session_.current?.stop(reason);
  }
  function changeVolume(v: number) {
    setVolume(v);
    session_.current?.setVolume(v);
  }
  async function toggleFavorite() {
    if (!store) return;
    const next = !favorite;
    try {
      // Update the UI only after the write commits, so "Saved" is never shown for unsaved data.
      await store.setFavorite(session.id, next);
      setFavorite(next);
    } catch (err) {
      console.warn("[store] could not save favorite", err instanceof Error ? err.name : "unknown");
    }
  }
  async function reflect(comfort: Reflection["comfort"], helpful?: Reflection["helpful"]) {
    if (store && historyId) await store.addReflection({ historyId, sessionId: session.id, comfort, helpful, createdAt: Date.now() });
    setReflected(true);
  }
  function reset() {
    void session_.current?.dispose();
    session_.current = null;
    setElapsed(0);
    setVolume(null);
    setReflected(false);
    setHistoryId(null);
    dispatch({ type: "RESET" });
  }

  const remaining = durationSec === null ? null : Math.max(0, durationSec - elapsed);
  const breakDue = elapsed >= BREAK_EVERY_SEC;

  return (
    <div ref={immersiveRef} className={`session-shell stack ${scene ? "has-living-scene" : ""} ${immersive ? "immersive-session" : ""}`} onPointerMove={handleScenePointer} onPointerDown={handleScenePointer} onKeyDown={handleImmersiveKey} role={immersive ? "dialog" : undefined} aria-modal={immersive || undefined} aria-label={immersive ? session.name : undefined}>
      {scene && <div className="session-scene">{media ? <NatureScene media={media} running={listening} quality={visualQuality} intensity={visualIntensity} clock={readClock} priority environment={media.id === "ocean" ? readEnvironment : undefined} /> : <LivingScene kind={sceneKind ?? scene} running={listening} quality={visualQuality} intensity={visualIntensity} clock={readClock} environment={session.source.kind === "soundscape" ? readEnvironment : undefined} />}</div>}
      <button type="button" hidden={!immersive || !hiddenControls} className="btn btn-secondary reveal-controls" onClick={wakeControls}>Show controls</button>
      <p className="visually-hidden" role="status" aria-live="polite">
        {STATUS_TEXT[state] ?? ""}
        {breakDue && state === "playing" ? " You have been listening for over an hour. Consider a short break." : ""}
      </p>

      {(state === "idle" || state === "preflight" || state === "loading") && (
        <section className="player-surface stack" aria-labelledby="pre-h">
          <div className="pre-head">
            <EvidenceBadge status={session.lane === "wellness" ? "wellness" : "not-reviewed"} />
            <HeartButton on={favorite} onClick={toggleFavorite} disabled={!store} />
          </div>
          <div>
            <h2 id="pre-h" className="m-0 pre-title">{seenBefore ? "Ready when you are" : "Before you start"}</h2>
            <p className="meta mt-2 mb-0">Start with your device volume low.</p>
          </div>
          <SafetyGuidance compact={session.lane === "wellness" || seenBefore} extra={preflightExtra} />

          <fieldset className="m-0 pre-length">
            <legend>Length</legend>
            <div className="length-seg">
              {choices.map((c) => {
                const key = c.kind === "continuous" ? "cont" : String(c.minutes);
                const checked = c.kind === choice.kind && (c.kind === "continuous" || (choice.kind === "minutes" && c.minutes === choice.minutes));
                const [big, unit] = c.kind === "continuous" ? ["∞", "no limit"] : c.minutes % 60 === 0 ? [String(c.minutes / 60), c.minutes === 60 ? "hour" : "hours"] : [String(c.minutes), "min"];
                return (
                  <label key={key} className="length-option">
                    <input type="radio" name={ids.dur} checked={checked} onChange={() => setChoice(c)} disabled={state === "loading"} aria-label={formatChoice(c)} />
                    <span aria-hidden="true"><strong>{big}</strong><small>{unit}</small></span>
                  </label>
                );
              })}
            </div>
            {choice.kind === "continuous" && (
              <p className="meta mt-3 mb-0">It will keep going until you end it. If you listen for a long time, keep it as quiet as still works for you, and take breaks.</p>
            )}
          </fieldset>

          <button type="button" className="btn btn-primary pre-continue" onClick={prepare} disabled={state === "loading"}>
            {state === "loading" ? "Preparing…" : "Continue to player"}
          </button>
        </section>
      )}

      {active && (
        <section className="player-surface immersive-controls player-dock" aria-labelledby="ctl-h" data-hidden={immersive && hiddenControls} inert={immersive && hiddenControls}>
          <div className="dock-head">
            <div>
              <h2 id="ctl-h" ref={controlsRef} tabIndex={-1} className="m-0 dock-title">{session.name}</h2>
              <p className="meta m-0 dock-status">{state === "playing" ? "Playing" : state === "paused" ? "Paused" : state === "interrupted" ? "Paused by your device" : state === "ending" ? "Fading out" : state === "ready" ? "Ready" : "…"}</p>
            </div>
            <div className="dock-head-actions">
              {immersive && <button type="button" className="scene-only-btn" onClick={() => setHiddenControls(true)}><TabIcon name="expand" />Hide player for the best view</button>}
              <HeartButton on={favorite} onClick={toggleFavorite} disabled={!store} />
            </div>
          </div>
          {remaining !== null && durationSec !== null ? (
            <div className="dock-timeline">
              <progress className="player-progress" max={durationSec} value={elapsed} aria-hidden="true" />
              <div className="dock-times"><span>{formatClock(elapsed)}</span><button type="button" className="dock-time-toggle" onClick={() => setShowElapsed((v) => !v)}>{showElapsed ? formatClock(durationSec) : `−${formatClock(remaining)}`}<span className="visually-hidden">{showElapsed ? " total" : " left"}. Show {showElapsed ? "time remaining" : "total length"} instead</span></button></div>
            </div>
          ) : <p className="meta m-0 dock-times-open">{formatClock(elapsed)} · until you end it</p>}

          {state === "interrupted" && (
            <div className="notice notice-safety" role="alert">
              <p className="m-0">
                {machine.interruptReason === "device-change"
                  ? "Your audio output changed, so we silenced the sound. Check your volume first, then resume."
                  : "Another app or your device interrupted the sound, so we silenced it. Resume when you are ready. It will fade back in slowly."}
              </p>
            </div>
          )}
          {breakDue && state === "playing" && <p className="meta m-0">You have been listening for over an hour. A short break is a good idea.</p>}

          {hasTimeline && state !== "ready" && <Transport read={readPosition} titles={trackTitles}
            onSeek={(sec) => void session_.current?.seek(sec)}
            onNext={() => void session_.current?.nextTrack()}
            onPrevious={() => void session_.current?.previousTrack()} />}
          <div className="dock-actions">
            <PrimaryControl state={state} onPlay={play} onPause={pause} onResume={resume} />
            <div className="dock-volume">
              <label htmlFor={ids.vol} className="visually-hidden">Relative volume</label>
              <svg className="vol-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>
              <input id={ids.vol} type="range" min={0} max={100} step={5} value={effectiveVolume} aria-describedby={ids.volHelp} aria-valuetext={`${effectiveVolume} out of 100`} onChange={(e) => changeVolume(Number(e.target.value))} />
              <p id={ids.volHelp} className="visually-hidden">Start quietly. Loudness also depends on your device.</p>
            </div>
            {state !== "ready" && state !== "ending" && <button type="button" className="btn btn-secondary btn-compact" onClick={() => stop("user-stop")}>End session</button>}
          </div>
          <div className="dock-row">
            <div className="dock-drift">
              <label htmlFor={ids.drift} className="dock-drift-label">Fade as I fall asleep</label>
              <select id={ids.drift} value={driftMin} aria-describedby={ids.driftHelp} onChange={(e) => changeDrift(Number(e.target.value) as 0 | DriftMinutes)}>
                <option value={0}>Off</option>
                {DRIFT_MINUTES.map((m) => <option key={m} value={m}>Over {m} min</option>)}
              </select>
              <p id={ids.driftHelp} className="visually-hidden">Lowers the sound gently, then keeps it soft for the rest of the night.</p>
            </div>
            {state !== "ready" && state !== "ending" && <button type="button" className="dock-stop" onClick={() => stop("discomfort")}>Too loud or uncomfortable</button>}
          </div>

          <div className="dock-more">
            <div className="dock-tabs" role="group" aria-label="More options">
              <button type="button" className="dock-tab" aria-expanded={panel === "sound"} aria-controls={ids.sound} aria-label="Sound & display" onClick={() => togglePanel("sound")}><TabIcon name="sliders" />Sound</button>
              <button type="button" className="dock-tab" aria-expanded={panel === "breath"} aria-controls={ids.breath} onClick={() => togglePanel("breath")}><TabIcon name="breath" />Breathing</button>
              <button type="button" className="dock-tab" aria-expanded={panel === "about"} aria-controls={ids.about} onClick={() => togglePanel("about")}><TabIcon name="info" />About</button>
              <button ref={nightBtnRef} type="button" className="dock-tab" aria-label="Night screen" onClick={() => setNightOn(true)}><TabIcon name="moon" />Night</button>
            </div>
            <div id={ids.sound} className="dock-panel environment-settings" hidden={panel !== "sound"}>
              {scene && <>
              {session.source.kind === "blend" && !layerGains && <div className="stack">
                <p className="meta m-0">Balance each layer to taste.</p>
                {session.source.layers.map((layer,i) => <label key={layer.id}>{layer.label}<input type="range" min={0} max={1} step={0.05} value={layerMix[i]} onChange={e => { const value=Number(e.target.value); setLayerMix(previous => previous.map((gain,j) => j === i ? value : gain)); session_.current?.setLayerMix(i,value); }} /></label>)}
              </div>}
              {session.source.kind === "soundscape" && <div className="stack">
                <label>{session.source.preset === "rain" ? "Rain bed" : "Ocean bed"}<input type="range" min={0} max={1} step={0.05} value={mix.bed} onChange={e => changeMix({ ...mix, bed: Number(e.target.value) })} /></label>
                <label>{session.source.preset === "rain" ? "Leaf droplets" : "Breaking waves"}<input type="range" min={0} max={1} step={0.05} value={mix.detail} onChange={e => changeMix({ ...mix, detail: Number(e.target.value) })} /></label>
              </div>}
              <label className="label">Visual intensity<input type="range" min={0} max={1} step={0.05} value={visualIntensity} onChange={e => setVisualIntensity(Number(e.target.value))} /></label>
              <label className="label">Visual quality<select value={visualQuality} onChange={e => setVisualQuality(e.target.value as VisualQuality)}>
                <option value="auto">Automatic</option><option value="ultra">Ultra</option><option value="balanced">Balanced</option><option value="battery">Battery Saver</option><option value="reduced">Reduced Motion</option>
              </select></label>
</>}
              <div className="toggle-row mt-3">
                {scene && <button type="button" className="btn btn-secondary" onClick={toggleFullscreen}>Fullscreen</button>}
                <button type="button" className="btn btn-secondary" aria-pressed={prefs.rest} onClick={() => update({ rest: !prefs.rest })}>Dim screen</button>
                <button type="button" className="btn btn-secondary" aria-pressed={prefs.lowStimulation} onClick={() => update({ lowStimulation: !prefs.lowStimulation })}>Reduce visuals</button>
              </div>
              {fullscreenError && <p className="meta">{fullscreenError}</p>}
            </div>
            <BreathingCue docked={!(immersive && hiddenControls)} open={panel === "breath"} panelId={ids.breath} visible={!nightOn} initialOn={initialBreath} clock={readClock} running={state === "playing"} reducedMotion={prefs.lowStimulation || prefs.reduceMotion === "on" || (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)} />
            <div id={ids.about} className="dock-panel" hidden={panel !== "about"}>
              <p>{session.description}</p>
              <ul className="meta-list">
                <li>{session.originLabel}</li>
                <li>{session.deliveryLabel}</li>
              </ul>
              {(session.credits ?? (session.credit ? [session.credit] : [])).map(credit => <p className="meta m-0" key={credit.sourceUrl}><a href={credit.sourceUrl} rel="noreferrer">{credit.text}</a> · <a href={credit.licenseUrl} rel="noreferrer">{credit.license}</a></p>)}
              <p className="meta m-0"><Link href="/legal/credits">All credits</Link> · <Link href="/safety">Safe listening</Link></p>
            </div>
          </div>
        </section>
      )}

      {active && nightOn && <NightScreen title={session.name} status={STATUS_TEXT[state] ?? ""} playing={listening} onExit={exitNight} keepAwake />}

      {state === "completed" && (
        <section className="player-surface stack" aria-labelledby="done-h">
          <h2 id="done-h" className="mt-0">Session ended</h2>
          {machine.endReason === "discomfort" && (
            <p>We stopped the sound. Next time it will start at a lower level. If discomfort in your ears continues after listening, consider talking to a hearing professional.</p>
          )}
          {record && !reflected && machine.endReason !== "discomfort" && (
            <fieldset className="m-0">
              <legend>How was the sound? (optional, stays on this device)</legend>
              <div className="toggle-row">
                <button type="button" className="btn btn-secondary" onClick={() => reflect("comfortable")}>Comfortable</button>
                <button type="button" className="btn btn-secondary" onClick={() => reflect("too-loud")}>Too loud</button>
                <button type="button" className="btn btn-secondary" onClick={() => reflect("not-for-me")}>Not for me</button>
              </div>
            </fieldset>
          )}
          {reflected && <p role="status">Thanks. Noted on this device only.</p>}
          <div className="row">
            <button type="button" className="btn btn-secondary" onClick={reset}>Listen again</button>
            <Link className="btn btn-quiet" href="/">Home</Link>
          </div>
        </section>
      )}

      {(state === "error" || state === "unsupported") && (
        <section className="notice notice-safety" role="alert">
          <h2 className="mt-0">{state === "unsupported" ? "This browser can't play this sound" : "Sound stopped"}</h2>
          <p>
            {state === "unsupported"
              ? "This sound needs the Web Audio API with AudioWorklet. Try a current version of Safari, Chrome, Edge or Firefox."
              : machine.errorCode === "audio-output-unavailable"
                ? "Your device didn't start its audio output, so nothing is playing. Check your speakers or headphones, then try again."
                : "Something went wrong, so we stopped the sound to be safe. You can try again."}
          </p>
          <p className="meta">Reference code: {machine.errorCode}</p>
          <p><button type="button" className="btn btn-secondary" onClick={reset}>Try again</button></p>
        </section>
      )}
    </div>
  );
}

function SafetyGuidance({ compact, extra }: { compact: boolean; extra?: React.ReactNode }) {
  const body = (
    <>
      {extra}
      <ul>
        <li>Turn your device volume down first. The sound fades in slowly.</li>
        <li>Raise it only until it&apos;s comfortable. Louder does not mean more effect.</li>
        <li>Stop straight away if it feels uncomfortable, or if you notice ringing, pain or fullness in your ears.</li>
      </ul>
    </>
  );
  if (!compact) return body;
  return (
    <details className="disclosure">
      <summary>Safe listening reminders</summary>
      {body}
    </details>
  );
}

function HeartButton({ on, onClick, disabled }: { on: boolean; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" className="heart-btn" aria-pressed={on} aria-label="Save" title={on ? "Saved" : "Save"} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.6 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.5 0 5.5 3.5 4.4 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
      </svg>
    </button>
  );
}

const TAB_PATHS: Record<string, string> = {
  sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4",
  breath: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8",
  info: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7.5v.5",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  hide: "M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-2.6 3.2M6.5 7.6A15 15 0 0 0 3 12s4 6 9 6a8.6 8.6 0 0 0 3.4-.7",
};
function TabIcon({ name }: { name: string }) {
  return <svg className="tab-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d={TAB_PATHS[name]} /></svg>;
}

function PrimaryControl({ state, onPlay, onPause, onResume }: { state: string; onPlay: () => void; onPause: () => void; onResume: () => void }) {
  const playIcon = <path d="M8 5.5v13l11-6.5z" />;
  const pauseIcon = <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />;
  const spec = state === "ready" ? { label: "Play", icon: playIcon, on: onPlay }
    : state === "playing" || state === "resuming" ? { label: "Pause", icon: pauseIcon, on: onPause }
    : state === "paused" || state === "interrupted" ? { label: "Resume", icon: playIcon, on: onResume }
    : state === "pausing" ? { label: "Pausing…", icon: pauseIcon, on: undefined }
    : state === "ending" ? { label: "Fading out…", icon: pauseIcon, on: undefined } : null;
  if (!spec) return <span />;
  return (
    <button type="button" className="play-btn" aria-label={spec.label} title={spec.label} onClick={spec.on} disabled={!spec.on}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">{spec.icon}</svg>
    </button>
  );
}

function usePortraitPhone() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const q = window.matchMedia("(orientation: portrait) and (max-width: 699px)");
    const update = () => setPortrait(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  return portrait;
}
