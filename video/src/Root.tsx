import { Composition } from "remotion";
import { Elfworks, DURATION, FPS } from "./Elfworks";

export const RemotionRoot: React.FC = () => {
  return <Composition id="Elfworks" component={Elfworks} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />;
};
