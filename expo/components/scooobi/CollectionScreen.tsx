import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Image } from "expo-image";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { impact, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { likedGradient } from "@/lib/scooobi/brand";
import { type Track } from "@/lib/scooobi/catalog";
import { formatTotal } from "@/lib/scooobi/format";
import { useScreenPadding } from "@/lib/scooobi/insets";
import { usePlayer } from "@/lib/scooobi/player";
import { useThemeColors } from "@/lib/theme";

import { Icon } from "./Icon";
import { T } from "./T";
import { TrackRow } from "./TrackRow";

/** The artwork never grows taller than this on a wide screen. */
const HERO_MAX = 440;

type Props = {
  title: string;
  kind: string;
  detail?: string;
  color: string;
  image?: string;
  round?: boolean;
  liked?: boolean;
  tracks: Track[];
  ranked?: boolean;
  loading?: boolean;
  empty: string;
  /** Extra control beside the play button, such as Follow. */
  action?: ReactNode;
  footer?: ReactNode;
};

/**
 * An album, playlist, station, chart or mix: the artwork fills the top of the screen edge to edge, as on an
 * artist's page, slides away under the list as it scrolls, and the title settles into the bar at the top.
 * Play and shuffle start the whole list.
 */
export function CollectionScreen({ title, kind, detail, color, image, round, liked, tracks, ranked, loading, empty, action, footer }: Props) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const pad = useScreenPadding(false);
  const ids = tracks.map((t) => t.id);
  const playingHere = usePlayer((s) => s.playing && ids.includes(s.current));
  const shuffle = usePlayer((s) => s.shuffle);
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.value = event.contentOffset.y;
  });
  const { width } = useWindowDimensions();
  const hero = Math.min(width, HERO_MAX);
  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scroll.value, [-200, 0], [1.5, 1], "clamp") }, { translateY: interpolate(scroll.value, [0, hero], [0, hero * 0.35], "clamp") }],
    opacity: interpolate(scroll.value, [0, hero - 80], [1, 0.25], "clamp"),
  }));
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(scroll.value, [hero - 140, hero - 70], [0, 1], "clamp") }));
  const total = tracks.reduce((sum, t) => sum + t.duration, 0);
  const start = () => {
    impact();
    const player = usePlayer.getState();
    if (ids.includes(player.current)) player.toggle();
    else player.playList(ids, player.shuffle);
  };

  return (
    <View className="flex-1 bg-background">
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 0, height: hero, backgroundColor: color, alignItems: "center", justifyContent: "center" }, heroStyle]}>
        {liked ? (
          <LinearGradient colors={likedGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <Icon name="heart.fill" size={120} />
          </LinearGradient>
        ) : image ? (
          <Image source={{ uri: image }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} />
        ) : (
          <Icon name="music.note" size={96} color={c.mutedForeground} />
        )}
      </Animated.View>
      <Animated.FlatList
        data={tracks}
        keyExtractor={(track) => track.id}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: pad.bottom }}
        ListHeaderComponent={
          <View>
            <View style={{ height: hero, justifyContent: "flex-end" }}>
              <LinearGradient colors={["transparent", "rgba(0,0,0,0.55)", c.background]} locations={[0, 0.6, 1]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: hero * 0.6 }} />
              <View style={readable} className="px-inset pb-stack">
                <T weight="black" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} className="text-[36px] leading-[42px]">{title}</T>
              </View>
            </View>
            <View className="bg-background">
            <View style={readable} className="px-inset">

              <T className="text-[13px] text-muted-foreground">{kind}</T>
              {detail ? <T className="mt-stack text-[14px] leading-[20px] text-muted-foreground">{detail}</T> : undefined}
              {tracks.length ? (
                <T className="mt-stack text-[13px] text-muted-foreground">
                  {tracks.length} {tracks.length === 1 ? "song" : "songs"}, {formatTotal(total)}
                </T>
              ) : undefined}
              <View className="mt-stack min-h-[60px] flex-row items-center gap-stack">
                {action}
                <View className="flex-1" />
                <Pressable
                  onPress={() => {
                    tick();
                    usePlayer.getState().set({ shuffle: !shuffle });
                  }}
                  disabled={!tracks.length}
                  accessibilityRole="button"
                  accessibilityState={{ selected: shuffle }}
                  accessibilityLabel="Shuffle"
                  className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60"
                >
                  <Icon name="shuffle" size={26} color={shuffle ? c.primary : c.mutedForeground} />
                </Pressable>
                <Pressable
                  onPress={start}
                  disabled={!tracks.length}
                  accessibilityRole="button"
                  accessibilityLabel={playingHere ? "Pause" : `Play ${title}`}
                  className={tracks.length ? "h-[56px] w-[56px] items-center justify-center rounded-full bg-primary active:opacity-80" : "h-[56px] w-[56px] items-center justify-center rounded-full bg-secondary"}
                >
                  <Icon name={playingHere ? "pause.fill" : "play.fill"} size={30} color={tracks.length ? c.primaryForeground : c.mutedForeground} />
                </Pressable>
              </View>
            </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={readable} className="gap-item bg-background px-inset pt-stack">
              {[0, 1, 2, 3].map((i) => (
                <View key={i} className="flex-row items-center gap-item">
                  <View className="h-[48px] w-[48px] rounded-[4px] bg-muted" />
                  <View className="flex-1 gap-stack">
                    <View className="h-[14px] w-[60%] rounded-control bg-muted" />
                    <View className="h-[12px] w-[35%] rounded-control bg-muted" />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View className="bg-background">
              <T style={readable} className="px-inset pt-inset text-muted-foreground">{empty}</T>
            </View>
          )
        }
        ListFooterComponent={footer ? <View className="bg-background"><View style={readable}>{footer}</View></View> : undefined}
        renderItem={({ item, index }) => (
          <View className="bg-background">
            <View style={readable}>
              <TrackRow track={item} rank={ranked ? index + 1 : undefined} onPress={() => usePlayer.getState().play(item.id, ids)} />
            </View>
          </View>
        )}
      />
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, paddingTop: insets.top }}>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.card }, barStyle]} />
        <View className="min-h-[52px] flex-row items-center px-stack">
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" className="h-[44px] w-[44px] items-center justify-center rounded-full bg-background/50 active:opacity-60">
            <Icon name="chevron.left" size={24} />
          </Pressable>
          <Animated.View style={[{ flex: 1 }, barStyle]}>
            <T weight="bold" numberOfLines={1} className="pr-[52px] text-center text-[16px]">{title}</T>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
