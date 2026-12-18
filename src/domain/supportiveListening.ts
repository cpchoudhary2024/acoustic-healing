/**
 * Listening suggestions for each condition page: library sounds people commonly choose, and
 * original scores. Comfort choices based on sound character, not treatment recommendations.
 */
export const ORIGINAL_SCORE_IDS = ["velvet-horizon", "quiet-piano", "floating-garden", "soft-amber", "still-blue", "distant-lanterns", "open-window", "evening-cello"].map((id) => `wl-original-${id}`);

export interface SupportiveCollection {
  /** Library sounds commonly chosen for this concern. */
  sounds: string[];
  /** Why these sounds, in one or two sentences. */
  soundsNote: string;
  /** Original scores. */
  ids: string[];
  description: string;
  useNote?: string;
}

const score = (id: string) => `wl-original-${id}`;

export const supportiveCollections: Record<string, SupportiveCollection> = {
  tinnitus: {
    sounds: ["wl-steady-cover", "wl-pink-noise", "wl-calm-rain", "wl-gentle-shore", "wl-stream-stones"],
    soundsNote: "Soft, steady sound gives your hearing something else to rest on. Audiologists often suggest keeping it just below your tinnitus, so you still hear both.",
    ids: [score("soft-amber"), score("velvet-horizon"), score("open-window")],
    description: "Warm, sustained music with sparse melody: soft enough to sit beside, steady enough to settle into.",
  },
  "sleep-difficulty": {
    sounds: ["wl-brown-noise", "wl-pink-noise", "wl-rain-roof", "wl-calm-rain", "wl-night-piano"],
    soundsNote: "Steady sound covers the noises that wake people, like traffic or a partner's snoring. Turn on “Fade as I fall asleep” so it softens as you drift off.",
    ids: [score("velvet-horizon"), score("evening-cello"), score("soft-amber")],
    description: "Low-register scores with no percussion, made for winding down. Silence is always an option too.",
  },
  "stress-anxiety": {
    sounds: ["wl-forest-stream-birds", "wl-woodland-birdsong", "wl-gentle-shore", "wl-quiet-classical"],
    soundsNote: "Nature sound and slow music are what most of the stress studies we're reviewing used. Pair one with slow breathing for a few minutes.",
    ids: [score("quiet-piano"), score("floating-garden"), score("still-blue"), score("open-window")],
    description: "Rounded piano notes, spacious chords and soft plucked textures, for slowing down.",
  },
  pain: {
    sounds: ["wl-quiet-classical", "wl-evening-strings", "wl-night-piano"],
    soundsNote: "Most studies around surgery let people choose calm music they liked, so start with whichever feels right.",
    ids: [score("evening-cello"), score("soft-amber"), score("quiet-piano")],
    description: "Warm, unhurried music to keep you company alongside your usual care.",
  },
  "sound-sensitivity": {
    sounds: ["wl-lake-shore", "wl-wind-trees", "wl-gentle-shore"],
    soundsNote: "Soft, even sounds with nothing sudden or sharp. Keep the volume low.",
    ids: [score("soft-amber"), score("velvet-horizon"), score("evening-cello")],
    description: "Dark, restrained timbres with nothing sudden and no percussion.",
    useNote: "Start quietly. If sound feels uncomfortable, stop rather than pushing through.",
  },
  "parkinson-gait": {
    sounds: ["wl-quiet-classical", "wl-lake-shore"],
    soundsNote: "Unhurried sound for resting between activity.",
    ids: [score("evening-cello"), score("quiet-piano"), score("still-blue")],
    description: "Calm music for resting comfortably between activity.",
    useNote: "Listen while seated or resting. Do not use these tracks to pace walking or rehabilitation exercises.",
  },
  "low-mood": {
    sounds: ["wl-woodland-birdsong", "wl-deep-forest", "wl-quiet-classical", "wl-evening-strings"],
    soundsNote: "Birdsong and gentle music for a quieter moment in the day.",
    ids: [score("open-window"), score("floating-garden"), score("quiet-piano")],
    description: "Airy harmony and gentle melody for quiet personal listening.",
  },
  attention: {
    sounds: ["wl-brown-noise", "wl-pink-noise", "wl-steady-cover", "wl-rain-forest-leaves"],
    soundsNote: "Steady sound with no words or melody is the least distracting. Some people focus better in silence, so try both.",
    ids: [score("velvet-horizon"), score("soft-amber"), score("open-window")],
    description: "Mostly sustained textures with little melody, so they stay in the background.",
  },
  "dementia-music": {
    sounds: ["wl-night-piano", "wl-evening-strings", "wl-quiet-classical"],
    soundsNote: "Well-known pieces such as Clair de lune. Music the person has loved for years usually means the most, so try their own favourites too.",
    ids: [score("quiet-piano"), score("evening-cello"), score("distant-lanterns")],
    description: "Gentle original melodies to explore together with a caregiver.",
    useNote: "A caregiver can help choose or stop a track based on the listener’s preferences and signs of discomfort.",
  },
};
