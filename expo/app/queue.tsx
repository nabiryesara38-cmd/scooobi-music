import { router } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover } from "@/components/scooobi/Cover";
import { Icon } from "@/components/scooobi/Icon";
import { T } from "@/components/scooobi/T";
import { useToast } from "@/components/ui/Toast";
import { impact, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { findTrack, useCatalog, type Track } from "@/lib/scooobi/catalog";
import { sleepLabel, upcoming } from "@/lib/scooobi/format";
import { usePlayer } from "@/lib/scooobi/player";
import { useThemeColors } from "@/lib/theme";

type Row =
  | { key: string; kind: "title"; label: string; clear?: boolean }
  | { key: string; kind: "song"; track: Track; queued: boolean; index: number };

/** The queue: the song that is playing, the songs the listener lined up, then the rest of the list, with shuffle and the sleep timer in reach. */
export default function QueueScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const player = usePlayer();
  const catalog = useCatalog();
  const track = findTrack(catalog, player.current);
  const { queued, rest } = upcoming(player);
  const timer = sleepLabel(player);

  const songs = (ids: string[], isQueued: boolean): Row[] =>
    ids.flatMap((id, index): Row[] => {
      const found = findTrack(catalog, id);
      return found ? [{ key: `${isQueued ? "q" : "l"}-${id}-${index}`, kind: "song", track: found, queued: isQueued, index }] : [];
    });
  const queuedRows = songs(queued, true);
  const restRows = songs(rest, false);
  const rows: Row[] = [
    ...(queuedRows.length ? [{ key: "t-queue", kind: "title" as const, label: "Next in queue", clear: true }, ...queuedRows] : []),
    ...(restRows.length ? [{ key: "t-list", kind: "title" as const, label: player.shuffle ? "Shuffling from" : "Next up" }, ...restRows] : []),
  ];

  const remove = (row: Extract<Row, { kind: "song" }>) => {
    tick();
    const before = usePlayer.getState().queue;
    player.removeFromQueue(row.index);
    toast.show({ message: "Removed from queue", action: { label: "Undo", onPress: () => usePlayer.getState().set({ queue: before }) } });
  };
  const clear = () => {
    const before = usePlayer.getState().queue;
    player.set({ queue: [] });
    toast.show({ message: "Queue cleared", action: { label: "Undo", onPress: () => usePlayer.getState().set({ queue: before }) } });
  };

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...readable, paddingTop: insets.top, paddingBottom: 24 }}
        ListHeaderComponent={
          <View>
            <View className="min-h-[48px] flex-row items-center px-stack">
              <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close queue" className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
                <Icon name="chevron.down" size={28} />
              </Pressable>
              <T weight="bold" className="flex-1 text-center text-[16px]">Queue</T>
              <View className="w-[48px]" />
            </View>
            {track ? (
              <View>
                <T weight="bold" className="px-inset pb-stack pt-inset text-[17px]">Now playing</T>
                <View className="flex-row items-center gap-item pl-inset pr-stack">
                  <Cover src={track.cover} color={track.color} size={56} radius={4} />
                  <View className="flex-1">
                    <T weight="bold" numberOfLines={1} className="text-[16px] text-primary">{track.title}</T>
                    <T numberOfLines={1} className="text-[13px] text-muted-foreground">{track.artist}</T>
                  </View>
                  <Pressable onPress={() => { impact(); player.toggle(); }} accessibilityRole="button" accessibilityLabel={player.playing ? "Pause" : "Play"} className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
                    <Icon name={player.playing ? "pause.fill" : "play.fill"} size={28} />
                  </Pressable>
                </View>
              </View>
            ) : undefined}
          </View>
        }
        ListEmptyComponent={
          <View className="items-center px-margin pt-group">
            <T weight="bold" className="text-center text-[18px]">Nothing lined up</T>
            <T className="pt-stack text-center text-muted-foreground">Songs you add with “Add to queue” or “Play next” will wait here.</T>
            <Pressable onPress={() => router.dismissAll()} accessibilityRole="button" className="mt-inset min-h-[48px] items-center justify-center rounded-full bg-primary px-group active:opacity-80">
              <T weight="bold" className="text-primary-foreground">Find music</T>
            </Pressable>
          </View>
        }
        renderItem={({ item: row }) =>
          row.kind === "title" ? (
            <View className="min-h-[48px] flex-row items-center px-inset pt-inset">
              <T weight="bold" className="flex-1 text-[17px]">{row.label}</T>
              {row.clear ? (
                <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="Clear queue" className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60">
                  <T weight="bold" className="text-[13px] text-muted-foreground">Clear</T>
                </Pressable>
              ) : undefined}
            </View>
          ) : (
            <View className="flex-row items-center">
              <Pressable
                onPress={() => {
                  tick();
                  if (row.queued) player.playFromQueue(row.index);
                  else player.play(row.track.id, player.sequence);
                }}
                onLongPress={() => player.set({ menuTrack: row.track.id })}
                accessibilityRole="button"
                accessibilityLabel={`Play ${row.track.title} by ${row.track.artist}`}
                className="min-h-[60px] flex-1 flex-row items-center gap-item py-stack pl-inset active:opacity-60"
              >
                <Cover src={row.track.cover} color={row.track.color} size={48} radius={4} />
                <View className="flex-1">
                  <T weight="medium" numberOfLines={1} className="text-[16px]">{row.track.title}</T>
                  <T numberOfLines={1} className="mt-[2px] text-[13px] text-muted-foreground">{row.track.artist}</T>
                </View>
              </Pressable>
              {row.queued ? (
                <Pressable onPress={() => remove(row)} accessibilityRole="button" accessibilityLabel={`Remove ${row.track.title} from queue`} className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
                  <Icon name="minus.circle" size={22} color={c.mutedForeground} />
                </Pressable>
              ) : (
                <Pressable onPress={() => player.set({ menuTrack: row.track.id })} accessibilityRole="button" accessibilityLabel={`More for ${row.track.title}`} className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60">
                  <Icon name="ellipsis" size={22} color={c.mutedForeground} />
                </Pressable>
              )}
            </View>
          )
        }
      />
      <View className="border-t border-border bg-background" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="flex-row gap-item px-inset pt-item" style={readable}>
          <Pressable
            onPress={() => { tick(); player.set({ shuffle: !player.shuffle }); }}
            accessibilityRole="button"
            accessibilityState={{ selected: player.shuffle }}
            accessibilityLabel="Shuffle"
            className="min-h-[48px] flex-1 flex-row items-center justify-center gap-stack rounded-full bg-card active:opacity-70"
          >
            <Icon name="shuffle" size={20} color={player.shuffle ? c.primary : c.foreground} />
            <T weight="bold" className={player.shuffle ? "text-[15px] text-primary" : "text-[15px]"}>Shuffle</T>
          </Pressable>
          <Pressable
            onPress={() => player.set({ sleepOpen: true })}
            accessibilityRole="button"
            accessibilityLabel={timer ? `Sleep timer, ${timer}` : "Sleep timer"}
            className="min-h-[48px] flex-1 flex-row items-center justify-center gap-stack rounded-full bg-card active:opacity-70"
          >
            <Icon name="moon.zzz" size={20} color={timer ? c.primary : c.foreground} />
            <T weight="bold" numberOfLines={1} className={timer ? "text-[15px] text-primary" : "text-[15px]"}>{timer ?? "Timer"}</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
