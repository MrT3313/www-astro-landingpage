import { getLocalRadius, type Grid, type Node } from '../../algorithms/search/index';

interface LocalAreaProps {
  target: Node;
  grid: Grid;
  cellWidth: number;
  cellHeight: number;
}

// Outlines the cells the search treats as near the target. Distance is steps across
// plus steps down, so the area is a stepped diamond, cut off at the edges of the grid.
export default function LocalArea({ target, grid, cellWidth, cellHeight }: LocalAreaProps) {
  const radius = getLocalRadius(grid.cols, grid.rows);
  const left: string[] = [];
  const right: string[] = [];

  const firstRow = Math.max(target.y - radius, 0);
  const lastRow = Math.min(target.y + radius, grid.rows - 1);
  for (let y = firstRow; y <= lastRow; y++) {
    const reach = radius - Math.abs(y - target.y);
    const x1 = Math.max(target.x - reach, 0) * cellWidth;
    const x2 = Math.min(target.x + reach + 1, grid.cols) * cellWidth;
    const top = y * cellHeight;
    const bottom = top + cellHeight;
    right.push(`${x2},${top}`, `${x2},${bottom}`);
    left.push(`${x1},${top}`, `${x1},${bottom}`);
  }

  return (
    <polygon
      points={[...right, ...left.reverse()].join(' ')}
      fill="var(--color-grid-local-area-fill)"
      stroke="var(--color-grid-local-area-border)"
      strokeWidth="2"
      strokeDasharray="6 4"
      pointerEvents="none"
    />
  );
}
