import { useState, useEffect } from 'react';
import type { AStarSearch, Grid } from '../../../algorithms/search/index';
import { calculateTerminalBounds } from '../utils/terminalSizing';
import { generateMap } from '../utils/generateMap';
import { compareSearches } from '../utils/compareSearches';

const MAP_COUNT = 100;

export interface SearchAverage {
  maps: number;
  percentFewer: number;
  percentShortest: number;
}

// Compares both searches on random maps of the visitor's grid size. Runs one map
// at a time so the page stays responsive, and returns null until all are done.
export function useSearchAverage(grid: Grid, socialCount: number, searchAlgorithm: typeof AStarSearch) {
  const [average, setAverage] = useState<SearchAverage | null>(null);

  useEffect(() => {
    setAverage(null);
    if (grid.cols === 0 || grid.rows === 0) return;

    const terminal = calculateTerminalBounds(grid, window.innerWidth);
    let maps = 0;
    let explored = 0;
    let rawExplored = 0;
    let shortest = 0;
    let timer: ReturnType<typeof setTimeout>;

    const runNext = () => {
      const comparison = compareSearches(generateMap(grid, terminal, socialCount), grid, searchAlgorithm)?.comparison;

      // Maps without a path are skipped, same as on screen
      if (comparison) {
        maps++;
        explored += comparison.explored;
        rawExplored += comparison.rawExplored;
        if (comparison.extraSteps === 0) shortest++;
      }

      if (maps < MAP_COUNT) {
        timer = setTimeout(runNext, 10);
      } else {
        setAverage({
          maps,
          percentFewer: Math.round((1 - explored / rawExplored) * 100),
          percentShortest: Math.round((shortest / maps) * 100),
        });
      }
    };

    timer = setTimeout(runNext, 10);
    return () => clearTimeout(timer);
  }, [grid, socialCount, searchAlgorithm]);

  return average;
}
