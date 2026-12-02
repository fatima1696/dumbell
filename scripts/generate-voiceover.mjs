// Generates one narration clip per beat with ElevenLabs and writes
// public/audio/manifest.json (clip lengths) so the video follows the voice.
//
// Usage:  node scripts/generate-voiceover.mjs [--force]
// Needs:  ELEVENLABS_API_KEY (and ideally ELEVENLABS_VOICE_ID)
// No key: exits quietly and the video renders silent.

import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const beats = JSON.parse(await readFile(path.join(root, 'src/beats.json'), 'utf8'));
const outDir = path.join(root, 'public/audio');
const manifestPath = path.join(outDir, 'manifest.json');
const force = process.argv.includes('--force');

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.log('No ELEVENLABS_API_KEY set. Skipping voiceover; video will render silent.');
  process.exit(0);
}

const voiceId = process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb';
const model = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const voice_settings = {
  stability: num(process.env.ELEVENLABS_STABILITY, 0.4),
  similarity_boost: num(process.env.ELEVENLABS_SIMILARITY, 0.8),
  style: num(process.env.ELEVENLABS_STYLE, 0.35),
  use_speaker_boost: true,
  speed: num(process.env.ELEVENLABS_SPEED, 0.96),
};

// mp3_44100_128 is constant bitrate (128 kbps): seconds = bytes * 8 / 128000
const BITRATE = 128000;
const isV3 = model.includes('v3');

await mkdir(outDir, {recursive: true});

let old = {durations: [], hashes: []};
if (existsSync(manifestPath) && !force) {
  try {
    old = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch {
    /* start fresh */
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const durations = [];
const hashes = [];

for (let i = 0; i < beats.length; i++) {
  const text = beats[i].text;
  const file = path.join(outDir, `beat-${String(i + 1).padStart(2, '0')}.mp3`);
  const hash = createHash('sha1')
    .update(JSON.stringify({text, voiceId, model, voice_settings}))
    .digest('hex');

  if (!force && existsSync(file) && old.hashes?.[i] === hash && old.durations?.[i]) {
    console.log(`beat ${i + 1}: unchanged, reusing`);
    durations.push(old.durations[i]);
    hashes.push(hash);
    continue;
  }

  const body = {text, model_id: model, voice_settings};
  if (!isV3) {
    // Neighbouring lines help the voice keep one continuous, natural delivery.
    if (beats[i - 1]) body.previous_text = beats[i - 1].text;
    if (beats[i + 1]) body.next_text = beats[i + 1].text;
  }

  let audio;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg'},
        body: JSON.stringify(body),
      },
    );
    if (res.ok) {
      audio = Buffer.from(await res.arrayBuffer());
      break;
    }
    const msg = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      console.log(`beat ${i + 1}: HTTP ${res.status}, retrying...`);
      await sleep(1500 * attempt);
      continue;
    }
    console.error(`beat ${i + 1} failed: HTTP ${res.status} ${msg}`);
    process.exit(1);
  }

  await writeFile(file, audio);
  const {size} = await stat(file);
  const seconds = (size * 8) / BITRATE;
  durations.push(Number(seconds.toFixed(3)));
  hashes.push(hash);
  console.log(`beat ${i + 1}: ${seconds.toFixed(2)}s`);
}

await writeFile(manifestPath, JSON.stringify({voiceId, model, durations, hashes}, null, 2));
console.log(`Done. Total narration: ${durations.reduce((a, b) => a + b, 0).toFixed(1)}s`);
