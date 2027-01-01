import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import cx from 'classnames';
import type { Comparison } from './utils/compareSearches';
import type { SearchAverage } from './hooks/useSearchAverage';

interface ComparisonPanelProps {
  terminalBounds: { x: number; y: number; width: number; height: number };
  cellWidth: number;
  cellHeight: number;
  comparison: Comparison | null; // null until this map's path starts drawing
  average: SearchAverage | null; // null until all of its maps have been run
  onClose: () => void;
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

// How far ours is from raw A*, e.g. "-24%"
function formatDifference(ours: number, raw: number) {
  const percent = Math.round(((ours - raw) / raw) * 100);
  return `${percent > 0 ? '+' : ''}${percent}%`;
}

interface RowProps {
  label: ReactNode;
  explored?: number; // Missing until the average is ready
  rawExplored?: number; // Left out on raw A*'s own row
  path?: string;
}

function Row({ label, explored, rawExplored, path }: RowProps) {
  return (
    <tr>
      <th scope="row" className="font-normal text-left">{label}</th>
      <td className="text-right pl-1 md:pl-6">
        {explored ?? '...'}{' '}
        {/* Fixed width, so the values stay lined up */}
        <span className="inline-block min-w-[4ch] text-white">
          {explored !== undefined && rawExplored !== undefined && formatDifference(explored, rawExplored)}
        </span>
      </td>
      <td className="text-right pl-1 md:pl-6">{path ?? '...'}</td>
    </tr>
  );
}

// Opens over the terminal, which the search already avoids, so it never hides the map.
// Shows the average while a search is running, then this map's result as its path is drawn.
export default function ComparisonPanel({
  terminalBounds,
  cellWidth,
  cellHeight,
  comparison,
  average,
  onClose,
}: ComparisonPanelProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const rawExplored = (comparison ?? average)?.raw.explored;
  const getValues = (search: 'raw' | 'tieBreak' | 'ours') => ({
    explored: (comparison ?? average)?.[search].explored,
    path: comparison
      ? `${comparison[search].pathLength}`
      : average ? `${average[search].percentShortest}%` : undefined,
  });

  return (
    <div
      role="dialog"
      aria-label="How this search works"
      className="absolute z-20 flex flex-col bg-black border border-mock-terminal-border rounded-sm"
      style={{
        left: `${terminalBounds.x * cellWidth}px`,
        top: `${terminalBounds.y * cellHeight}px`,
        width: `${terminalBounds.width * cellWidth}px`,
        minHeight: `${terminalBounds.height * cellHeight}px`,
        boxShadow: '0 0 20px var(--color-mock-terminal-shadow)',
      }}
    >
      <div className="flex items-center justify-between pl-3 md:pl-4 border-b border-mock-terminal-border">
        <span className="text-terminal-command text-sm">$ astar --compare</span>
        <button
          type="button"
          autoFocus
          aria-label="Close"
          onClick={onClose}
          className="p-3 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col flex-1 justify-center gap-2 md:gap-3 px-3 md:px-4 py-1.5 md:py-3 text-[11px] leading-4 md:text-sm md:leading-5 text-terminal-output">
        <p>
          This is A* with two tweaks. Ties go to the square closest to the target.
          Once{' '}
          <span className="text-grid-end-cell-border border-b border-dashed">near the target</span>
          , it looks there first, but can miss the shortest path.
        </p>
        <table className="w-full md:w-auto md:self-start whitespace-nowrap">
          <thead>
            <tr className="text-white">
              <th scope="col" className="font-normal text-left">
                {comparison ? 'this map' : <Label short="avg of 100" full="avg of 100 maps" />}
              </th>
              <th scope="col" className="font-normal text-right pl-1 md:pl-6">
                <Label short="searched" full="squares searched" />
              </th>
              <th scope="col" className="font-normal text-right pl-1 md:pl-6">
                {comparison ? <Label short="path" full="path length" /> : <Label short="shortest" full="found shortest" />}
              </th>
            </tr>
          </thead>
          <tbody>
            <Row
              label={<><Swatch className="border-dashed border-grid-cell-skipped" />raw A*</>}
              {...getValues('raw')}
            />
            <Row
              label={<><Swatch className="border-transparent" /><Label short="tie-break" full="+ tie-break" /></>}
              {...getValues('tieBreak')}
              rawExplored={rawExplored}
            />
            <Row
              label={
                <>
                  <Swatch className="bg-grid-cell-resting border-grid-cell-selected" />
                  <Label short="ours" full="+ near target (ours)" />
                </>
              }
              {...getValues('ours')}
              rawExplored={rawExplored}
            />
          </tbody>
        </table>
      </div>
    </div>
  );
}
