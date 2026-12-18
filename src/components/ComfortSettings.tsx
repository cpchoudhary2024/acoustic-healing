"use client";
import { usePreferences } from "./PreferencesProvider";
import { SENSITIVE_DEFAULT_VOLUME, type Preferences } from "@/accessibility/preferences";

export function ComfortSettings() {
  const { prefs, update, saved } = usePreferences();
  return (
    <form className="stack" onSubmit={(e) => e.preventDefault()} aria-describedby="comfort-note">
      <p id="comfort-note" className="muted">
        Changes apply straight away. They are stored only in this browser.
        {!saved && " This browser is blocking storage, so these settings will reset when you leave."}
      </p>

      <fieldset>
        <legend>Low-stimulation mode</legend>
        <label className="choice">
          <input type="checkbox" checked={prefs.lowStimulation} onChange={(e) => update({ lowStimulation: e.target.checked })} />
          Remove decorative backgrounds and all animation
        </label>
      </fieldset>

      <fieldset>
        <legend>Motion</legend>
        <label className="choice">
          <input type="checkbox" checked={prefs.reduceMotion === "on"} onChange={(e) => update({ reduceMotion: e.target.checked ? "on" : "system" })} />
          Reduce motion (your device setting is always respected)
        </label>
      </fieldset>

      <fieldset>
        <legend>Colour</legend>
        {(["system", "light", "dark"] as const).map((t) => (
          <label className="choice" key={t}>
            <input type="radio" name="theme" value={t} checked={prefs.theme === t} onChange={() => update({ theme: t })} />
            {t === "system" ? "Match my device" : t === "light" ? "Light" : "Dark"}
          </label>
        ))}
        <label className="choice">
          <input type="checkbox" checked={prefs.rest} onChange={(e) => update({ rest: e.target.checked })} />
          Rest mode: very dim, for dark rooms
        </label>
      </fieldset>

      <fieldset>
        <legend>Sound comfort</legend>
        <label className="choice">
          <input
            type="checkbox"
            checked={prefs.soundSensitive === true}
            onChange={(e) => update({ soundSensitive: e.target.checked, ...(e.target.checked ? { defaultVolume: Math.min(prefs.defaultVolume, SENSITIVE_DEFAULT_VOLUME) } : {}) })}
          />
          Everyday sounds often feel too loud to me: start quieter and show softer sounds first
        </label>
        <p className="meta m-0">Sounds currently start at {prefs.defaultVolume} out of 100 on the relative volume scale.</p>
      </fieldset>

      <fieldset>
        <legend>How you usually listen</legend>
        {([["headphones", "Headphones or earbuds"], ["speakers", "Speakers"], ["hearing-device", "Hearing aids or cochlear implant"], ["unsure", "It varies / not sure"]] as [NonNullable<Preferences["listeningSetup"]>, string][]).map(([v, label]) => (
          <label className="choice" key={v}>
            <input type="radio" name="listeningSetup" value={v} checked={prefs.listeningSetup === v} onChange={() => update({ listeningSetup: v })} />
            {label}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>Text size</legend>
        {([100, 115, 130] as Preferences["textScale"][]).map((s) => (
          <label className="choice" key={s}>
            <input type="radio" name="textScale" value={s} checked={prefs.textScale === s} onChange={() => update({ textScale: s })} />
            {s === 100 ? "Standard" : s === 115 ? "Larger" : "Largest"}
          </label>
        ))}
      </fieldset>
    </form>
  );
}
