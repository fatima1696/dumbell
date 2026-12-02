import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// Local machines with a GPU: angle. GitHub Actions has no GPU, so the
// workflow passes --gl=swangle on the command line, which overrides this.
Config.setChromiumOpenGlRenderer('angle');
