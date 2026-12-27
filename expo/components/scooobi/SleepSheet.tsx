import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { sleepLabel } from "@/lib/scooobi/format";
import { usePlayer } from "@/lib/scooobi/player";
import { useThemeColors } from "@/lib/theme";

import { Icon } from "./Icon";
import { T } from "./T";

const MINUTES = [5, 15, 30, 45, 60];

/** The sleep timer: stop the music after a number of minutes, or when the song that is playing ends. */
export function SleepSheet() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const open = usePlayer((s) => s.sleepOpen);
  const sleepAt = usePlayer((s) => s.sleepAt);
  const sleepAfterTrack = usePlayer((s) => s.sleepAfterTrack);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    // The time left counts down while the sheet is open.
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;
  const left = sleepLabel({ sleepAt, sleepAfterTrack }, now);
  const choose = (patch: { sleepAt: number | null; sleepAfterTrack: boolean }, message: string) => {
    tick();
    usePlayer.getState().set({ ...patch, sleepOpen: false });
    toast.show({ message, symbol: "moon.zzz" });
  };
  const close = () => usePlayer.getState().set({ sleepOpen: false });
  const rows: { label: string; on: boolean; run: () => void }[] = [
    ...MINUTES.map((minutes) => ({
      label: minutes === 60 ? "1 hour" : `${minutes} minutes`,
      on: false,
      run: () => choose({ sleepAt: Date.now() + minutes * 60000, sleepAfterTrack: false }, minutes === 60 ? "Music stops in 1 hour" : `Music stops in ${minutes} minutes`),
    })),
    { label: "End of this song", on: sleepAfterTrack, run: () => choose({ sleepAt: null, sleepAfterTrack: true }, "Music stops after this song") },
  ];
  return (
    <Modal transparent animationType="slide" visible onRequestClose={close}>
      <Pressable onPress={close} accessibilityLabel="Close" className="flex-1 bg-background/60" />
      <View className="rounded-t-hero bg-card px-inset pt-stack" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="mb-item h-[4px] w-[36px] self-center rounded-full bg-foreground/25" />
        <View className="flex-row items-center gap-item pb-stack">
          <Icon name="moon.zzz" size={24} color={left ? c.primary : c.foreground} />
          <View className="flex-1">
            <T weight="bold" className="text-[18px]">Sleep timer</T>
            <T className="text-[13px] text-muted-foreground">{left ? (sleepAfterTrack ? "Music stops when this song ends" : `Music stops in ${left.replace(" left", "")}`) : "Stop the music after"}</T>
          </View>
        </View>
        {rows.map((row) => (
          <Pressable key={row.label} onPress={row.run} accessibilityRole="button" accessibilityState={{ selected: row.on }} className="min-h-[52px] flex-row items-center active:opacity-60">
            <T weight="medium" className={row.on ? "flex-1 text-[16px] text-primary" : "flex-1 text-[16px]"}>{row.label}</T>
            {row.on ? <Icon name="checkmark" size={20} color={c.primary} /> : undefined}
          </Pressable>
        ))}
        {left ? (
          <Pressable onPress={() => choose({ sleepAt: null, sleepAfterTrack: false }, "Sleep timer turned off")} accessibilityRole="button" className="mt-stack min-h-[48px] items-center justify-center rounded-full border border-border active:opacity-60">
            <T weight="bold" className="text-[15px]">Turn off timer</T>
          </Pressable>
        ) : undefined}
      </View>
    </Modal>
  );
}
