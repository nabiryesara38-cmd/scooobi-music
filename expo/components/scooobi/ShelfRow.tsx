import { FlatList, Pressable, View } from "react-native";

import { Cover } from "./Cover";
import { PressScale } from "./PressScale";
import { T } from "./T";
import { Verified } from "./Verified";

export type ShelfItem = {
  /** `title` may be empty when the artwork's band already carries the name. */
  id: string; title: string; sub: string; image?: string; color?: string; round?: boolean; onPress: () => void;
  /** A short word set in the accent colour above the title: "New", "Latest". */
  badge?: string;
  /** A solid band printed across the foot of the artwork, as on a mix or a radio cover. */
  label?: { text: string; color: string };
  /** The item's place in a chart, set as a large numeral beside its title. */
  rank?: number;
  verified?: boolean;
  /** A video: the artwork is wide. */
  video?: boolean;
};

/** A titled row of cards that scrolls sideways, as on the Scooobi home page. `size` is the artwork's width. */
export function ShelfRow({ title, kicker, items, onShowAll, size = 148 }: { title: string; kicker?: string; items: ShelfItem[]; onShowAll?: () => void; size?: number }) {
  if (!items.length) return null;
  return (
    <View className="mt-group">
      <View className="mb-item flex-row items-end px-inset">
        <View className="flex-1">
          {kicker ? <T className="text-[13px] text-muted-foreground">{kicker}</T> : undefined}
          <T weight="black" className="text-[22px] leading-[28px]">{title}</T>
        </View>
        {onShowAll ? (
          <Pressable onPress={onShowAll} accessibilityRole="button" accessibilityLabel={`Show all ${title}`} className="min-h-[44px] min-w-[44px] items-end justify-end active:opacity-60">
            <T weight="bold" className="text-[13px] text-muted-foreground">Show all</T>
          </Pressable>
        ) : undefined}
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}
        renderItem={({ item }) => {
          const width = item.video ? Math.round(size * 1.6) : size;
          return (
            <PressScale onPress={item.onPress} accessibilityRole="button" accessibilityLabel={`${item.rank ? `Number ${item.rank}. ` : ""}${item.title || item.label?.text || ""}, ${item.sub}`}>
              <View style={{ width }}>
                <View style={{ borderRadius: item.round ? 9999 : 8, overflow: "hidden" }}>
                  {item.video ? (
                    <View style={{ width, height: Math.round(width * 0.5625) }} className="justify-center bg-muted">
                      <Cover src={item.image} color={item.color} size={width} radius={0} />
                    </View>
                  ) : (
                    <Cover src={item.image} color={item.color} size={size} round={item.round} radius={0} />
                  )}
                  {item.label ? (
                    <View style={{ backgroundColor: item.label.color }} className="absolute bottom-0 left-0 right-0 min-h-[30px] justify-center px-[10px]">
                      <T weight="black" numberOfLines={1} className="text-[13px] uppercase tracking-[0.6px] text-background">{item.label.text}</T>
                    </View>
                  ) : undefined}
                </View>
                <View className="mt-stack flex-row gap-stack">
                  {item.rank ? (
                    <T weight="black" className="min-w-[26px] text-[30px] leading-[36px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>{item.rank}</T>
                  ) : undefined}
                  <View className="flex-1">
                    {item.badge ? <T weight="bold" className="mb-[2px] text-[11px] uppercase tracking-[1px] text-primary">{item.badge}</T> : undefined}
                    {item.title ? (
                      <View className={item.round ? "flex-row items-center justify-center gap-inline" : "flex-row items-center gap-inline"}>
                        <T weight="bold" numberOfLines={1} className="shrink text-[14px]">{item.title}</T>
                        {item.verified ? <Verified size={14} /> : undefined}
                      </View>
                    ) : undefined}
                    <T numberOfLines={2} className={item.round ? "mt-[2px] text-center text-[13px] text-muted-foreground" : "mt-[2px] text-[13px] text-muted-foreground"}>{item.sub}</T>
                  </View>
                </View>
              </View>
            </PressScale>
          );
        }}
      />
    </View>
  );
}
