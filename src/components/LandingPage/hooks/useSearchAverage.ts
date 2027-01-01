import { useState, useEffect } from 'react';
import type { AStarSearch, Grid } from '../../../algorithms/search/index';
import { calculateTerminalBounds } from '../utils/terminalSizing';
import { generateMap } from '../utils/generateMap';
import { compareSearches } from '../utils/compareSearches';

const MAP_COUNT = 100;
const BURST_MS = 8; // Half a frame, so the animation stays smooth

const SEARCHES = ['raw', 'tieBreak', 'ours'] as const;

export type SearchAverage = Record<typeof SEARCHES[number], { explored: number; percentShortest: number }>;

// Compares the searches on random maps of the visitor's grid size. Runs in short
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
    const explored = { raw: 0, tieBreak: 0, ours: 0 };
    const shortest = { raw: 0, tieBreak: 0, ours: 0 };
    let timer: ReturnType<typeof setTimeout>;

    const runMap = () => {
      const comparison = compareSearches(generateMap(grid, terminal, iconCount), grid, searchAlgorithm)?.comparison;

      // Maps without a path are skipped, same as on screen
      if (comparison) {
        maps++;
        for (const search of SEARCHES) {
          explored[search] += comparison[search].explored;
          if (comparison[search].pathLength === comparison.raw.pathLength) shortest[search]++;
        }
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
        const getAverage = (search: typeof SEARCHES[number]) => ({
          explored: Math.round(explored[search] / maps),
          percentShortest: Math.round((shortest[search] / maps) * 100),
        });
        setAverage({ raw: getAverage('raw'), tieBreak: getAverage('tieBreak'), ours: getAverage('ours') });
      }
    };

    timer = setTimeout(runBurst, 10);
    return () => clearTimeout(timer);
  }, [grid, iconCount, searchAlgorithm, enabled]);

  return average;
}
