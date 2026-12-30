import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import Animated, { cubicBezier, Easing, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Href, useNavigation, usePathname, useRouter } from 'expo-router';

/** Leaves fast, arrives softly. */
export const soft = cubicBezier(0.16, 1, 0.3, 1);
/** Goes a little too far and comes back. */
export const spring = cubicBezier(0.34, 1.56, 0.64, 1);
/** Starts and stops softly, for ways across the whole screen. */
const steady = cubicBezier(0.45, 0, 0.2, 1);

type Spot = { x: number; y: number };
/** Where the finger last touched the screen. New color starts there. */
export const finger: Spot = { x: 0, y: 0 };
/** The picture on the card under the finger, with the size and place it has there. */
type Picture = { content: React.ReactNode; middle: Spot; size: number };
let touched: Picture | undefined;
function noteFinger({ nativeEvent }: GestureResponderEvent) { finger.x = nativeEvent.pageX; finger.y = nativeEvent.pageY; touched = undefined; return false; }
/** Call this when a card is touched whose picture is also on the page behind it. */
export function notePicture(place: View | null, size: number, content: React.ReactNode) {
  place?.measureInWindow((x, y, width, height) => { touched = { content, size, middle: { x: x + width / 2, y: y + height / 2 } }; });
}

/** A circle around a spot that is big enough to cover the whole screen. */
function Spread({ color, spot, ms, back }: { color: string; spot: Spot; ms: number; back?: boolean }) {
  const { width, height } = useWindowDimensions();
  const reach = Math.hypot(Math.max(spot.x, width - spot.x), Math.max(spot.y, height - spot.y)) + 4;
  const small = { transform: [{ scale: 0.02 }] }, big = { transform: [{ scale: 1 }] };
  return <Animated.View style={{
    position: 'absolute', left: spot.x - reach, top: spot.y - reach, width: 2 * reach, height: 2 * reach, borderRadius: reach, backgroundColor: color,
    animationName: { from: back ? big : small, to: back ? small : big }, animationDuration: `${ms}ms`, animationTimingFunction: steady, animationFillMode: 'both',
  }} />;
}

/** The color of a page, behind everything on it. A new color runs in from the finger. */
export function PageFill({ color }: { color: string }) {
  const still = useReducedMotion();
  const [layers, setLayers] = useState([{ id: 0, color, spot: finger }]);
  const latest = layers[layers.length - 1];
  if (latest.color !== color) setLayers([...layers.slice(-2), { id: latest.id + 1, color, spot: { ...finger } }]);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: still ? color : layers[0].color }]}>{still ? null : layers.slice(1).map((layer) => <Spread key={layer.id} color={layer.color} spot={layer.spot} ms={520} />)}</View>;
}

/** For pages that are only partly in color: all of it at first, then only what is on the page itself. */
export function FadeAway({ color }: { color: string }) {
  const still = useReducedMotion();
  return still ? null : <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.hidden, { backgroundColor: color, animationName: { from: { opacity: 1 }, to: { opacity: 0 } }, animationDuration: '420ms', animationTimingFunction: 'ease-out' }]} />;
}

/** `open` covers the old page, `cover` hides the one that closes, `close` uncovers the one below it. */
type Wave = { phase: 'open' | 'cover' | 'close'; color: string; spot: Spot; picture?: Picture };
type Start = { spot: Spot; picture?: Picture };
const Travel = createContext<{ goTo: (color: string, to: Href, withPicture?: boolean) => void; goBack: (color: string, spot: Spot, home: Href) => void; start: () => Start }>(null!);

/** Pages in color grow out of the finger that opened them and shrink back to that spot. */
export function ColorPages({ children }: { children: React.ReactNode }) {
  const still = useReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();
  const [wave, setWave] = useState<Wave>();
  const start = useRef<Start>({ spot: { x: width / 2, y: height / 2 } });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const arrived = useRef<() => void>(undefined);
  useEffect(() => { arrived.current?.(); }, [pathname]);

  const travel = useMemo(() => {
    const after = (ms: number, step: () => void) => { clearTimeout(timer.current); timer.current = setTimeout(step, ms); };
    /** Goes on once the other page is there, however long the phone takes for it. */
    const change = (go: () => void, then: () => void) => {
      arrived.current = () => { arrived.current = undefined; after(50, then); };
      after(800, () => arrived.current?.());
      go();
    };
    return {
      start: () => start.current,
      goTo: (color: string, to: Href, withPicture?: boolean) => {
        const picture = withPicture ? touched : undefined;
        touched = undefined;
        if (still) { router.push(to); return; }
        const spot = { ...finger };
        start.current = { spot, picture };
        setWave({ phase: 'open', color, spot, picture });
        after(290, () => change(() => router.push(to), () => { setWave(undefined); start.current = { spot }; }));
      },
      goBack: (color: string, spot: Spot, home: Href) => {
        const go = () => router.canGoBack() ? router.back() : router.replace(home);
        if (still) { go(); return; }
        setWave({ phase: 'cover', color, spot });
        after(110, () => change(go, () => { setWave({ phase: 'close', color, spot }); after(400, () => setWave(undefined)); }));
      },
    };
  }, [router, still]);

  return <Travel.Provider value={travel}><View style={styles.flex} onStartShouldSetResponderCapture={noteFinger}>
    {children}
    {wave ? <View key={wave.phase} aria-hidden pointerEvents={wave.phase === 'close' ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, styles.clip]}>
      {wave.phase === 'cover' ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: wave.color, animationName: { from: { opacity: 0 }, to: { opacity: 1 } }, animationDuration: '100ms' }]} /> : <Spread color={wave.color} spot={wave.spot} ms={wave.phase === 'open' ? 310 : 380} back={wave.phase === 'close'} />}
      {wave.picture ? <View style={[styles.picture, { left: wave.picture.middle.x - wave.picture.size / 2, top: wave.picture.middle.y - wave.picture.size / 2, width: wave.picture.size, height: wave.picture.size }]}>{wave.picture.content}</View> : null}
    </View> : null}
  </View></Travel.Provider>;
}

/** Opens a page in color. `withPicture` takes the picture of the touched card along, for pages that `Land` it. */
export function useGoTo() { return useContext(Travel).goTo; }

/** Closes a page in color. `home` is where to go when nothing is below it. */
export function useClosePage(color: string, home: Href = '/') {
  const { goBack, start } = useContext(Travel);
  const navigation = useNavigation();
  const [{ spot }] = useState(start);
  // These pages have no animation of their own (app/_layout.tsx). But a swipe back on the iPhone and the back button on Android need the usual one.
  useEffect(() => { const timer = setTimeout(() => navigation.setOptions({ animation: 'default' }), 600); return () => clearTimeout(timer); }, [navigation]);
  return () => { navigation.setOptions({ animation: 'none' }); goBack(color, spot, home); };
}

/** The picture of the touched card flies here. Without one, `children` hears that nothing flies. */
export function Land({ children }: { children: (flies: boolean) => React.ReactNode }) {
  const { start } = useContext(Travel);
  const [{ picture }] = useState(start);
  const place = useRef<View>(null);
  const [from, setFrom] = useState<ViewStyle>();
  useLayoutEffect(() => {
    if (picture) place.current?.measureInWindow((x, y, width, height) => setFrom({ transform: [{ translateX: picture.middle.x - x - width / 2 }, { translateY: picture.middle.y - y - height / 2 }, { scale: width ? picture.size / width : 1 }] }));
  }, [picture]);
  if (!picture) return children(false);
  return <View ref={place}><Animated.View style={from ? { animationName: { from, to: { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] } }, animationDuration: '560ms', animationDelay: '60ms', animationTimingFunction: cubicBezier(0.3, 0, 0.1, 1), animationFillMode: 'backwards' } : styles.hidden}>{children(true)}</Animated.View></View>;
}

/** Comes in from below, one after the other by `order`. */
export function Rise({ order = 0, wait = 0, style, children }: { order?: number; wait?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const still = useReducedMotion();
  return <Animated.View style={[style, still ? null : { animationName: { from: { opacity: 0, transform: [{ translateY: 22 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } }, animationDuration: '400ms', animationDelay: `${wait + order * 35}ms`, animationTimingFunction: soft, animationFillMode: 'backwards' }]}>{children}</Animated.View>;
}

/** Glides to its new place when something above it comes or goes. */
export function Glide({ children }: { children: React.ReactNode }) {
  return <Animated.View layout={LinearTransition.duration(360).easing(Easing.bezier(0.16, 1, 0.3, 1))}>{children}</Animated.View>;
}

/** New words push the old ones out at the top. While someone types, the words only grow. */
export function Swap({ text, children }: { text: string; children: (text: string) => React.ReactNode }) {
  const still = useReducedMotion();
  const [lines, setLines] = useState([{ id: 0, text }]);
  const latest = lines[lines.length - 1];
  if (latest.text !== text) setLines(text.startsWith(latest.text) || latest.text.startsWith(text) ? [...lines.slice(0, -1), { ...latest, text }] : [latest, { id: latest.id + 1, text }]);
  const moving = lines.length > 1;
  useEffect(() => { if (!moving) return; const timer = setTimeout(() => setLines((all) => all.slice(-1)), 600); return () => clearTimeout(timer); }, [latest.id, moving]);
  if (still) return children(text);
  return <View style={moving && styles.window}>{lines.map((line, index) => index < lines.length - 1
    ? <Animated.View key={line.id} aria-hidden style={[styles.over, { animationName: { from: { opacity: 1, transform: [{ translateY: 0 }] }, to: { opacity: 0, transform: [{ translateY: -40 }] } }, animationDuration: '240ms', animationTimingFunction: soft, animationFillMode: 'both' }]}>{children(line.text)}</Animated.View>
    : <Animated.View key={line.id} style={line.id ? { animationName: { from: { opacity: 0, transform: [{ translateY: 52 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } }, animationDuration: '520ms', animationTimingFunction: soft, animationFillMode: 'backwards' } : null}>{children(line.text)}</Animated.View>)}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, clip: { overflow: 'hidden' }, hidden: { opacity: 0 }, over: { position: 'absolute', left: 0, right: 0, top: 0 },
  /** A little taller than the line, so that letters like g stay whole. */
  window: { overflow: 'hidden', paddingBottom: 14, marginBottom: -14 },
  picture: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
