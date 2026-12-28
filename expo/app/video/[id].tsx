import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover } from "@/components/scooobi/Cover";
import { Empty } from "@/components/scooobi/Empty";
import { Icon } from "@/components/scooobi/Icon";
import { SeekBar } from "@/components/scooobi/SeekBar";
import { T } from "@/components/scooobi/T";
import { VideoStage, videoAvailable, type VideoHandle } from "@/components/scooobi/VideoStage";
import { useToast } from "@/components/ui/Toast";
import { impact, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { recordVideoPlay } from "@/lib/scooobi/api";
import { SITE_URL } from "@/lib/scooobi/brand";
import { useCatalog, type Video } from "@/lib/scooobi/catalog";
import { toggleFollowArtist } from "@/lib/scooobi/follow";
import { canWatchVideos, formatTime } from "@/lib/scooobi/format";
import { useScreenPadding } from "@/lib/scooobi/insets";
import { usePlayer } from "@/lib/scooobi/player";
import { useSession } from "@/lib/scooobi/session";
import { useThemeColors } from "@/lib/theme";

const RATES = [1, 1.25, 1.5, 2, 0.75];

/** The video with its own controls: tap the picture to show them; they step aside again while it plays. */
function Player({ item, onListen }: { item: Video; onListen?: (position: number) => void }) {
  const c = useThemeColors();
  const handle = useRef<VideoHandle>(null);
  const [playing, setPlaying] = useState(true);
  const [shown, setShown] = useState(true);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(0);
  const [time, setTime] = useState({ position: 0, duration: item.duration });

  useEffect(() => {
    if (!shown || !playing) return;
    const timer = setTimeout(() => setShown(false), 3500);
    return () => clearTimeout(timer);
  }, [shown, playing, time.position > 0, muted, rate]);

  const seek = (seconds: number) => {
    const to = Math.max(0, Math.min(time.duration || item.duration, seconds));
    setEnded(false);
    setTime((t) => ({ ...t, position: to }));
    handle.current?.seek(to);
  };
  const small = "h-[44px] min-w-[44px] items-center justify-center active:opacity-60";
  return (
    <View>
      <View className="w-full bg-background" style={{ aspectRatio: 16 / 9 }}>
        <VideoStage
          src={item.src}
          playing={playing}
          muted={muted}
          rate={RATES[rate]}
          handle={handle}
          onTime={(position, duration) => setTime({ position, duration: duration > 0 ? duration : item.duration })}
          onEnd={() => {
            setPlaying(false);
            setEnded(true);
            setShown(true);
          }}
        />
        <Pressable onPress={() => setShown((value) => !value)} accessibilityRole="button" accessibilityLabel={shown ? "Hide video controls" : "Show video controls"} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} />
        {shown ? (
          <View pointerEvents="box-none" className="bg-background/50" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "space-between" }}>
            <View pointerEvents="box-none" className="flex-row justify-end px-stack">
              <Pressable onPress={() => { tick(); setRate((value) => (value + 1) % RATES.length); }} accessibilityRole="button" accessibilityLabel={`Speed ${RATES[rate]} times`} className={small}>
                <T weight="bold" className="text-[14px]" style={{ fontVariant: ["tabular-nums"] }}>{RATES[rate]}×</T>
              </Pressable>
              <Pressable onPress={() => { tick(); setMuted((value) => !value); }} accessibilityRole="button" accessibilityLabel={muted ? "Turn sound on" : "Turn sound off"} className={small}>
                <Icon name={muted ? "speaker.slash.fill" : "speaker.wave.2.fill"} size={22} />
              </Pressable>
              <Pressable onPress={() => handle.current?.fullscreen()} accessibilityRole="button" accessibilityLabel="Full screen" className={small}>
                <Icon name="arrow.up.left.and.arrow.down.right" size={20} />
              </Pressable>
            </View>
            <View pointerEvents="box-none" className="flex-row items-center justify-center gap-group">
              <Pressable onPress={() => seek(time.position - 10)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" className="h-[48px] w-[48px] items-center justify-center active:opacity-60">
                <Icon name="gobackward.10" size={30} />
              </Pressable>
              <Pressable
                onPress={() => {
                  impact();
                  if (ended) {
                    setEnded(false);
                    setPlaying(true);
                    handle.current?.replay();
                  } else setPlaying((value) => !value);
                }}
                accessibilityRole="button"
                accessibilityLabel={ended ? "Play again" : playing ? "Pause" : "Play"}
                className="h-[60px] w-[60px] items-center justify-center rounded-full bg-foreground active:opacity-80"
              >
                <Icon name={ended ? "arrow.clockwise" : playing ? "pause.fill" : "play.fill"} size={30} color={c.background} />
              </Pressable>
              <Pressable onPress={() => seek(time.position + 10)} accessibilityRole="button" accessibilityLabel="Forward 10 seconds" className="h-[48px] w-[48px] items-center justify-center active:opacity-60">
                <Icon name="goforward.10" size={30} />
              </Pressable>
            </View>
            <View className="px-item pb-inline">
              <SeekBar position={time.position} duration={time.duration} onSeek={seek} />
            </View>
          </View>
        ) : undefined}
      </View>
      {onListen ? (
        <View accessibilityRole="tablist" className="mt-item flex-row self-center rounded-full bg-secondary p-[3px]">
          <Pressable
            onPress={() => {
              tick();
              setPlaying(false);
              onListen(time.position);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: false }}
            accessibilityLabel="Listen to the song"
            className="min-h-[44px] min-w-[108px] flex-row items-center justify-center gap-[6px] rounded-full px-inset active:opacity-70"
          >
            <Icon name="music.note" size={16} />
            <T weight="bold" className="text-[14px]">Song</T>
          </Pressable>
          <View accessibilityRole="tab" accessibilityState={{ selected: true }} className="min-h-[44px] min-w-[108px] flex-row items-center justify-center gap-[6px] rounded-full bg-foreground px-inset">
            <Icon name="video" size={16} color={c.background} />
            <T weight="bold" className="text-[14px] text-background">Video</T>
          </View>
        </View>
      ) : undefined}
    </View>
  );
}

/** One music video: it plays at the top, with more videos to watch next underneath. */
export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const pad = useScreenPadding(false);
  const videos = useCatalog((s) => s.videos);
  const loading = useCatalog((s) => s.status === "loading");
  const user = useSession((s) => s.user);
  const allowed = useSession((s) => canWatchVideos(s.account));
  const c = useThemeColors();
  const toast = useToast();
  const video = videoAvailable;
  const item = videos.find((v) => v.id === id);
  const canPlay = Boolean(item && allowed && video);
  // The same release as a song, when it has one: the switch under the video carries on in the audio player.
  const song = useCatalog((s) => s.tracks.find((t) => t.songId === id));
  const liked = usePlayer((s) => (song ? s.liked.includes(song.id) : false));
  const artist = useCatalog((s) => s.artists.find((a) => a.id === item?.artistId));

  useEffect(() => {
    if (!canPlay || !id) return;
    // The song stops for the video, and the backend hears about the play.
    usePlayer.getState().set({ playing: false, video: false });
    void recordVideoPlay(id).catch(() => undefined);
  }, [canPlay, id]);

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={videos.filter((v) => v.id !== id)}
        keyExtractor={(v) => v.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...readable, paddingTop: insets.top, paddingBottom: pad.bottom }}
        ListHeaderComponent={
          <View>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" className="min-h-[48px] min-w-[52px] items-center justify-center self-start active:opacity-60">
              <Icon name="chevron.left" size={26} />
            </Pressable>
            {!item ? (
              loading ? <View className="w-full bg-muted" style={{ aspectRatio: 16 / 9 }} /> : <Empty icon="film" title="Video not found" body="This video is no longer on Scooobi." action="Go back" onAction={() => router.back()} />
            ) : canPlay && video ? (
              <Player
                key={item.id}
                item={item}
                onListen={song ? (position) => {
                  const player = usePlayer.getState();
                  player.play(song.id);
                  player.seek(position);
                  router.replace("/player");
                } : undefined}
              />
            ) : (
              <View className="w-full items-center justify-center bg-card px-margin" style={{ aspectRatio: 16 / 9 }}>
                <Icon name="lock" size={32} />
                <T weight="bold" className="mt-stack text-center text-[16px]">{!video ? "Update Scooobi to watch videos" : user ? "Videos are not part of your plan" : "Log in to watch videos"}</T>
                <T className="mt-inline text-center text-[13px] text-muted-foreground">
                  {!video ? "This version of the app cannot play video." : "Music videos play on Scooobi plans that include video."}
                </T>
                {video && !user ? (
                  <Pressable onPress={() => router.push("/login")} accessibilityRole="button" className="mt-item min-h-[44px] items-center justify-center rounded-full bg-primary px-group active:opacity-80">
                    <T weight="bold" className="text-primary-foreground">Log in</T>
                  </Pressable>
                ) : undefined}
              </View>
            )}
            {item ? (
              <View className="px-inset pt-inset">
                <T weight="black" className="text-[22px] leading-[28px]">{item.title}</T>
                <View className="mt-stack flex-row items-center gap-item">
                  <Pressable onPress={() => router.push(`/artist/${item.artistId}`)} accessibilityRole="button" accessibilityLabel={`Go to ${item.artist}`} className="min-h-[48px] flex-1 flex-row items-center gap-item active:opacity-60">
                    <Cover src={artist?.image} color={item.color} size={40} round />
                    <View className="flex-1">
                      <T weight="bold" numberOfLines={1} className="text-[15px]">{item.artist}</T>
                      <T numberOfLines={1} className="text-[13px] text-muted-foreground">Music video</T>
                    </View>
                  </Pressable>
                  {artist ? (
                    <Pressable
                      onPress={() => {
                        if (toggleFollowArtist(artist, (message) => toast.show({ message }))) tick();
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: artist.isFollowing }}
                      className="min-h-[44px] min-w-[96px] items-center justify-center rounded-full border-hairline border-foreground/70 px-inset active:opacity-60"
                    >
                      <T weight="bold" className="text-[14px]">{artist.isFollowing ? "Following" : "Follow"}</T>
                    </Pressable>
                  ) : undefined}
                </View>
                <View className="mt-stack flex-row gap-stack">
                  {song ? (
                    <Pressable
                      onPress={() => {
                        tick();
                        const on = usePlayer.getState().toggleLike(song.id);
                        toast.show({ message: on ? "Added to Liked Songs" : "Removed from Liked Songs" });
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: liked }}
                      className="min-h-[44px] flex-row items-center gap-stack rounded-full bg-secondary px-inset active:opacity-60"
                    >
                      <Icon name={liked ? "heart.fill" : "heart"} size={18} color={liked ? c.primary : c.foreground} />
                      <T weight="bold" className="text-[14px]">{liked ? "Liked" : "Like"}</T>
                    </Pressable>
                  ) : undefined}
                  <Pressable
                    onPress={() => (song ? usePlayer.getState().set({ shareTrack: song.id, shareMode: "song" }) : void Share.share({ message: `Watch ${item.title} by ${item.artist} on Scooobi: ${SITE_URL}/artist/${item.artistId}` }).catch(() => undefined))}
                    accessibilityRole="button"
                    className="min-h-[44px] flex-row items-center gap-stack rounded-full bg-secondary px-inset active:opacity-60"
                  >
                    <Icon name="square.and.arrow.up" size={18} />
                    <T weight="bold" className="text-[14px]">Share</T>
                  </Pressable>
                </View>
              </View>
            ) : undefined}
            {videos.length > 1 ? <T weight="black" className="px-inset pb-stack pt-group text-[20px]">Up next</T> : undefined}
          </View>
        }
        renderItem={({ item: other }) => (
          <Pressable onPress={() => router.replace(`/video/${other.id}`)} accessibilityRole="button" accessibilityLabel={`Watch ${other.title} by ${other.artist}`} className="min-h-[76px] flex-row items-center gap-item px-inset py-stack active:opacity-60">
            <View className="overflow-hidden rounded-[6px]" style={{ width: 112, height: 63 }}>
              <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} className="justify-center">
                <Cover src={other.cover} color={other.color} size={112} radius={0} />
              </View>
            </View>
            <View className="flex-1">
              <T weight="bold" numberOfLines={2} className="text-[15px]">{other.title}</T>
              <T numberOfLines={1} className="text-[13px] text-muted-foreground">{other.artist} · {formatTime(other.duration)}</T>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
