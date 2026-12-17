import { DARTBOARD_ORDER } from '../games/types';
import { RADII, polar } from '../vision/board';
import { Mat3, Point, apply } from '../vision/homography';

const RINGS = [
  RADII.innerBull, RADII.outerBull, RADII.tripleInner,
  RADII.tripleOuter, RADII.doubleInner, RADII.doubleOuter,
];
const ANGLES = Array.from({ length: 73 }, (_, i) => i * 5);

function toPath(points: Point[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/** Zeichnet das erkannte Board als SVG-Inhalt in Bildkoordinaten. */
function BoardOverlay({ H, color = '#22d3ee' }: { H: Mat3; color?: string }) {
  const at = (angle: number, radius: number) => {
    const p = polar(angle, radius);
    return apply(H, p.x, p.y);
  };
  const size = Math.abs(at(90, 100).x - at(270, 100).x) / 200;

  return (
    <g pointerEvents="none">
      <g fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke">
        {RINGS.map((r) => (
          <polyline key={r} points={toPath(ANGLES.map((a) => at(a, r)))} vectorEffect="non-scaling-stroke" />
        ))}
        {DARTBOARD_ORDER.map((n, i) => (
          <polyline
            key={n}
            points={toPath([at(i * 18 + 9, RADII.outerBull), at(i * 18 + 9, RADII.doubleOuter)])}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {DARTBOARD_ORDER.map((n, i) => {
        const p = at(i * 18, 197);
        return (
          <text
            key={n}
            x={p.x}
            y={p.y}
            fontSize={size * (n === 20 ? 34 : 22)}
            fontWeight="bold"
            fill={n === 20 ? '#facc15' : color}
            stroke="#000"
            strokeWidth={size * 4}
            paintOrder="stroke"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {n}
          </text>
        );
      })}
    </g>
  );
}

export default BoardOverlay;
