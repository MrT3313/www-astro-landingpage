import cx from 'classnames';
import type { Comparison } from './utils/compareSearches';
import type { SearchAverage } from './hooks/useSearchAverage';

export interface SearchComparisonProps {
  exploredSoFar: number;
  comparison: Comparison | null; // null while the search is still being animated
  average: SearchAverage | null;
}

// The swatches match the cells on the grid, so this doubles as the legend
function Swatch({ className }: { className: string }) {
  return <span className={cx("inline-block w-2.5 h-2.5 mr-1.5 border rounded-[2px]", className)} />;
}

const ROW = "flex flex-wrap gap-x-3 sm:gap-x-4";

export default function SearchComparison({ exploredSoFar, comparison, average }: SearchComparisonProps) {
  return (
    <div className="text-xs sm:text-sm">
      <div className="text-terminal-command text-sm">$ astar --compare</div>
      <div className="text-terminal-output whitespace-nowrap">
        <div className={ROW}>
          <span>
            <Swatch className="bg-grid-cell-resting border-grid-cell-selected" />
            {comparison?.explored ?? exploredSoFar} explored
          </span>
          {comparison && (
            <>
              <span>
                <Swatch className="border-dashed border-grid-cell-skipped" />
                {comparison.rawExplored} raw A*
              </span>
              <span>
                {comparison.extraSteps === 0 ? 'shortest path' : `path +${comparison.extraSteps} vs shortest`}
              </span>
            </>
          )}
        </div>
        <div className={ROW}>
          {average ? (
            <>
              <span>{average.maps} maps:</span>
              <span>
                {Math.abs(average.percentFewer)}% {average.percentFewer >= 0 ? 'fewer' : 'more'}
              </span>
              <span>{average.percentShortest}% shortest</span>
            </>
          ) : (
            <span>averaging...</span>
          )}
        </div>
      </div>
    </div>
  );
}
