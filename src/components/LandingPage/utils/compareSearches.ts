import { RawAStarSearch, type AStarSearch, type Grid, type Node, type PathResult } from '../../../algorithms/search/index';
import type { GridMap } from './generateMap';

export interface Comparison {
  explored: number;
  rawExplored: number;
  extraSteps: number; // How much longer our path is than the shortest one
  skipped: Node[]; // Cells raw A* searched and ours didn't
}

// Runs our search and raw A* on the same map. Returns null when the map has no path.
export function compareSearches(
  map: GridMap,
  grid: Grid,
  searchAlgorithm: typeof AStarSearch
): { result: PathResult; comparison: Comparison } | null {
  const { start, end, searchWalls } = map;
  const result = new searchAlgorithm(grid, searchWalls).findPath(start, end, grid.cols, grid.rows);
  if (result.path.length === 0) return null;

  const raw = new RawAStarSearch(grid, searchWalls).findPath(start, end, grid.cols, grid.rows);
  const explored = new Set(result.searchSteps.map(({ x, y }) => `${x},${y}`));

  return {
    result,
    comparison: {
      explored: result.searchSteps.length,
      rawExplored: raw.searchSteps.length,
      // Raw A* always finds a shortest path, so its length is the one to beat
      extraSteps: result.path.length - raw.path.length,
      skipped: raw.searchSteps.filter(({ x, y }) => !explored.has(`${x},${y}`)),
    },
  };
}
