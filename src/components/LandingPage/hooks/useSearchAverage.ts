import { useState, useEffect } from 'react';
import type { AStarSearch, Grid } from '../../../algorithms/search/index';
import { calculateTerminalBounds } from '../utils/terminalSizing';
import { generateMap } from '../utils/generateMap';
import { compareSearches } from '../utils/compareSearches';

const MAP_COUNT = 100;
const BURST_MS = 8; // Half a frame, so the animation stays smooth

export interface SearchAverage {
  explored: number;
  rawExplored: number;
  percentShortest: number;
}

// Compares both searches on random maps of the visitor's grid size. Runs in short
// bursts so the page stays responsive, and returns null until all are done.
export function useSearchAverage(
  grid: Grid,
  iconCount: number,
  searchAlgorithm: typeof AStarSearch,
  enabled: boolean
) {
  const [average, setAverage] = useState<SearchAverage | null>(null);

  useEffect(() => {
    setAverage(null);
    if (!enabled || grid.cols === 0 || grid.rows === 0) return;

    const terminal = calculateTerminalBounds(grid, window.innerWidth);
    let maps = 0;
    let explored = 0;
    let rawExplored = 0;
    let shortest = 0;
    let timer: ReturnType<typeof setTimeout>;

    const runMap = () => {
      const comparison = compareSearches(generateMap(grid, terminal, iconCount), grid, searchAlgorithm)?.comparison;

      // Maps without a path are skipped, same as on screen
      if (comparison) {
        maps++;
        explored += comparison.explored;
        rawExplored += comparison.rawExplored;
        if (comparison.pathLength === comparison.rawPathLength) shortest++;
      }
    };

    const runBurst = () => {
      const burstEnd = performance.now() + BURST_MS;
      do {
        runMap();
      } while (maps < MAP_COUNT && performance.now() < burstEnd);

      if (maps < MAP_COUNT) {
        timer = setTimeout(runBurst, 10);
      } else {
        setAverage({
          explored: Math.round(explored / maps),
          rawExplored: Math.round(rawExplored / maps),
          percentShortest: Math.round((shortest / maps) * 100),
        });
      }
    };

    timer = setTimeout(runBurst, 10);
    return () => clearTimeout(timer);
  }, [grid, iconCount, searchAlgorithm, enabled]);

  return average;
}
