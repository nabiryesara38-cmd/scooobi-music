// Turning a share card into a picture and handing it to the phone's share sheet.
// Phone builds made before these parts were added have neither module; loading them there would close the app.
import { requireOptionalNativeModule } from "expo";
import { Platform, TurboModuleRegistry, type ViewInstance } from "react-native";
import type { RefObject } from "react";

type SharingModule = typeof import("expo-sharing");
type ViewShotModule = typeof import("react-native-view-shot");
type ClipboardModule = typeof import("expo-clipboard");

// eslint-disable-next-line @typescript-eslint/no-require-imports
const Sharing: SharingModule | null = Platform.OS !== "web" && requireOptionalNativeModule("ExpoSharing") ? (require("expo-sharing") as SharingModule) : null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ViewShot: ViewShotModule | null = Platform.OS !== "web" && TurboModuleRegistry?.get("RNViewShot") ? (require("react-native-view-shot") as ViewShotModule) : null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Clipboard: ClipboardModule | null = Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard") ? (require("expo-clipboard") as ClipboardModule) : null;

/** Whether this build can share a card as a picture. */
export const canSharePicture = Sharing != null && ViewShot != null;
export const canCopy = Clipboard != null;

/** Captures the card and opens the phone's share sheet with it. Resolves false when it could not. */
export async function sharePicture(card: RefObject<ViewInstance | null>, title: string): Promise<boolean> {
  if (!Sharing || !ViewShot || !card.current) return false;
  try {
    const uri = await ViewShot.captureRef(card, { format: "png", quality: 1, result: "tmpfile" });
    await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: title });
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  if (!Clipboard) return false;
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
