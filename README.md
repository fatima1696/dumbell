# Power line dumbbells: Remotion + Three.js

Vertical 1080x1920, 30 fps, about 45 seconds. The video length follows the narration.

## Run on GitHub
1. Push this folder to a repo.
2. Settings > Secrets and variables > Actions:
   - Secret `ELEVENLABS_API_KEY`
   - Variable `ELEVENLABS_VOICE_ID` (your chosen voice)
   - Optional variables: `ELEVENLABS_MODEL`, `ELEVENLABS_STABILITY`, `ELEVENLABS_SIMILARITY`, `ELEVENLABS_STYLE`, `ELEVENLABS_SPEED` (see `.env.example`)
3. Actions > Render video > Run workflow. Download `powerline-video` from the run.

No API key? It still renders, silent, with guessed timing.

## Run locally
```
npm install
cp .env.example .env   # fill in, then: export $(cat .env | xargs)
npm run voice
npm run dev            # preview in Remotion Studio
npm run render
```

## Edit
- Words: `src/beats.json` (re-run the voice step; unchanged lines are reused, so no credits are wasted).
- Camera and animation per line: the `KEYS` list in `src/Scene3D.tsx` (one row per line).
- To avoid re-paying for narration on every GitHub run, run `npm run voice` once locally and commit `public/audio/`.
