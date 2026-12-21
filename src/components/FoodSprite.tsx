import type { SpriteName } from '../../shared/types';
import { getSpriteRects } from '../sprites/pixelSprites';

interface FoodSpriteProps {
  name: SpriteName;
  size?: number;
  className?: string;
}

export function FoodSprite({ name, size = 32, className = '' }: FoodSpriteProps) {
  const rects = getSpriteRects(name);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
      className={className ? `inline-block shrink-0 ${className}` : 'inline-block shrink-0'}
    >
      {rects.map((rect) => (
        <rect
          key={`${rect.y}-${rect.x}`}
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={1}
          fill={rect.fill}
        />
      ))}
    </svg>
  );
}
