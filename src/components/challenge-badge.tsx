import Svg, { Circle, G, Path } from 'react-native-svg';

import { badgeFor, ringDash } from '@/lib/badge';
import type { Journey } from '@/types';

const R = 46;
const C = 2 * Math.PI * R;

interface Props {
  journey: Pick<Journey, 'id' | 'category' | 'durationDays'>;
  size?: number;
  /** Dias concluídos; quando informado, o anel acende até esse ponto. */
  done?: number;
  /** Cor do anel apagado (padrão: a cor da medalha, translúcida). */
  trackColor?: string;
}

/** Medalha do desafio: disco com ícone e um anel com um segmento por dia. */
export function ChallengeBadge({ journey, size = 96, done, trackColor }: Props) {
  const { icon, tone } = badgeFor(journey);
  const dash = ringDash(C, journey.durationDays);
  const pct = done == null ? 0 : Math.max(0, Math.min(1, done / journey.durationDays));
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle
        cx={50}
        cy={50}
        r={R}
        fill="none"
        stroke={trackColor ?? tone.main}
        strokeOpacity={trackColor ? 1 : 0.4}
        strokeWidth={4}
        strokeDasharray={dash}
        transform="rotate(-90 50 50)"
      />
      {pct > 0 ? (
        <Circle
          cx={50}
          cy={50}
          r={R}
          fill="none"
          stroke={tone.main}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={`${(C * pct).toFixed(1)} ${C}`}
          transform="rotate(-90 50 50)"
        />
      ) : null}
      <Circle cx={50} cy={50} r={36} fill={tone.main} />
      <G transform="translate(32 32) scale(1.5)">
        <Path d={icon} fill="none" stroke={tone.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}
