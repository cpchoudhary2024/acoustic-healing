export interface NatureMedia { id: string; poster: string; video: string; lowVideo: string; mood: string; }
const make = (id: string, mood: string): NatureMedia => ({ id, poster: `/visuals/${id}.jpg`, video: `/visuals/${id}.mp4`, lowVideo: `/visuals/${id}-low.mp4`, mood });
export const mediaBySession: Record<string, NatureMedia> = {
  "wl-original-velvet-horizon": make("dusk", "Warm harmony · Ocean light"),
  "wl-original-quiet-piano": make("lake", "Sparse melody · Quiet shore"),
  "wl-original-floating-garden": make("woodland", "Airy harmony · Woodland"),
  "wl-original-soft-amber": make("fire", "Low-register warmth · Fireside"),
  "wl-original-still-blue": make("underwater", "Soft plucks · Water light"),
  "wl-original-distant-lanterns": make("night", "Gentle melody · Night sky"),
  "wl-original-open-window": make("wind", "Open harmony · Green canopy"),
  "wl-original-evening-cello": make("dusk", "Bowed texture · Evening light"),
  "wl-fireside-rain": make("fire", "Fire · Rain outside"),
  "wl-forest-stream-birds": make("stream", "Water · Woodland birds"),
  "wl-canopy-breeze": make("woodland", "Forest · Wind & birds"),
  "wl-rainwater-retreat": make("leaves", "Rain · Flowing water"),
  "wl-lake-at-night": make("night", "Night · Lakeside"),
  "wl-rain-forest-leaves": make("leaves", "Rain · Wet foliage"),
  "wl-calm-rain": make("forest-rain", "Rain · Misty forest"),
  "wl-woodland-birdsong": make("woodland", "Forest · Birdsong"),
  "wl-wind-trees": make("wind", "Forest · Soft wind"),
  "wl-mountain-stream": make("stream", "Water · Mountain air"),
  "wl-stream-stones": make("waterfall", "Water · Moss & stone"),
  "wl-ocean-waves": make("ocean", "Ocean · Rolling surf"),
  "wl-fireplace": make("fire", "Fire · Quiet warmth"),
  "wl-waterfall-valley": make("waterfall", "Water · Valley falls"),
  "wl-rain-roof": make("roof-rain", "Rain · Sheltered retreat"),
  "wl-forest-storm": make("rainforest", "Rain · Deep forest"),
  "wl-lake-shore": make("lake", "Water · Quiet shore"),
  "wl-tone-dream-drift": make("underwater", "Dream drift · Tone bed"),
  "wl-tone-calm-focus": make("lake", "Calm focus · Tone bed"),
  "wl-tone-432": make("dusk", "Harmonic drone · Tone bed"),
  "wl-tone-528": make("woodland", "Tone pad · Tone bed"),
  "wl-tone-om": make("fire", "Om drone · Tone bed"),
  "wl-tone-deep-rest": make("night", "Deep rest · Tone bed"),
  "wl-night-piano": make("night", "Solo piano · Night sky"),
  "wl-evening-strings": make("dusk", "Strings · Evening light"),
  "wl-deep-forest": make("woodland", "Forest · Morning air"),
  "wl-gentle-shore": make("ocean", "Ocean · Steady waves"),
  "wl-ocean-dusk": make("dusk", "Ocean · Golden hour"),
  "wl-underwater-calm": make("underwater", "Water · Submerged light"),
};
export function natureMedia(id: string): NatureMedia | undefined { return mediaBySession[id]; }
/** Two overlapping playheads tied to the session clock. No unrelated video loop. */
export function mediaTimeline(seconds: number, duration: number, overlap = 1.5) {
  const crossfade = Math.min(overlap, duration / 4);
  const period = Math.max(1,duration-crossfade);
  const cycle = Math.floor(Math.max(0,seconds)/period);
  const phase = Math.max(0,seconds)%period;
  const blend = cycle === 0 ? 1 : Math.min(1,phase/crossfade);
  const active = cycle%2;
  const positions = active === 0 ? [phase,period+phase] : [period+phase,phase];
  return { positions, active, blend, period };
}
