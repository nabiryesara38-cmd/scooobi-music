import { router } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/scooobi/Icon";
import { SeekBar } from "@/components/scooobi/SeekBar";
import { T } from "@/components/scooobi/T";
import { impact, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { findTrack, useCatalog, type Track } from "@/lib/scooobi/catalog";
import { lyricIndexAt } from "@/lib/scooobi/format";
import { usePlayer } from "@/lib/scooobi/player";
import { useThemeColors } from "@/lib/theme";

type Line = Track["lyrics"][number];

/** How long the page leaves the listener's own scrolling alone before it follows the song again. */
const FOLLOW_PAUSE_MS = 4000;

/** The whole song's words on the song's colour: the line being sung is lit, and a tap on a line jumps the song there. */
export default function LyricsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const current = usePlayer((s) => s.current);
  const playing = usePlayer((s) => s.playing);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const track = useCatalog((s) => findTrack(s, current));
  const lines = track?.lyrics ?? [];
  const timed = lines.some((line) => line.t != null);
  const sung = lyricIndexAt(lines, position);
  const list = useRef<FlatList<Line>>(null);
  const touchedAt = useRef(0);

  useEffect(() => {
    // Keep the line being sung a third of the way down, unless the listener is reading somewhere else.
    if (sung < 0 || Date.now() - touchedAt.current < FOLLOW_PAUSE_MS) return;
    list.current?.scrollToIndex({ index: sung, viewPosition: 0.3, animated: true });
  }, [sung, current]);

  const renderItem = useCallback(
    ({ item, index }: { item: Line; index: number }) => {
      const tone = !timed || index === sung ? "text-foreground" : index < sung ? "text-foreground/60" : "text-background/55";
      return (
        <Pressable
          disabled={item.t == null}
          onPress={() => {
            if (item.t == null) return;
            tick();
            touchedAt.current = 0;
            usePlayer.getState().seek(item.t);
          }}
          accessibilityRole={item.t == null ? "text" : "button"}
          accessibilityState={{ selected: index === sung }}
          accessibilityHint={item.t == null ? undefined : "Plays the song from this line"}
          className="min-h-[44px] justify-center px-margin py-stack active:opacity-60"
        >
          <T weight="bold" className={`text-[26px] leading-[34px] tracking-[-0.4px] ${tone}`}>{item.l}</T>
        </Pressable>
      );
    },
    [sung, timed],
  );

  if (!track) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-margin">
        <T weight="bold" className="text-[20px]">Nothing playing</T>
        <Pressable onPress={() => router.back()} accessibilityRole="button" className="mt-margin min-h-[48px] items-center justify-center rounded-full bg-primary px-group active:opacity-80">
          <T weight="bold" className="text-primary-foreground">Go back</T>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: track.color, paddingTop: insets.top }}>
      <View className="min-h-[56px] flex-row items-center px-stack" style={readable}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close lyrics" className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
          <Icon name="chevron.down" size={28} />
        </Pressable>
        <View className="flex-1 items-center">
          <T weight="bold" numberOfLines={1} className="text-[15px]">{track.title}</T>
          <T numberOfLines={1} className="text-[13px] text-foreground/80">{track.artist}</T>
        </View>
        <Pressable onPress={() => usePlayer.getState().set({ menuTrack: track.id })} accessibilityRole="button" accessibilityLabel="More" className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
          <Icon name="ellipsis" size={24} />
        </Pressable>
      </View>

      <FlatList
        ref={list}
        data={lines}
        keyExtractor={(_, index) => String(index)}
        renderItem={renderItem}
        extraData={sung}
        showsVerticalScrollIndicator={false}
        initialNumToRender={24}
        style={{ flex: 1 }}
        contentContainerStyle={{ ...readable, paddingTop: 8, paddingBottom: 48 }}
        onScrollBeginDrag={() => { touchedAt.current = Date.now(); }}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          // The line has not been measured yet: move near it, then land on it once it has.
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: true }), 80);
        }}
        ListEmptyComponent={
          <View className="px-margin pt-pause">
            <T weight="bold" className="text-[22px] leading-[28px]">No lyrics yet</T>
            <T className="pt-stack text-[15px] text-foreground/80">The words for this release haven’t been added.</T>
          </View>
        }
      />

      <View className="px-margin pt-stack" style={{ ...readable, paddingBottom: insets.bottom + 12 }}>
        <SeekBar position={position} duration={duration || track.duration} onSeek={(seconds) => { touchedAt.current = 0; usePlayer.getState().seek(seconds); }} />
        <View className="flex-row items-center justify-between pt-stack">
          <View className="min-w-[48px]" />
          <Pressable
            onPress={() => { impact(); usePlayer.getState().toggle(); }}
            accessibilityRole="button"
            accessibilityLabel={playing ? "Pause" : "Play"}
            className="h-[64px] w-[64px] items-center justify-center rounded-full bg-foreground active:opacity-80"
          >
            <Icon name={playing ? "pause.fill" : "play.fill"} size={32} color={c.background} />
          </Pressable>
          <Pressable
            onPress={() => usePlayer.getState().set({ shareTrack: track.id, shareMode: lines.length ? "lyrics" : "song" })}
            accessibilityRole="button"
            accessibilityLabel="Share"
            className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60"
          >
            <Icon name="square.and.arrow.up" size={24} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
