import { AccessoryWidgetBackground, Circle, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityElement, accessibilityLabel, activityBackgroundTint, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, offset, opacity, padding, privacySensitive, resizable, rotationEffect, shapes, strokeBorder, widgetAccentedRenderingMode, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, createWidget, LiveActivityEnvironment, WidgetEnvironment } from 'expo-widgets';
import { MeetupContent, WidgetContent, WidgetFace } from '@/lib/widget/content';

// iOS runs both functions on their own, outside of the app. They know nothing but their arguments and the views and modifiers from @expo/ui.
// That is why all texts and colors come along from content.ts, sizes stand here as numbers, and `arc` and `face` are written twice.

function TodayWidget(content: WidgetContent, { widgetFamily, widgetRenderingMode, widgetContentMargins }: WidgetEnvironment) {
  'widget';
  const { colors, title, text, short, time, faces, count, url, buttons } = content;
  // On a tinted home screen and on the lock screen iOS takes every color away and only keeps how opaque something is.
  const flat = widgetRenderingMode === 'accented' || widgetRenderingMode === 'vibrant';
  const strong = flat ? '#FFFFFF' : colors.text;
  const soft = flat ? 'rgba(255, 255, 255, 0.75)' : colors.soft;
  const main = flat ? '#FFFFFF' : colors.main;
  const letters = (size: number, color: string, lines: number, weight: 'semibold' | 'heavy' = 'heavy') => [font({ size, weight, design: 'rounded' }), foregroundStyle(color), lineLimit(lines), minimumScaleFactor(0.7)];

  /** A part of a ring, from `start` clockwise. Both are parts of a whole turn, and 0 is on the right. */
  const arc = (size: number, width: number, start: number, part: number, color: string) => {
    const length = Math.PI * (size - width);
    return <Circle modifiers={[foregroundStyle('transparent'), frame({ width: size, height: size }), strokeBorder({ color, shape: 'circle', style: { lineWidth: width, dash: part < 1 ? [length * part, length] : [] } }), rotationEffect(start * 360)]} />;
  };
  const face = ({ image, color, letter }: WidgetFace, size: number) => <ZStack modifiers={[frame({ width: size, height: size }), background(flat ? 'rgba(255, 255, 255, 0.25)' : color, shapes.circle())]}>
    {image ? <Image uiImage={image} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), frame({ width: size * 0.88, height: size * 0.88 }), offset({ y: size * 0.03 })]} /> : <Text modifiers={[font({ size: size * 0.44, weight: 'heavy', design: 'rounded' }), foregroundStyle(flat || letter.startsWith('+') ? strong : '#17120F')]}>{letter}</Text>}
  </ZStack>;
  /** Everyone around the meetup, like in the app: the first seat is at the bottom, and the ring closes with every yes. */
  const ring = (size: number) => {
    const step = 1 / faces.length;
    const other = Math.min(size * 0.22, faces.length > 2 ? size * 0.56 * Math.sin(Math.PI / faces.length) : size);
    const own = other * 1.2;
    const line = (size - own) / 2 - 2;
    const width = Math.max(5, size * 0.042);
    const grown = faces[0].filled ? 1 : 0;
    const others = faces.slice(1).filter((item) => item.filled).length;
    return <ZStack modifiers={[frame({ width: size, height: size })]}>
      {arc(line * 2 + width, width, 0, 1, flat ? 'rgba(255, 255, 255, 0.25)' : colors.quiet)}
      {arc(line * 2 + width, width, 0.25 + step / 2 - grown * step, (others + grown) * step, main)}
      {faces.map((item, index) => {
        const angle = 2 * Math.PI * (0.25 + index * step);
        const diameter = index ? other : own;
        return <ZStack key={String(index)} modifiers={[frame({ width: diameter + 4, height: diameter + 4 }), background(flat ? 'transparent' : colors.page, shapes.circle()), offset({ x: line * Math.cos(angle), y: line * Math.sin(angle) })]}>
          <ZStack modifiers={[opacity(item.faded ? 0.42 : 1)]}>{face(item, diameter)}</ZStack>
        </ZStack>;
      })}
      {time ? <Text modifiers={[...letters(size * 0.72 / Math.max(5, time.length), strong, 1), frame({ width: size * 0.44 }), offset({ y: size * -0.03 })]}>{time}</Text> : <Text modifiers={[...letters(size * 0.3, strong, 1), offset({ y: size * -0.04 })]}>+</Text>}
    </ZStack>;
  };
  const row = (size: number) => {
    const inside = faces.filter((item) => item.filled);
    const shown = count > 4 ? [...inside.slice(0, 3), { color: colors.quiet, letter: `+${count - 3}` }] : inside.slice(0, 4);
    return <HStack spacing={size * -0.22}>{shown.map((item, index) => <ZStack key={String(index)} modifiers={[frame({ width: size + 4, height: size + 4 }), background(flat ? 'transparent' : colors.page, shapes.circle())]}>{face(item, size)}</ZStack>)}</HStack>;
  };

  if (widgetFamily === 'accessoryCircular') return <ZStack modifiers={[containerBackground('transparent', 'widget'), widgetURL(url), accessibilityElement('ignore'), accessibilityLabel(`${title} ${short}`)]}>
    <AccessoryWidgetBackground />
    {arc(54, 6, 0, 1, 'rgba(255, 255, 255, 0.25)')}
    {arc(54, 6, -0.25, content.ring ? faces.filter((item) => item.filled).length / faces.length : 1, '#FFFFFF')}
    <Text modifiers={letters(20, '#FFFFFF', 1)}>{content.ring && !time ? '+' : String(count)}</Text>
  </ZStack>;

  // The names stay hidden on a locked phone when its owner wants that.
  if (widgetFamily === 'accessoryRectangular') return <HStack modifiers={[containerBackground('transparent', 'widget'), widgetURL(url), privacySensitive()]}>
    <VStack alignment="leading" spacing={1}>
      <Text modifiers={letters(16, '#FFFFFF', 2)}>{title}</Text>
      <Text modifiers={letters(14, soft, 1, 'semibold')}>{short}</Text>
    </VStack>
    <Spacer />
  </HStack>;

  // Before iOS 17 a widget has no margins and no background of its own.
  const whole = [...(widgetContentMargins ? [containerBackground(colors.page, 'widget')] : [padding({ all: 16 }), background(colors.page)]), widgetURL(url)];
  if (widgetFamily === 'systemSmall') return <HStack modifiers={whole}>
    <VStack alignment="leading" spacing={3}>
      <Text modifiers={letters(19, strong, 3)}>{title}</Text>
      <Text modifiers={letters(13, soft, 2, 'semibold')}>{short}</Text>
      <Spacer />
      {row(32)}
    </VStack>
    <Spacer />
  </HStack>;

  const several = !content.ring && faces.length > 1;
  return <HStack spacing={12} modifiers={whole}>
    <VStack alignment="leading" spacing={4}>
      <Text modifiers={letters(21, strong, 2)}>{title}</Text>
      <Text modifiers={letters(13, soft, 3, 'semibold')}>{text}</Text>
      <Spacer />
      {several ? row(46) : <HStack spacing={6}>{buttons.map((button, index) => <Link key={button.label} destination={button.url}>
        <Text modifiers={[...letters(14, flat ? strong : index ? colors.text : colors.onMain, 1), padding({ horizontal: 14, vertical: 9 }), background(flat ? `rgba(255, 255, 255, ${index ? 0.16 : 0.34})` : index ? colors.quiet : colors.main, shapes.capsule())]}>{button.label}</Text>
      </Link>)}</HStack>}
    </VStack>
    <Spacer />
    {content.ring ? ring(112) : several ? null : face(faces[0], 92)}
  </HStack>;
}

function Meetup({ color, title, text, time, there, all, asOf, faces, buttons }: MeetupContent, { isStale }: LiveActivityEnvironment) {
  'widget';
  const ink = '#17120F', white = '#FFFFFF', soft = 'rgba(255, 255, 255, 0.72)', quiet = 'rgba(255, 255, 255, 0.16)';
  const letters = (size: number, tone: string, weight: 'semibold' | 'heavy' = 'heavy') => [font({ size, weight, design: 'rounded' }), foregroundStyle(tone), lineLimit(1), minimumScaleFactor(0.7)];
  const arc = (size: number, width: number, start: number, part: number, tone: string) => {
    const length = Math.PI * (size - width);
    return <Circle modifiers={[foregroundStyle('transparent'), frame({ width: size, height: size }), strokeBorder({ color: tone, shape: 'circle', style: { lineWidth: width, dash: part < 1 ? [length * part, length] : [] } }), rotationEffect(start * 360)]} />;
  };
  /** Closes with everyone who is there. */
  const ring = (size: number, number: boolean) => <ZStack modifiers={[frame({ width: size, height: size })]}>
    {arc(size, size * 0.15, 0, 1, quiet)}
    {arc(size, size * 0.15, -0.25, there / all, color)}
    {number ? <Text modifiers={letters(size * 0.4, white)}>{String(there)}</Text> : null}
  </ZStack>;
  const face = ({ image, color: behind, letter }: WidgetFace, size: number) => <ZStack modifiers={[frame({ width: size, height: size }), background(behind, shapes.circle())]}>
    {image ? <Image uiImage={image} modifiers={[resizable(), frame({ width: size * 0.88, height: size * 0.88 }), offset({ y: size * 0.03 })]} /> : <Text modifiers={letters(size * 0.44, letter.startsWith('+') ? white : ink)}>{letter}</Text>}
  </ZStack>;
  const everyone = <HStack spacing={0}>{faces.map((item, index) => <VStack key={String(index)} spacing={1} modifiers={[frame({ width: 53 })]}>
    <ZStack modifiers={[frame({ width: 34, height: 34 }), opacity(item.there ? 1 : 0.6)]}>{item.there ? arc(34, 2.5, 0, 1, color) : null}{face(item, item.there ? 27 : 34)}</ZStack>
    <Text modifiers={letters(11, item.there ? color : soft, 'semibold')}>{item.label || ' '}</Text>
  </VStack>)}</HStack>;
  const answers = buttons.length ? <HStack spacing={8}>{buttons.map((button, index) => <Link key={button.label} destination={button.url}>
    <Text modifiers={[...letters(14, index ? white : ink), padding({ horizontal: 18, vertical: 7 }), background(index ? quiet : color, shapes.capsule())]}>{button.label}</Text>
  </Link>)}</HStack> : null;
  // Nobody tells iOS what happened since the app was last open, so it says how old this is.
  const note = isStale ? `${text}. ${asOf}` : text;
  const names = <VStack alignment="leading" spacing={1}>
    <Text modifiers={letters(17, white)}>{title}</Text>
    <Text modifiers={letters(13, soft, 'semibold')}>{note}</Text>
  </VStack>;
  // iOS cuts off everything above 160 points.
  return {
    banner: <VStack alignment="leading" spacing={8} modifiers={[padding({ horizontal: 16, vertical: 12 }), activityBackgroundTint(ink), privacySensitive()]}>
      <HStack>{names}<Spacer />{ring(38, true)}</HStack>
      <HStack modifiers={[offset({ x: -9 })]}>{everyone}</HStack>
      {answers}
    </VStack>,
    compactLeading: ring(22, false),
    compactTrailing: <Text modifiers={letters(14, color)}>{time}</Text>,
    minimal: ring(22, false),
    expandedLeading: ring(38, true),
    expandedTrailing: <Text modifiers={letters(17, color)}>{time}</Text>,
    expandedCenter: <Text modifiers={letters(17, white)}>{title}</Text>,
    expandedBottom: <VStack spacing={8}>{everyone}{answers}</VStack>,
  };
}

/** The first name has to be the one in app.json. */
export const todayWidget = createWidget('TodayWidget', TodayWidget);
export const meetupActivity = createLiveActivity('Meetup', Meetup);
