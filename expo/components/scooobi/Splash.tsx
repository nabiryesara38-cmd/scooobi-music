import { Image } from "expo-image";
import { useEffect, useState } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { splashRemaining } from "@/lib/scooobi/format";
import { useThemeColors } from "@/lib/theme";

/** Matches `imageWidth` of the launch screen in app.json. */
const SPLASH_LOGO_SIZE = 180;

/** When the app's code started running; the launch screen is counted from here. */
const startedAt = Date.now();

/** The launch logo, kept over the app until three seconds have passed since launch, then faded out. */
export function Splash() {
  const colors = useThemeColors();
  const [gone, setGone] = useState(false);
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    const fade = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 280 });
    }, splashRemaining(startedAt, Date.now()));
    const remove = setTimeout(() => setGone(true), splashRemaining(startedAt, Date.now()) + 300);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, [opacity]);

  if (gone) return null;
  return (
    // Edges and centring are written out as plain styles: the fill shorthand and classes are dropped on an animated view,
    // which left the logo in the top-left corner with no black ground behind it.
    <Animated.View
      // Same black ground and logo size as the phone's own launch screen, so one hands over to the other unnoticed.
      style={[
        {
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 100,
          elevation: 100,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        },
        style,
      ]}
      accessibilityLabel="Scooobi"
    >
      <Image
        source={require("../../assets/splash-logo.png")}
        style={{ width: SPLASH_LOGO_SIZE, height: SPLASH_LOGO_SIZE }}
        contentFit="contain"
      />
    </Animated.View>
  );
}
