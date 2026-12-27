// The sections under the player's controls: the song's video, its artist, and the people credited on it.
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { type Artist, type Track, type Video } from "@/lib/scooobi/catalog";
import { toggleFollowArtist } from "@/lib/scooobi/follow";
import { canWatchVideos, compactNumber, formatTime, mergeCredits } from "@/lib/scooobi/format";
import { useSession } from "@/lib/scooobi/session";
import { useThemeColors } from "@/lib/theme";

import { Cover } from "./Cover";
import { Icon } from "./Icon";
import { T } from "./T";
import { Verified } from "./Verified";

type ExpoVideo = typeof import("expo-video");
// A phone build made before video was added has no video module; loading it there would close the app.
const videoAvailable = Platform.OS === "web" || requireOptionalNativeModule("ExpoVideo") != null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const video: ExpoVideo | null = videoAvailable ? (require("expo-video") as ExpoVideo) : null;

/** The video playing silently on a loop, mixed with the song so the music carries on. */
function Loop({ lib, src }: { lib: ExpoVideo; src: string }) {
  const player = lib.useVideoPlayer(src, (created) => {
    created.muted = true;
    created.loop = true;
    created.audioMixingMode = "mixWithOthers";
    created.play();
  });
  const { VideoView } = lib;
  return <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls={false} contentFit="cover" />;
}

/** Leaves the player, then opens a screen from the main stack. */
function leaveTo(href: string) {
  router.back();
  router.push(href as never);
}

/** The song's music video: a silent moving preview for listeners whose plan plays video, the still picture for everyone else. */
export function VideoPreviewCard({ item, onPress }: { item: Video; onPress: () => void }) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const allowed = useSession((s) => canWatchVideos(s.account));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Watch the video for ${item.title}`}
      className="mx-inset mt-group overflow-hidden rounded-card bg-card active:opacity-80"
      style={{ aspectRatio: 16 / 9 }}
    >
      {item.cover ? <Image source={{ uri: item.cover }} contentFit="cover" style={StyleSheet.absoluteFill} /> : undefined}
      {video && allowed && !still ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Loop key={item.id} lib={video} src={item.src} />
        </View>
      ) : undefined}
      <LinearGradient colors={["transparent", c.background]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
      <View className="flex-1 justify-between p-inset">
        <T weight="bold" className="text-[15px]">Music video</T>
        <View className="flex-row items-center gap-item">
          <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-foreground">
            <Icon name="play.fill" size={22} color={c.background} />
          </View>
          <View className="flex-1">
            <T weight="bold" numberOfLines={1} className="text-[16px]">Switch to video</T>
            <T numberOfLines={1} className="text-[13px] text-foreground/75">{item.artist} · {formatTime(item.duration)}</T>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** About the artist: the photo, who they are, how many people listen, and a way to follow them. */
export function ArtistCard({ artist }: { artist: Artist }) {
  const c = useThemeColors();
  const toast = useToast();
  const open = () => leaveTo(`/artist/${artist.id}`);
  const photo = artist.banner ?? artist.image;
  const audience = artist.monthlyListeners > 0
    ? `${compactNumber(artist.monthlyListeners)} monthly listeners`
    : artist.followers > 0 ? `${compactNumber(artist.followers)} followers` : "Artist";
  return (
    <View className="mx-inset mt-group overflow-hidden rounded-card bg-card">
      {photo ? (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Go to ${artist.name}`} className="active:opacity-80" style={{ aspectRatio: 16 / 10, backgroundColor: artist.color }}>
          <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} />
          <LinearGradient colors={[c.background, "transparent"]} locations={[0, 0.6]} style={[StyleSheet.absoluteFill, { opacity: 0.7 }]} />
          <T weight="bold" className="p-inset text-[15px]">About the artist</T>
        </Pressable>
      ) : (
        <T weight="bold" className="px-inset pt-inset text-[15px]">About the artist</T>
      )}
      <View className="flex-row items-center gap-item px-inset pt-inset">
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Go to ${artist.name}`} className="min-h-[56px] flex-1 flex-row items-center gap-item active:opacity-60">
          {photo ? undefined : <Cover src={artist.image} color={artist.color} size={56} round />}
          <View className="flex-1">
            <View className="flex-row items-center gap-[6px]">
              <T weight="black" numberOfLines={1} className="shrink text-[20px] leading-[26px]">{artist.name}</T>
              {artist.verified ? <Verified size={18} /> : undefined}
            </View>
            <T numberOfLines={1} className="text-[13px] text-muted-foreground">{audience}</T>
          </View>
        </Pressable>
        <Pressable
          onPress={() => {
            if (toggleFollowArtist(artist, (message) => toast.show({ message }))) tick();
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: artist.isFollowing }}
          accessibilityLabel={artist.isFollowing ? `Stop following ${artist.name}` : `Follow ${artist.name}`}
          className={artist.isFollowing ? "min-h-[44px] min-w-[96px] items-center justify-center rounded-full border border-primary px-inset active:opacity-60" : "min-h-[44px] min-w-[96px] items-center justify-center rounded-full border border-foreground/60 px-inset active:opacity-60"}
        >
          <T weight="bold" className={artist.isFollowing ? "text-[14px] text-primary" : "text-[14px]"}>{artist.isFollowing ? "Following" : "Follow"}</T>
        </Pressable>
      </View>
      {artist.bio ? (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Read more about ${artist.name}`} className="px-inset pb-inset pt-stack active:opacity-60">
          <T numberOfLines={3} className="text-[14px] leading-[20px] text-muted-foreground">{artist.bio}</T>
        </Pressable>
      ) : (
        <View className="pb-inset" />
      )}
    </View>
  );
}

/** Everyone credited on the song, each with what they did. */
export function CreditsCard({ track }: { track: Track }) {
  const people = mergeCredits(track.artist, track.credits);
  return (
    <View className="mx-inset mt-group rounded-card bg-card p-inset">
      <T weight="bold" className="pb-stack text-[15px]">Credits</T>
      {people.map((person) => (
        <View key={person.name} className="py-stack">
          <T weight="medium" className="text-[16px]">{person.name}</T>
          <T className="pt-[2px] text-[13px] text-muted-foreground">{person.roles.join(" · ")}</T>
        </View>
      ))}
      {track.releaseDate ? <T className="pt-stack text-[12px] text-muted-foreground">Released {track.releaseDate.slice(0, 4)} · {track.album}</T> : undefined}
    </View>
  );
}
