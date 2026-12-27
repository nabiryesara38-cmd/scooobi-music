import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import { SymbolView } from "expo-symbols";
import type { ColorValue } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

// Symbols the shared table has no Android or web match for.
const extra: Partial<Record<string, AndroidSymbol>> = {
  "checkmark.seal.fill": "verified",
  "text.badge.plus": "playlist_add",
  "text.line.first.and.arrowtriangle.forward": "playlist_play",
  "dot.radiowaves.left.and.right": "radio",
  "heart.slash": "heart_minus",
  "opticaldisc": "album",
  "music.mic": "artist",
  film: "movie",
  "antenna.radiowaves.left.and.right": "podcasts",
  circle: "radio_button_unchecked",
  "gobackward.10": "replay_10",
  "goforward.10": "forward_10",
  "speaker.slash.fill": "volume_off",
  "speaker.wave.2.fill": "volume_up",
  "arrow.up.left.and.arrow.down.right": "open_in_full",
  "text.quote": "lyrics",
  "music.note.list": "queue_music",
  "moon.zzz": "bedtime",
  "list.bullet.indent": "queue_music",
  "message.fill": "chat",
  photo: "image",
  "checkmark.circle.fill": "check_circle",
};

export function Icon({ name, size = 24, color }: { name: SFSymbol; size?: number; color?: ColorValue }) {
  const c = useThemeColors();
  return <SymbolView {...symbolProps(name, { android: extra[name] })} size={size} tintColor={color ?? c.foreground} />;
}
