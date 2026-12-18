/**
 * How sound is used in professional care for each condition, in plain language, and what to
 * ask. Descriptions only: these are not approved claims or playable protocols.
 */
export interface ClinicalPathway {
  /** Short label for the page header. */
  modality: string;
  candidateId?: string;
  /** One or two sentences on how professionals use sound, and what that means for listening here. */
  boundary: string;
  questions: string[];
}

export const clinicalPathways: Record<string, ClinicalPathway> = {
  tinnitus: {
    modality: "Sound enrichment",
    candidateId: "PR-B-TINNITUS-ENRICHMENT-CANDIDATE",
    boundary: "Audiologists often add soft, steady background sound so tinnitus stands out less. They set the sound and volume after a hearing test, so start with that if you haven't had one.",
    questions: ["Would background sound help me, based on my hearing test?", "What kind of sound, and how loud, should I use?", "How long should I listen each day?"],
  },
  "parkinson-gait": {
    modality: "Rhythmic cueing with a physiotherapist",
    candidateId: "PR-C-PD-CUEING-CANDIDATE",
    boundary: "Physiotherapists use a steady beat to help people walk more evenly. The tempo is set from how you walk now, and practice is supervised, so it isn't something to try alone.",
    questions: ["Could rhythmic cueing be part of my physiotherapy?", "What tempo should I practise with?", "Do I need someone with me when I practise?"],
  },
  "sleep-difficulty": {
    modality: "Steady background sound",
    boundary: "Many people sleep with steady sound to cover noises that wake them. Studies are mixed, and sleep problems lasting more than a few weeks are worth raising with a doctor.",
    questions: ["Should my sleep problem be checked before I try sound?", "Could sound at night disturb my sleep or my partner's?", "What changes mean I should get advice?"],
  },
  "stress-anxiety": {
    modality: "Music and nature sound",
    boundary: "Music is used to ease stress before medical procedures and in therapy. Listening here can be a calm moment in your day; it isn't a treatment for anxiety.",
    questions: ["Would a music-based approach fit my care?", "Is listening on my own a good idea alongside my current care?", "How will we know if it's helping?"],
  },
  pain: {
    modality: "Music alongside pain care",
    boundary: "Most studies looked at music around surgery, alongside usual pain relief. They don't show that music treats long-term pain.",
    questions: ["Does the research fit my kind of pain?", "Can I use music alongside my current treatment?", "What should I listen to, and for how long?"],
  },
  "sound-sensitivity": {
    modality: "Guidance from a hearing professional",
    boundary: "If everyday sound feels too loud, a hearing professional can plan a gradual approach with you. Keep listening here quiet and stop if anything feels uncomfortable.",
    questions: ["Should a hearing professional assess my sensitivity?", "Which sounds or volumes should I avoid?", "What would a gradual plan look like?"],
  },
  "low-mood": {
    modality: "Music therapy",
    boundary: "Music therapy is led by a trained therapist and is different from listening to recordings. Music here can be a gentle part of your day, alongside your usual support.",
    questions: ["Could a music therapist help me?", "How would it fit with my current support?", "What goals would we work towards?"],
  },
  attention: {
    modality: "Steady background sound",
    boundary: "Some people focus better with steady sound and others find it distracting. Research hasn't shown a benefit for attention conditions, so go with what works for you.",
    questions: ["Is there something about my focus that should be assessed?", "Does background sound help me or get in the way?", "Does the research apply to someone like me?"],
  },
  "dementia-music": {
    modality: "Familiar music shared with a caregiver",
    boundary: "Care teams use familiar music, chosen with the person and shared with a caregiver. It is not the same as leaving music playing in the background.",
    questions: ["Who should help choose and guide the music?", "What signs of discomfort should we watch for?", "How long should each session be?"],
  },
};
