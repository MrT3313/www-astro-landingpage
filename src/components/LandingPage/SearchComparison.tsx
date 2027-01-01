import type { ReactNode } from 'react';
import cx from 'classnames';
import type { Comparison } from './utils/compareSearches';
import type { SearchAverage } from './hooks/useSearchAverage';

interface SearchComparisonProps {
  comparison: Comparison | null; // null until this map's path has been drawn
  average: SearchAverage | null; // null until all of its maps have been run
}

// The swatches match the cells on the grid, so the headings double as the legend
function Swatch({ className }: { className: string }) {
  return <span className={cx("inline-block w-2.5 h-2.5 mr-1 border rounded-[2px]", className)} />;
}

// Phones only have room for the short version
function Label({ short, full }: { short: string; full: string }) {
  return (
    <>
      <span className="md:hidden">{short}</span>
      <span className="hidden md:inline">{full}</span>
    </>
  );
}

interface RowProps {
  label: ReactNode;
  ours: ReactNode;
  raw: ReactNode;
}

function Row({ label, ours, raw }: RowProps) {
  return (
    <tr>
      <th scope="row" className="font-normal text-left md:min-w-[18ch]">{label}</th>
      <td className="text-right pl-2 md:pl-6">{ours}</td>
      <td className="text-right pl-2 md:pl-6">{raw}</td>
    </tr>
  );
}

// Shows the average while a search is running, then this map's result once it's done
export default function SearchComparison({ comparison, average }: SearchComparisonProps) {
  return (
    <div>
      <div className="text-terminal-command text-sm">$ astar --compare</div>
      <table className="w-full md:w-auto text-[11px] leading-4 md:text-sm md:leading-5 text-terminal-output whitespace-nowrap">
        <thead>
          <tr className="text-white">
            <th scope="col" className="font-normal text-left">
              {comparison ? 'this map' : <Label short="100-map avg" full="avg of 100 maps" />}
            </th>
            <th scope="col" className="font-normal text-right pl-2 md:pl-6">
              <Swatch className="bg-grid-cell-resting border-grid-cell-selected" />
              ours
            </th>
            <th scope="col" className="font-normal text-right pl-2 md:pl-6">
              <Swatch className="border-dashed border-grid-cell-skipped" />
              raw A*
            </th>
          </tr>
        </thead>
        <tbody>
          <Row
            label={<Label short="searched" full="squares searched" />}
            ours={comparison?.explored ?? average?.explored ?? '...'}
            raw={comparison?.rawExplored ?? average?.rawExplored ?? '...'}
          />
          {comparison ? (
            <Row label="path length" ours={comparison.pathLength} raw={comparison.rawPathLength} />
          ) : (
            <Row
              label={<Label short="shortest" full="found shortest" />}
              ours={average ? `${average.percentShortest}%` : '...'}
              raw="100%" // Raw A* always finds a shortest path
            />
          )}
        </tbody>
      </table>
    </div>
  );
}
