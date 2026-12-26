import { requireOptionalNativeModule } from "expo";
import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { Platform } from "react-native";

type ExpoVideo = typeof import("expo-video");
// A phone build made before video was added has no video module; loading it there would close the app.
export const videoAvailable = Platform.OS === "web" || requireOptionalNativeModule("ExpoVideo") != null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const lib: ExpoVideo | null = videoAvailable ? (require("expo-video") as ExpoVideo) : null;

export type VideoHandle = { seek: (seconds: number) => void; replay: () => void; fullscreen: () => void };

type Props = {
  src: string;
  /** The video follows this: true plays, false pauses. */
  playing: boolean;
  /** Seconds to start from, such as where the song had reached. */
  startAt?: number;
  muted?: boolean;
  rate?: number;
  handle?: RefObject<VideoHandle | null>;
  onTime: (position: number, duration: number) => void;
  onEnd?: () => void;
};

function Surface({ video, src, playing, startAt = 0, muted = false, rate = 1, handle, onTime, onEnd }: Props & { video: ExpoVideo }) {
  const player = video.useVideoPlayer(src, (created) => {
    created.timeUpdateEventInterval = 0.5;
  });
  const { VideoView } = video;
  const view = useRef<InstanceType<ExpoVideo["VideoView"]>>(null);
  // The system's own controls take over while the video fills the screen.
  const [full, setFull] = useState(false);
  const latest = useRef({ onTime, onEnd, startAt });
  useEffect(() => {
    latest.current = { onTime, onEnd, startAt };
  });

  useEffect(() => {
    let started = false;
    const subscriptions = [
      player.addListener("statusChange", ({ status }) => {
        if (status !== "readyToPlay" || started) return;
        started = true;
        if (latest.current.startAt > 1) player.currentTime = latest.current.startAt;
      }),
      player.addListener("timeUpdate", ({ currentTime }) => latest.current.onTime(currentTime, player.duration)),
      player.addListener("playToEnd", () => latest.current.onEnd?.()),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [player]);
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);
  useEffect(() => {
    player.playbackRate = rate;
  }, [player, rate]);
  useImperativeHandle(
    handle,
    () => ({
      seek: (seconds) => {
        player.currentTime = seconds;
      },
      replay: () => {
        player.currentTime = 0;
        player.play();
      },
      fullscreen: () => void view.current?.enterFullscreen().catch(() => undefined),
    }),
    [player],
  );

  return (
    <VideoView
      ref={view}
      player={player}
      style={{ width: "100%", height: "100%", backgroundColor: "black" }}
      nativeControls={full}
      fullscreenOptions={{ enable: true }}
      onFullscreenEnter={() => setFull(true)}
      onFullscreenExit={() => setFull(false)}
      contentFit="contain"
    />
  );
}

/** The moving picture of a video, without controls: the screen around it draws those and drives it through its props. */
export function VideoStage(props: Props) {
  return lib ? <Surface video={lib} {...props} /> : null;
}
