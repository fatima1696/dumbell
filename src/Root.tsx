import React from 'react';
import {Composition, staticFile} from 'remotion';
import {PowerLineVideo, VideoProps} from './PowerLineVideo';
import {FPS, HEIGHT, WIDTH, buildTimeline, Manifest} from './timeline';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="PowerLines"
      component={PowerLineVideo}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={900}
      defaultProps={
        {timeline: buildTimeline(null).timeline, hasVoice: false} satisfies VideoProps
      }
      calculateMetadata={async () => {
        // Video length follows the real length of each narration clip.
        let manifest: Manifest = null;
        try {
          const res = await fetch(staticFile('audio/manifest.json'));
          if (res.ok) manifest = await res.json();
        } catch {
          manifest = null;
        }
        const {timeline, totalFrames} = buildTimeline(manifest);
        return {
          durationInFrames: totalFrames,
          props: {timeline, hasVoice: manifest !== null},
        };
      }}
    />
  );
};
