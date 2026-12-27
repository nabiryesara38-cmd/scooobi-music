import { Image } from "expo-image";
import type { SFSymbol } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Linking, Modal, Platform, Pressable, Share, View, useWindowDimensions, type ViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { SHARE_COLORS, SITE_URL, WHATSAPP_GREEN } from "@/lib/scooobi/brand";
import { findTrack, useCatalog, type Track } from "@/lib/scooobi/catalog";
import { shareLink, shareLyricLines } from "@/lib/scooobi/format";
import { usePlayer } from "@/lib/scooobi/player";
import { canCopy, canSharePicture, copyText, sharePicture } from "@/lib/scooobi/share-picture";
import { useThemeColors } from "@/lib/theme";

import { Cover } from "./Cover";
import { Icon } from "./Icon";
import { T } from "./T";

const MARK = require("../../assets/scooobi-mark-white.png");

/** The card's signature: the white mark with the name beside it. */
function Brand({ top = 0 }: { top?: number }) {
  return (
    <View accessible accessibilityLabel="Scooobi" className="flex-row items-center gap-[6px]" style={{ marginTop: top }}>
      <Image source={MARK} contentFit="contain" style={{ width: 22, height: 22 }} />
      <T weight="black" className="text-[17px] leading-[22px] tracking-[-0.3px]">scooobi</T>
    </View>
  );
}
// WhatsApp's mark, drawn from its published glyph: no system symbol carries it.
const WHATSAPP_GLYPH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";

type Mode = "song" | "lyrics";
/** "art" puts the song's own artwork behind the card; anything else is a flat colour. */
type Ground = "art" | string;

/** The card that gets shared: the artwork with the song's name, or a few lines of its lyrics, on the chosen ground. */
function ShareCard({ track, mode, ground, lines, width }: { track: Track; mode: Mode; ground: Ground; lines: Track["lyrics"]; width: number }) {
  const art = ground === "art" && track.cover;
  const height = Math.round(width * 1.5);
  return (
    <View style={{ width, height, borderRadius: 16, overflow: "hidden", backgroundColor: art ? track.color : ground === "art" ? track.color : ground }}>
      {art ? (
        <>
          <Image source={{ uri: track.cover }} blurRadius={24} contentFit="cover" style={{ position: "absolute", left: 0, top: 0, width, height }} />
          <View className="absolute inset-0 bg-background/35" />
        </>
      ) : undefined}
      {mode === "song" ? (
        <View className="flex-1 justify-center p-inset">
          <View className={art ? "rounded-card bg-background/45 p-item" : ""}>
            <Cover src={track.cover} color={track.color} size="100%" radius={8} />
            <T weight="bold" numberOfLines={2} className="pt-item text-[18px] leading-[23px]">{track.title}</T>
            <T numberOfLines={1} className="pt-inline text-[14px] text-foreground/80">{track.artist}</T>
            <Brand top={12} />
          </View>
        </View>
      ) : (
        <View className="flex-1 p-inset">
          <View className="flex-row items-center gap-stack">
            <Cover src={track.cover} color={track.color} size={40} radius={4} />
            <View className="flex-1">
              <T weight="bold" numberOfLines={1} className="text-[14px]">{track.title}</T>
              <T numberOfLines={1} className="text-[12px] text-foreground/80">{track.artist}</T>
            </View>
          </View>
          <View className="flex-1 justify-center">
            {lines.map((line, index) => (
              <T key={index} weight="black" numberOfLines={3} className="pb-stack text-[24px] leading-[30px] tracking-[-0.4px]">{line.l}</T>
            ))}
          </View>
          <Brand />
        </View>
      )}
    </View>
  );
}

/** Sharing a song: pick the song or lyrics card and its ground, then send the picture or the link. */
export function ShareSheet() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const id = usePlayer((s) => s.shareTrack);
  const opensOn = usePlayer((s) => s.shareMode);
  const track = useCatalog((s) => findTrack(s, id));
  const [mode, setMode] = useState<Mode>("song");
  const [ground, setGround] = useState<Ground>("art");
  const [lines, setLines] = useState<Track["lyrics"]>([]);
  const [busy, setBusy] = useState(false);
  const card = useRef<ViewInstance>(null);

  useEffect(() => {
    if (!id) return;
    const opened = findTrack(useCatalog.getState(), id);
    const player = usePlayer.getState();
    // The lyrics card starts at the line being sung when this is the song that is playing.
    const picked = opened ? shareLyricLines(opened.lyrics, player.current === id ? player.position : 0) : [];
    setLines(picked);
    setMode(player.shareMode === "lyrics" && picked.length ? "lyrics" : "song");
    setGround(opened?.cover ? "art" : opened?.color ?? SHARE_COLORS[0]);
  }, [id, opensOn]);

  if (!track) return null;
  const close = () => usePlayer.getState().set({ shareTrack: null });
  const link = shareLink(SITE_URL, track);
  const message = `Listen to ${track.title} by ${track.artist} on Scooobi: ${link}`;
  const cardWidth = Math.min(240, width - 140, (height - insets.top - insets.bottom - 380) / 1.5);
  const grounds: Ground[] = [...(track.cover ? ["art"] : []), ...new Set([track.color, ...SHARE_COLORS])];
  const open = (url: string, missing: string) => {
    close();
    void Linking.openURL(url).catch(() => toast.show({ message: missing }));
  };

  const actions: { key: string; label: string; icon?: SFSymbol; run: () => void }[] = [
    ...(canCopy
      ? [{
          key: "copy", label: "Copy link", icon: "link" as SFSymbol,
          run: () => {
            close();
            void copyText(link).then((ok) => toast.show({ message: ok ? "Link copied" : "The link couldn’t be copied" }));
          },
        }]
      : []),
    { key: "whatsapp", label: "WhatsApp", run: () => open(`https://wa.me/?text=${encodeURIComponent(message)}`, "WhatsApp couldn’t be opened") },
    { key: "sms", label: "Messages", icon: "message.fill", run: () => open(`sms:${Platform.OS === "ios" ? "&" : "?"}body=${encodeURIComponent(message)}`, "Messages couldn’t be opened") },
    ...(canSharePicture
      ? [{
          key: "picture", label: "Share card", icon: "photo" as SFSymbol,
          run: () => {
            if (busy) return;
            setBusy(true);
            void sharePicture(card, `${track.title} · ${track.artist}`).then((ok) => {
              setBusy(false);
              if (ok) close();
              else {
                close();
                toast.show({ message: "The card couldn’t be shared" });
              }
            });
          },
        }]
      : []),
    { key: "more", label: "More", icon: "square.and.arrow.up", run: () => void Share.share({ message }).then(close).catch(() => undefined) },
  ];

  return (
    <Modal transparent animationType="slide" visible onRequestClose={close}>
      <Pressable onPress={close} accessibilityLabel="Close" className="flex-1 bg-background/60" />
      <View className="rounded-t-hero bg-card pt-stack" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="mb-inset h-[4px] w-[40px] self-center rounded-full bg-foreground/30" />
        <View className="items-center">
          <View ref={card} collapsable={false}>
            <ShareCard track={track} mode={mode} ground={ground} lines={lines} width={Math.max(150, cardWidth)} />
          </View>
        </View>

        {lines.length ? (
          <View accessibilityRole="tablist" className="mx-margin mt-inset flex-row rounded-full bg-secondary p-inline">
            {(["song", "lyrics"] as const).map((item) => (
              <Pressable
                key={item}
                onPress={() => { tick(); setMode(item); }}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === item }}
                className={`min-h-[44px] flex-1 items-center justify-center rounded-full active:opacity-70 ${mode === item ? "bg-foreground" : ""}`}
              >
                <T weight="bold" className={mode === item ? "text-[15px] text-background" : "text-[15px]"}>{item === "song" ? "Song" : "Lyrics"}</T>
              </Pressable>
            ))}
          </View>
        ) : undefined}

        <View className="flex-row justify-center gap-stack pt-inset">
          {grounds.map((item) => {
            const selected = ground === item;
            return (
              <Pressable
                key={item}
                onPress={() => { tick(); setGround(item); }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={item === "art" ? "Artwork background" : `Colour ${item}`}
                className="h-[44px] w-[44px] items-center justify-center rounded-full active:opacity-70"
                style={{ borderWidth: 2, borderColor: selected ? c.foreground : "transparent" }}
              >
                {item === "art" ? (
                  <Cover src={track.cover} color={track.color} size={32} round />
                ) : (
                  <View className="h-[32px] w-[32px] rounded-full border-hairline border-foreground/25" style={{ backgroundColor: item }} />
                )}
              </Pressable>
            );
          })}
        </View>

        <View className="mx-margin mt-inset h-hairline bg-border" />
        <View className="flex-row px-stack pt-inset">
          {actions.map((action) => (
            <Pressable key={action.key} onPress={action.run} accessibilityRole="button" accessibilityLabel={action.label} className="min-h-[84px] flex-1 items-center gap-stack active:opacity-60">
              <View className="h-[56px] w-[56px] items-center justify-center rounded-full bg-secondary" style={action.key === "whatsapp" ? { backgroundColor: WHATSAPP_GREEN } : undefined}>
                {action.icon ? (
                  <Icon name={action.icon} size={24} />
                ) : (
                  <Svg width={28} height={28} viewBox="0 0 24 24">
                    <Path d={WHATSAPP_GLYPH} fill={c.foreground} />
                  </Svg>
                )}
              </View>
              <T numberOfLines={1} className="text-[12px]">{action.label}</T>
            </Pressable>
          ))}
        </View>
        {canSharePicture ? undefined : (
          <T className="px-margin pt-stack text-center text-[12px] text-muted-foreground">Sharing the card as a picture needs the latest version of Scooobi. For now your friends get the link.</T>
        )}
      </View>
    </Modal>
  );
}
