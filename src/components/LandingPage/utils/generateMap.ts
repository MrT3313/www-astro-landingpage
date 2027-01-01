import type { Node, Grid, Wall } from '../../../algorithms/search/types/index';

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GridMap {
  iconPositions: Node[]; // Top-left cell of each 2x2 icon that could be placed
  randomWalls: Wall[]; // The walls that render gray
  searchWalls: Wall[]; // Everything the search has to avoid: random walls, icons and terminal
  start: Node;
  end: Node;
}

const WALL_DENSITY = 0.30;

export function generateMap(grid: Grid, terminal: Bounds, iconCount: number): GridMap {
  const { cols, rows } = grid;
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set<string>();
  const searchWalls: Wall[] = [];

  const block = (x: number, y: number) => {
    blocked.add(key(x, y));
    searchWalls.push([x, y]);
  };

  for (let y = terminal.y; y < terminal.y + terminal.height; y++) {
    for (let x = terminal.x; x < terminal.x + terminal.width; x++) {
      block(x, y);
    }
  }

  // 1. Place icons first, each on a clear 2x2 area
  const iconPositions: Node[] = [];
  for (let i = 0; i < iconCount; i++) {
    for (let attempts = 0; attempts < 500; attempts++) {
      const x = Math.floor(Math.random() * (cols - 1));
      const y = Math.floor(Math.random() * (rows - 1));
      const cells: Wall[] = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
      if (cells.some(([cx, cy]) => blocked.has(key(cx, cy)))) continue;

      cells.forEach(([cx, cy]) => block(cx, cy));
      iconPositions.push({ x, y });
      break;
    }
  }

  const getRandomOpenPoint = (): Node => {
    let x, y;
    let attempts = 0;
    do {
      x = Math.floor(Math.random() * cols);
      y = Math.floor(Math.random() * rows);
      attempts++;
    } while (blocked.has(key(x, y)) && attempts < 1000);
    return { x, y };
  };

  // 2. Fill part of the remaining space with random walls
  const availableCells = cols * rows - terminal.width * terminal.height - iconPositions.length * 4;
  const randomWalls: Wall[] = [];
  for (let i = 0; i < Math.floor(availableCells * WALL_DENSITY); i++) {
    const { x, y } = getRandomOpenPoint();
    block(x, y);
    randomWalls.push([x, y]);
  }

  // 3. Place start and end on different open cells
  const start = getRandomOpenPoint();
  blocked.add(key(start.x, start.y));
  return { iconPositions, randomWalls, searchWalls, start, end: getRandomOpenPoint() };
}
