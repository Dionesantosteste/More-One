import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

export type IconName =
  | 'sun' | 'flag' | 'bolt' | 'people' | 'chart' | 'plus' | 'check' | 'chevron-right' | 'chevron-left'
  | 'close' | 'flame' | 'alarm' | 'lock' | 'send' | 'mic' | 'refresh' | 'user' | 'trash' | 'qr' | 'share' | 'camera' | 'sparkle'
  | 'eye' | 'eye-off' | 'mail' | 'moon' | 'sunrise' | 'alert' | 'list' | 'repeat';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  /** Preenchimento de destaque (aba ativa). */
  fill?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color = colors.ink, fill = 'none', strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={4.5} {...p} fill={fill} />
          <Path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" {...p} />
        </>
      )}
      {name === 'flag' && (
        <>
          <Path d="M5 4h11l-2 4 2 4H5z" {...p} fill={fill} />
          <Path d="M5 21V4" {...p} />
        </>
      )}
      {name === 'bolt' && <Path d="M13 2 4 14h7l-1 8 9-12h-7z" {...p} fill={fill} />}
      {name === 'people' && (
        <>
          <Circle cx={9} cy={8} r={3.5} {...p} fill={fill} />
          <Circle cx={17} cy={9} r={2.8} {...p} />
          <Path d="M2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5M15.5 14.6c2.8-.3 5.2 1.4 6 4.6" {...p} />
        </>
      )}
      {name === 'chart' && <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...p} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />}
      {name === 'chevron-right' && <Path d="M9 6l6 6-6 6" {...p} />}
      {name === 'chevron-left' && <Path d="M15 6l-6 6 6 6" {...p} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" {...p} />}
      {name === 'flame' && (
        <Path d="M12 2c1 4-3 5.5-3 9a3 3 0 0 0 6 0c0-1.2-.5-2-1-3 2.5 1 5 4 5 7.5A7 7 0 0 1 5 15.5C5 9.5 10 7 12 2z" fill={color} />
      )}
      {name === 'alarm' && (
        <>
          <Circle cx={12} cy={13} r={8} {...p} />
          <Path d="M12 9v4l2.5 2.5M5 3 2 6M19 3l3 3" {...p} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect x={4} y={10} width={16} height={11} rx={3} {...p} />
          <Path d="M8 10V7a4 4 0 0 1 8 0v3" {...p} />
        </>
      )}
      {name === 'send' && <Path d="M12 19V5M5 12l7-7 7 7" {...p} />}
      {name === 'mic' && (
        <>
          <Rect x={9} y={3} width={6} height={11} rx={3} {...p} />
          <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" {...p} />
        </>
      )}
      {name === 'refresh' && <Path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" {...p} />}
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" {...p} />
        </>
      )}
      {name === 'trash' && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...p} />}
      {name === 'qr' && (
        <>
          <Rect x={3} y={3} width={7} height={7} rx={1.5} {...p} />
          <Rect x={14} y={3} width={7} height={7} rx={1.5} {...p} />
          <Rect x={3} y={14} width={7} height={7} rx={1.5} {...p} />
          <Path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" {...p} />
        </>
      )}
      {name === 'share' && <Path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" {...p} />}
      {name === 'camera' && (
        <>
          <Path d="M4 8h3l2-3h6l2 3h3v11H4z" {...p} />
          <Circle cx={12} cy={13} r={3.5} {...p} />
        </>
      )}
      {name === 'sparkle' && <Path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" {...p} fill={fill} />}
      {name === 'eye' && (
        <>
          <Path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" {...p} />
          <Circle cx={12} cy={12} r={3} {...p} />
        </>
      )}
      {name === 'eye-off' && (
        <Path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" {...p} />
      )}
      {name === 'moon' && <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" {...p} fill={fill} />}
      {name === 'sunrise' && <Path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4M7 16a5 5 0 0 1 10 0M3 20h18" {...p} />}
      {name === 'alert' && <Path d="M12 9v4M12 16.5v.5M10.3 4.2 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" {...p} />}
      {name === 'list' && <Path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" {...p} />}
      {name === 'repeat' && <Path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" {...p} />}
      {name === 'mail' && (
        <>
          <Rect x={3} y={5} width={18} height={14} rx={3} {...p} />
          <Path d="M4 7l8 6 8-6" {...p} />
        </>
      )}
    </Svg>
  );
}
