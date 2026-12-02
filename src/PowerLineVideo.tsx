import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {Scene3D} from './Scene3D';
import {Overlays} from './Overlays';
import type {BeatTiming} from './timeline';

export type VideoProps = {
  timeline: BeatTiming[];
  hasVoice: boolean;
};

export const PowerLineVideo: React.FC<VideoProps> = ({timeline, hasVoice}) => {
  return (
    <AbsoluteFill style={{backgroundColor: '#0b1626'}}>
      <Scene3D timeline={timeline} />
      <Overlays timeline={timeline} />
      {hasVoice &&
        timeline.map((beat) => (
          <Sequence
            key={beat.index}
            from={beat.start}
            durationInFrames={beat.audioFrames + 6}
          >
            <Audio src={staticFile(`audio/${beat.file}`)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
