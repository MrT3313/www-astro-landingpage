import { RawAStarSearch, type AStarSearch, type Grid, type Node, type PathResult } from '../../../algorithms/search/index';
import type { GridMap } from './generateMap';

export interface SearchStats {
  explored: number;
  pathLength: number; // In steps, so one less than the number of cells
}

// Each search adds one tweak to the one before it
export interface Comparison {
  raw: SearchStats; // Its path is always the shortest possible
  tieBreak: SearchStats;
  ours: SearchStats; // Tie-break plus staying near the target
  skipped: Node[]; // Cells raw A* searched and ours didn't
}

const getStats = ({ path, searchSteps }: PathResult): SearchStats => ({
  explored: searchSteps.length,
  pathLength: path.length - 1,
});

// Runs our search, its tie-break alone and raw A* on the same map. Returns null when
// the map has no path.
export function compareSearches(
  map: GridMap,
  grid: Grid,
  searchAlgorithm: typeof AStarSearch
): { result: PathResult; comparison: Comparison } | null {
  const { start, end, searchWalls } = map;
  const result = new searchAlgorithm(grid, searchWalls).findPath(start, end, grid.cols, grid.rows);
  if (result.path.length === 0) return null;

  const tieBreak = new searchAlgorithm(grid, searchWalls, false).findPath(start, end, grid.cols, grid.rows);
  const raw = new RawAStarSearch(grid, searchWalls).findPath(start, end, grid.cols, grid.rows);
  const explored = new Set(result.searchSteps.map(({ x, y }) => `${x},${y}`));

  return {
    result,
    comparison: {
      raw: getStats(raw),
      tieBreak: getStats(tieBreak),
      ours: getStats(result),
      skipped: raw.searchSteps.filter(({ x, y }) => !explored.has(`${x},${y}`)),
    },
  };
}
