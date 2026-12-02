import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import type {BeatTiming} from './timeline';

const SERIF = 'Georgia, "Times New Roman", serif';
const INK = '#eaf1f8';
const AMBER = '#f2b441';

export const Overlays: React.FC<{timeline: BeatTiming[]}> = ({timeline}) => {
  const frame = useCurrentFrame();
  const beat = timeline.find((b) => frame >= b.start && frame < b.start + b.frames);
  const idx = beat?.index ?? -1;
  const local = beat ? frame - beat.start : 0;
  const fadeIn = interpolate(local, [0, 10], [0, 1], {extrapolateRight: 'clamp'});

  const counter =
    idx === 7 && beat
      ? Math.round(
          interpolate(local, [0, beat.frames * 0.9], [0, 3_000_000], {
            extrapolateRight: 'clamp',
            easing: Easing.out(Easing.cubic),
          }),
        )
      : 0;

  return (
    <AbsoluteFill style={{fontFamily: SERIF, color: INK, pointerEvents: 'none'}}>
      {/* journal header */}
      <div style={{position: 'absolute', top: 90, left: 70, right: 70}}>
        <div style={{fontSize: 26, letterSpacing: 6, opacity: 0.8}}>
          FIELD NOTES · OVERHEAD LINES
        </div>
        <div style={{height: 2, background: INK, opacity: 0.35, marginTop: 14}} />
      </div>

      {idx === 6 && (
        <div
          style={{
            position: 'absolute',
            top: 230,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: fadeIn,
          }}
        >
          <span
            style={{
              border: `2px solid ${AMBER}`,
              color: AMBER,
              padding: '10px 26px',
              fontSize: 34,
              letterSpacing: 5,
            }}
          >
            REAL SCALE
          </span>
        </div>
      )}

      {idx === 7 && (
        <div style={{position: 'absolute', top: 300, left: 0, right: 0, textAlign: 'center'}}>
          <div style={{fontSize: 110, fontWeight: 700, color: AMBER}}>
            {counter.toLocaleString('en-US')}
            {counter >= 3_000_000 ? '+' : ''}
          </div>
          <div style={{fontSize: 34, letterSpacing: 4, opacity: 0.85}}>VIBRATION CYCLES</div>
        </div>
      )}

      {idx === 11 && (
        <div
          style={{
            position: 'absolute',
            top: 330,
            left: 0,
            right: 0,
            textAlign: 'center',
            fontSize: 260,
            color: AMBER,
            opacity: 0.55 + 0.3 * Math.sin(frame / 6),
          }}
        >
          ?
        </div>
      )}

      {idx === 16 && (
        <div
          style={{
            position: 'absolute',
            top: 300,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: fadeIn,
          }}
        >
          <div style={{fontSize: 84, fontWeight: 700, color: AMBER}}>Stockbridge damper</div>
          <div style={{fontSize: 34, opacity: 0.85, marginTop: 8}}>George Stockbridge · 1920s</div>
        </div>
      )}

      {/* caption */}
      {beat && (
        <div
          style={{
            position: 'absolute',
            left: 60,
            right: 60,
            bottom: 200,
            padding: '28px 34px',
            background: 'rgba(8,16,28,0.62)',
            borderLeft: `6px solid ${AMBER}`,
            fontSize: 54,
            lineHeight: 1.25,
            opacity: fadeIn,
            transform: `translateY(${(1 - fadeIn) * 14}px)`,
          }}
        >
          {beat.text}
        </div>
      )}
    </AbsoluteFill>
  );
};
