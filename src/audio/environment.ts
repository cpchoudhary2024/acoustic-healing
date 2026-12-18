/** Physical state emitted by the audio generator, never inferred from amplitude. */
export interface EnvironmentState {
  rainIntensity: number;
  waveIntensity: number;
  wavePhase: number;
  waveEventIndex?: number;
  waveDuration?: number;
  windIntensity: number;
  leafImpact: number;
}
export interface EnvironmentMix { bed: number; detail: number }
export const DEFAULT_ENVIRONMENT: EnvironmentState = { rainIntensity: 0.65, waveIntensity: 0.5, wavePhase: 0, windIntensity: 0.3, leafImpact: 0 };
export const DEFAULT_MIX: EnvironmentMix = { bed: 1, detail: 1 };
export function clampMix(value: number): number { return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0; }
