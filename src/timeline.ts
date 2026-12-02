import beats from './beats.json';

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

const LEAD_SECONDS = 0.4;
const GAP_SECONDS = 0.3;
const TAIL_SECONDS = 1.6;

export type BeatTiming = {
  index: number;
  text: string;
  file: string;
  start: number; // first frame of the beat
  frames: number; // beat length including the pause after it
  audioFrames: number; // length of the narration clip
};

export type Manifest = {durations: number[]} | null;

// Used only when no voiceover exists yet (silent preview).
const guessSeconds = (text: string) =>
  Math.max(1.8, text.split(/\s+/).length * 0.42 + 0.5);

export const buildTimeline = (manifest: Manifest) => {
  let cursor = Math.round(LEAD_SECONDS * FPS);
  const timeline: BeatTiming[] = beats.map((beat, index) => {
    const seconds = manifest?.durations?.[index] ?? guessSeconds(beat.text);
    const audioFrames = Math.ceil(seconds * FPS);
    const frames = audioFrames + Math.round(GAP_SECONDS * FPS);
    const item: BeatTiming = {
      index,
      text: beat.text,
      file: `beat-${String(index + 1).padStart(2, '0')}.mp3`,
      start: cursor,
      frames,
      audioFrames,
    };
    cursor += frames;
    return item;
  });
  return {timeline, totalFrames: cursor + Math.round(TAIL_SECONDS * FPS)};
};
