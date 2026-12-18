import oceanEvents from "./ocean-events.json";
import { DEFAULT_ENVIRONMENT, type EnvironmentState } from "./environment";
export interface RecordedWave { start: number; peak: number; end: number; intensity: number }
export function recordedWaveAt(seconds: number, events: RecordedWave[] = oceanEvents): EnvironmentState {
  let lo=0, hi=events.length-1;
  while(lo<=hi){const m=(lo+hi)>>1;const event=events[m]!;
    if(seconds<event.start)hi=m-1;
    else if(seconds>event.end)lo=m+1;
    else{
      const phase=seconds<=event.peak ? .5*(seconds-event.start)/Math.max(.001,event.peak-event.start) : .5+.5*(seconds-event.peak)/Math.max(.001,event.end-event.peak);
      return { ...DEFAULT_ENVIRONMENT, wavePhase: Math.max(0,Math.min(1,phase)),waveIntensity:event.intensity,waveEventIndex:m,waveDuration:event.end-event.start };
    }
  }
  return { ...DEFAULT_ENVIRONMENT };
}
