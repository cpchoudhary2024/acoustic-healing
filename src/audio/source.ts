/** Describes what the worklet generates. Shared by engine, worklet and data records. */
import type { NoiseColor } from "./dsp/noise";
import type { SoundscapePreset } from "./dsp/soundscape";

export type RecordingSpec = { kind: "recording"; src: string; srcOpus: string; durationSec: number; crossfadeSec: number; tracks?: { src: string; srcOpus: string; durationSec: number }[]; /** Composed music: start, and loop back, from the beginning. */ fromStart?: boolean };
export type SourceSpec =
  | { kind: "noise"; color: NoiseColor; /** Optional gentle lowpass (Hz), applied with a BiquadFilterNode. */ lowpassHz?: number }
  | { kind: "soundscape"; preset: SoundscapePreset }
  | RecordingSpec
  | { kind: "blend"; layers: { id: string; label: string; source: RecordingSpec; gain: number; provenanceId: string }[] };
