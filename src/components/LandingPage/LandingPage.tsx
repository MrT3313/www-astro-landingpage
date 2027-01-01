import React, { useState, useEffect, useRef, useCallback } from 'react';
import MockTerminal from './MockTerminal';
import { AStarSearch } from '../../algorithms/search/index';
import ComparisonPanel from './ComparisonPanel';
import LocalArea from './LocalArea';
import { useSearchAverage } from './hooks/useSearchAverage';
import { calculateTerminalBounds } from './utils/terminalSizing';
import { generateMap } from './utils/generateMap';
import { compareSearches, type Comparison } from './utils/compareSearches';
import type { Node, Grid, Wall } from '../../algorithms/search/types/index';
import { Github, Linkedin, Mail, FileText, Route, type LucideIcon } from 'lucide-react';
import cx from 'classnames';

interface LandingPageProps {
  debug?: boolean;
  searchAlgorithm?: typeof AStarSearch;
}

interface IconNode {
  id: string;
  x: number;
  y: number;
  icon: LucideIcon;
  url?: string; // Without one, the icon opens the comparison panel
  label: string;
}

// Configuration for your social links
const SOCIAL_LINKS = [
  { id: 'github', icon: Github, url: 'https://github.com/MrT3313', label: 'GitHub' },
  { id: 'linkedin', icon: Linkedin, url: 'https://www.linkedin.com/in/reedturgeon/', label: 'LinkedIn' },
  { id: 'email', icon: Mail, url: 'mailto:rturgeon@iu.edu', label: 'rturgeon@iu.edu' },
  // { id: 'resume', icon: FileText, url: '/resume.pdf', label: 'Resume' },
];

// Everything that gets a 2x2 spot on the grid
const GRID_ICONS: Omit<IconNode, 'x' | 'y'>[] = [
  ...SOCIAL_LINKS,
  { id: 'comparison', icon: Route, label: 'How this search works' },
];

export default function LandingPage({ debug = false, searchAlgorithm = AStarSearch }: LandingPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [cellWidth, setCellWidth] = useState(40);
  const [cellHeight, setCellHeight] = useState(40);
  const [grid, setGrid] = useState<Grid>({ cols: 0, rows: 0 });
  
  // State for grid items
  const [dynamicWalls, setDynamicWalls] = useState<Wall[]>([]);
  const [iconNodes, setIconNodes] = useState<IconNode[]>([]);
  const [terminalBounds, setTerminalBounds] = useState({ x: 0, y: 0, width: 0, height: 0 });
  
  const [startPoint, setStartPoint] = useState<Node | null>(null);
  const [endPoint, setEndPoint] = useState<Node | null>(null);
  const [searchedNodes, setSearchedNodes] = useState<Node[]>([]);
  const [finalPath, setFinalPath] = useState<Node[]>([]);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [isWiping, setIsWiping] = useState(false);
  const [searchSpeed, setSearchSpeed] = useState(250);
  const [pathSpeed, setPathSpeed] = useState(100);
  
  // Store complete data
  const allSearchStepsRef = useRef<Node[]>([]);
  const allPathNodesRef = useRef<Node[]>([]);
  
  // Current index being displayed
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0);
  const [currentPathIndex, setCurrentPathIndex] = useState(0);
  
  // Comparison panel. The average is only worked out once someone has opened it.
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [hasOpenedPanel, setHasOpenedPanel] = useState(false);
  const searchAverage = useSearchAverage(grid, GRID_ICONS.length, searchAlgorithm, hasOpenedPanel);

  const openPanel = () => {
    setIsPanelOpen(true);
    setHasOpenedPanel(true);
  };
  const closePanel = useCallback(() => setIsPanelOpen(false), []);

  // Phase control
  const [phase, setPhase] = useState('SETUP');
  const hasStartedRef = useRef(false);
  
  // Resize handling
  const [isResizing, setIsResizing] = useState(false);
  const initialDimensionsRef = useRef({ width: 0, height: 0 });

  // Scroll handling
  const isScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Calculate grid dimensions
  const updateDimensions = () => {
    if (containerRef.current) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      setDimensions({ width, height });

      const targetCellSize = 25
      const cols = Math.floor(width / targetCellSize);
      const rows = Math.floor(height / targetCellSize);
      
      // Calculate exact cell dimensions to fill viewport perfectly
      const cWidth = width / cols;
      const cHeight = height / rows;
      
      setCellWidth(cWidth);
      setCellHeight(cHeight);
      setGrid({ cols, rows });
      
      return { width, height };
    }
    return null;
  };

  // Initial setup
  useEffect(() => {
    const dims = updateDimensions();
    if (dims) {
      initialDimensionsRef.current = dims;
    }
  }, []);

  // Detect resize with debounce
  useEffect(() => {
    let resizeTimeout: ReturnType<typeof setTimeout> | null = null;
    
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      // Check if dimensions actually changed significantly (more than 5px)
      const widthChanged = Math.abs(width - initialDimensionsRef.current.width) > 5;
      const heightChanged = Math.abs(height - initialDimensionsRef.current.height) > 5;
      
      if (widthChanged || heightChanged) {
        if (resizeTimeout) {
          clearTimeout(resizeTimeout);
        }
        
        if (!isResizing) {
          if (debug) console.log('🟠 RESIZE START - Dimensions changed');
          setIsResizing(true);
        }
        
        resizeTimeout = setTimeout(() => {
          if (debug) console.log('🟠 RESIZE END - Resizing stopped');
          setIsResizing(false);
          
          const newDims = updateDimensions();
          if (newDims) {
            initialDimensionsRef.current = newDims;
          }
          
          hasStartedRef.current = false;
          setPhase('SETUP');
          setSearchedNodes([]);
          setFinalPath([]);
          setIconNodes([]);
          setIsWiping(false);
          setCurrentSearchIndex(0);
          setCurrentPathIndex(0);
          
          // FIX: Do NOT clear refs here. It causes race conditions if the animation loop
          // runs one last time before the state updates.
          // allSearchStepsRef.current = [];
          // allPathNodesRef.current = [];
        }, 500);
      }
    };
    
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      if (resizeTimeout) clearTimeout(resizeTimeout);
    };
  }, [isResizing, debug]);

  // Calculate terminal bounds
  useEffect(() => {
    if (grid.cols > 0 && grid.rows > 0) {
      setTerminalBounds(calculateTerminalBounds(grid, window.innerWidth));
    }
  }, [grid]);

  // SETUP - only runs once when grid is ready
  useEffect(() => {
    if (phase !== 'SETUP') return;
    if (grid.cols === 0 || grid.rows === 0) return;
    if (hasStartedRef.current) return;
    if (isResizing) return; 
    
    hasStartedRef.current = true;
    if (debug) console.log('🔵 SETUP: Generating grid...');

    // FIX: Clear refs HERE, synchronously, before generating new data.
    allSearchStepsRef.current = [];
    allPathNodesRef.current = [];

    // 1. Calculate terminal bounds
    const currentTerminalBounds = calculateTerminalBounds(grid, window.innerWidth);
    setTerminalBounds(currentTerminalBounds);
    
    // 2. Generate maps until one has a path
    let map = generateMap(grid, currentTerminalBounds, GRID_ICONS.length);
    let searches = compareSearches(map, grid, searchAlgorithm);
    for (let attempts = 1; !searches && attempts < 50; attempts++) {
      map = generateMap(grid, currentTerminalBounds, GRID_ICONS.length);
      searches = compareSearches(map, grid, searchAlgorithm);
    }

    setIconNodes(map.iconPositions.map((position, i) => ({ ...GRID_ICONS[i], ...position })));
    setDynamicWalls(map.randomWalls);
    setStartPoint(map.start);
    setEndPoint(map.end);
    setSearchedNodes([]);
    setFinalPath([]);
    setComparison(searches?.comparison ?? null);
    setIsWiping(false);
    setCurrentSearchIndex(0);
    setCurrentPathIndex(0);

    if (!searches) {
      if (debug) console.log('❌ No path found, retrying...');
      hasStartedRef.current = false;
      setTimeout(() => {
        setPhase('RETRY');
        setTimeout(() => setPhase('SETUP'), 50);
      }, 500);
      return;
    }

    if (debug) console.log('✅ Path found!');
    
    allSearchStepsRef.current = searches.result.searchSteps;
    allPathNodesRef.current = searches.result.path;

    setPhase('SEARCHING');

  }, [phase, grid, isResizing, searchAlgorithm, debug]);

  // SEARCHING - animate search nodes one by one
  useEffect(() => {
    if (phase !== 'SEARCHING') return;
    if (isResizing) return;

    // Guard Clause for Race Condition
    // If refs are empty but phase is SEARCHING, abort to avoid freeze/crash
    if (!allSearchStepsRef.current || allSearchStepsRef.current.length === 0) {
      if (debug) console.warn('⚠️ Search steps lost during animation. Resetting...');
      setPhase('SETUP');
      hasStartedRef.current = false;
      return;
    }
    
    if (currentSearchIndex >= allSearchStepsRef.current.length) {
      setPhase('PATH');
      return;
    }
    
    const nextNode = allSearchStepsRef.current[currentSearchIndex];
    
    // Safety check ensuring node exists
    if (nextNode) {
      setSearchedNodes(prev => [...prev, nextNode]);
    }
    
    const timer = setTimeout(() => {
      setCurrentSearchIndex(prev => prev + 1);
    }, searchSpeed);
    
    return () => clearTimeout(timer);
  }, [phase, currentSearchIndex, searchSpeed, isResizing, debug]);

  // PATH - animate path nodes one by one
  useEffect(() => {
    if (phase !== 'PATH') return;
    if (isResizing) return;

    // Safety Guard for Path as well
    if (!allPathNodesRef.current || allPathNodesRef.current.length === 0) {
        setPhase('PAUSE'); // Skip to pause if path data lost
        return;
    }
    
    if (currentPathIndex >= allPathNodesRef.current.length) {
      setPhase('PAUSE');
      return;
    }
    
    const nextNode = allPathNodesRef.current[currentPathIndex];
    
    // Safety check
    if (nextNode) {
      setFinalPath(prev => [...prev, nextNode]);
    }
    
    const timer = setTimeout(() => {
      setCurrentPathIndex(prev => prev + 1);
    }, pathSpeed);
    
    return () => clearTimeout(timer);
  }, [phase, currentPathIndex, pathSpeed, isResizing]);

  // PAUSE - show complete result
  useEffect(() => {
    if (phase !== 'PAUSE') return;
    if (isResizing) return;
    if (isPanelOpen) return; // Hold the finished map while someone is reading about it
    
    const timer = setTimeout(() => {
      setPhase('WIPE');
      setIsWiping(true);
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [phase, isResizing, isPanelOpen]);

  // WIPE - clear and restart
  useEffect(() => {
    if (phase !== 'WIPE') return;
    if (isResizing) return;
    
    const timer = setTimeout(() => {
      hasStartedRef.current = false;
      setPhase('SETUP');
    }, 800);
    
    return () => clearTimeout(timer);
  }, [phase, isResizing]);

  const scrollToEducationPath = () => {
    if (isScrollingRef.current) return;
    
    const educationPathContainer = document.getElementById('education-path-container');
    if (!educationPathContainer) return;
    
    isScrollingRef.current = true;
    const rect = educationPathContainer.getBoundingClientRect();
    const targetScrollY = rect.top + window.scrollY;
    
    window.scrollTo({
      top: targetScrollY,
      behavior: 'smooth'
    });
    
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      isScrollingRef.current = false;
    }, 1000);
  };

  useEffect(() => {
    let wheelTimeout: ReturnType<typeof setTimeout> | null = null;
    
    const handleWheel = (e: WheelEvent) => {
      if (isScrollingRef.current) return;
      if (window.scrollY > 50) return;
      
      if (e.deltaY > 0) {
        if (wheelTimeout) clearTimeout(wheelTimeout);
        
        wheelTimeout = setTimeout(() => {
          scrollToEducationPath();
        }, 100);
      }
    };
    
    window.addEventListener('wheel', handleWheel, { passive: true });
    
    return () => {
      window.removeEventListener('wheel', handleWheel);
      if (wheelTimeout) clearTimeout(wheelTimeout);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  // This map's comparison is only revealed once the search is done and its path starts drawing
  const revealedComparison = phase === 'PATH' || phase === 'PAUSE' || phase === 'WIPE' ? comparison : null;

  return (
    <div 
      ref={containerRef}
      className="relative overflow-hidden bg-black"
      style={{ 
        fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
        width: '100vw',
        height: '100vh'
      }}
    >
      <div className="absolute inset-0">
        <svg 
          width={dimensions.width} 
          height={dimensions.height} 
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          className="absolute inset-0"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern id="grid" width={cellWidth} height={cellHeight} patternUnits="userSpaceOnUse">
              <path 
                d={`M ${cellWidth} 0 L 0 0 0 ${cellHeight}`} 
                fill="none" 
                stroke="var(--color-grid-border)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          {/* Walls - ONLY rendering the random walls, not social blockers */}
          {dynamicWalls.map(([x, y], idx) => (
            <rect
              key={`wall-${idx}`}
              x={x * cellWidth}
              y={y * cellHeight}
              width={cellWidth}
              height={cellHeight}
              fill="var(--color-grid-fill)"
              className="transition-all duration-300"
              style={{ opacity: isWiping ? 0 : 1 }}
            />
          ))}
          
          {/* Local area - what the search counts as near the target */}
          {isPanelOpen && endPoint && !isWiping && (
            <LocalArea target={endPoint} grid={grid} cellWidth={cellWidth} cellHeight={cellHeight} />
          )}

          {/* Icons - Rendered over the grid */}
          {iconNodes.map((node) => {
            const Icon = node.icon;
            return (
              <foreignObject
                key={node.id}
                x={node.x * cellWidth}
                y={node.y * cellHeight}
                width={cellWidth * 2}
                height={cellHeight * 2}
                className="transition-all duration-300"
                style={{ 
                  opacity: isWiping ? 0 : 1,
                  pointerEvents: isWiping ? 'none' : 'all',
                  borderRadius: '5px',
                  overflow: 'visible'
                }}
              >
                <button 
                  type="button"
                  aria-label={node.label}
                  onClick={() => node.url ? window.open(node.url, '_blank') : openPanel()}
                  className="w-full h-full flex items-center justify-center cursor-pointer group relative"
                  style={{ overflow: 'visible' }}
                >
                  {/* Solid Black Backdrop: Covers grid lines, no border */}
                  <div className={cx(
                    "absolute", 
                    "inset-0", 
                    node.url ? "bg-[#fff]/70" : "bg-black border border-mock-terminal-border", 
                    "rounded-sm")} 
                  />
                  
                  {/* The Icon */}
                  <Icon 
                    className={cx(
                      "relative z-10 w-8 h-8 group-hover:scale-110 transition-all duration-200",
                      node.url ? "text-black" : "text-text-neon-green"
                    )}
                    strokeWidth={1.5}
                  />
                  
                  {/* Tooltip Label */}
                  <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap bg-black px-2.5 py-1.5 rounded shadow-lg z-50">
                    {node.label}
                  </div>
                </button>
              </foreignObject>
            );
          })}

          {/* Skipped nodes - searched by raw A* but not by ours */}
          {isPanelOpen && revealedComparison?.skipped.map((node) => (
            <rect
              key={`skipped-${node.x}-${node.y}`}
              x={node.x * cellWidth + cellWidth * 0.1}
              y={node.y * cellHeight + cellHeight * 0.1}
              width={cellWidth * 0.8}
              height={cellHeight * 0.8}
              fill="none"
              stroke="var(--color-grid-cell-skipped)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              rx="2"
              className="skipped-node"
              style={{ opacity: isWiping ? 0 : 1 }}
            />
          ))}

          {/* Searched nodes */}
          {searchedNodes.map((node, idx) => {
            const isStart = startPoint && node.x === startPoint.x && node.y === startPoint.y;
            const isEnd = endPoint && node.x === endPoint.x && node.y === endPoint.y;
            if (isStart || isEnd) return null;
            
            return (
              <rect
                key={`searched-${idx}`}
                x={node.x * cellWidth + cellWidth * 0.1}
                y={node.y * cellHeight + cellHeight * 0.1}
                width={cellWidth * 0.8}
                height={cellHeight * 0.8}
                fill="var(--color-grid-cell-resting)"
                stroke="var(--color-grid-cell-selected)"
                strokeWidth="1.5"
                rx="2"
                className="searched-node"
                style={{ 
                  opacity: isWiping ? 0 : 1,
                  animation: 'searchFade 3s ease-out forwards'
                }}
              />
            );
          })}
          
          {/* Start point */}
          {startPoint && (
            <g className="transition-opacity duration-300" style={{ opacity: isWiping ? 0 : 1 }}>
              <circle
                cx={startPoint.x * cellWidth + cellWidth / 2}
                cy={startPoint.y * cellHeight + cellHeight / 2}
                r={Math.min(cellWidth, cellHeight) / 2.5}
                fill="var(--color-grid-start-cell-fill)"
                stroke="var(--color-grid-start-cell-border)"
                strokeWidth="2"
              />
            </g>
          )}
          
          {/* End point */}
          {endPoint && (
            <g className="transition-opacity duration-300" style={{ opacity: isWiping ? 0 : 1 }}>
              <circle
                cx={endPoint.x * cellWidth + cellWidth / 2}
                cy={endPoint.y * cellHeight + cellHeight / 2}
                r={Math.min(cellWidth, cellHeight) / 2.5}
                fill="var(--color-grid-end-cell-fill)"
                stroke="var(--color-grid-end-cell-border)"
                strokeWidth="2"
              />
            </g>
          )}
          
          {/* Final path */}
          {finalPath.map((node, idx) => {
            const isStart = startPoint && node.x === startPoint.x && node.y === startPoint.y;
            const isEnd = endPoint && node.x === endPoint.x && node.y === endPoint.y;
            if (isStart || isEnd) return null;
            
            return (
              <rect
                key={`path-${idx}`}
                x={node.x * cellWidth + cellWidth * 0.1}
                y={node.y * cellHeight + cellHeight * 0.1}
                width={cellWidth * 0.8}
                height={cellHeight * 0.8}
                fill="var(--color-grid-cell-path-resting)"
                stroke="var(--color-grid-cell-path-selected)"
                strokeWidth="2"
                rx="2"
                className="path-node"
                style={{ 
                  opacity: isWiping ? 0 : 1,
                  animation: 'pathPulse 1.5s ease-in-out infinite'
                }}
              />
            );
          })}
        </svg>
        
        {isWiping && (
          <div className="absolute inset-0 bg-black animate-[wipeOut_0.8s_ease-in-out]" />
        )}
      </div>

      <MockTerminal 
        terminalBounds={terminalBounds} 
        cellWidth={cellWidth} 
        cellHeight={cellHeight} 
      />

      {isPanelOpen && (
        <ComparisonPanel
          terminalBounds={terminalBounds}
          cellWidth={cellWidth}
          cellHeight={cellHeight}
          comparison={revealedComparison}
          average={searchAverage}
          onClose={closePanel}
        />
      )}

      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-30">
        <div 
          className="scroll-indicator"
          onClick={scrollToEducationPath}
          style={{ cursor: 'pointer', pointerEvents: 'auto' }}
        >
          <svg 
            width={45} 
            height={45} 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="white" 
            strokeWidth="2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
            className="scroll-arrow"
          >
            <path d="M12 5v14M19 12l-7 7-7-7" />
          </svg>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&display=swap');
        
        html, body {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        
        html::-webkit-scrollbar, body::-webkit-scrollbar {
          display: none;
        }
        
        @keyframes wipeOut {
          0% { clip-path: circle(0% at 50% 50%); }
          100% { clip-path: circle(150% at 50% 50%); }
        }
        
        @keyframes searchFade {
          0% {
            fill: var(--color-grid-cell-resting);
            stroke: var(--color-grid-cell-selected);
            filter: brightness(1.5);
          }
          100% {
            fill: var(--color-grid-cell-resting);
            stroke: var(--color-grid-cell-selected);
            filter: brightness(1);
          }
        }
        
        @keyframes skippedFade {
          0% { stroke-opacity: 0; }
          100% { stroke-opacity: 1; }
        }
        
        .skipped-node {
          animation: skippedFade 0.8s ease-out;
        }
        
        @keyframes pathPulse {
          0%, 100% {
            fill: var(--color-grid-cell-path-resting);
            stroke: var(--color-grid-cell-path-selected);
            filter: brightness(1);
            transform: scale(1);
          }
          50% {
            fill: var(--color-grid-cell-path-resting);
            stroke: var(--color-grid-cell-path-selected);
            filter: brightness(1.3) drop-shadow(0 0 8px rgba(250, 204, 21, 0.8));
            transform: scale(1.05);
          }
        }
        
        @keyframes bounceArrow {
          0%, 100% {
            transform: translateY(0);
            opacity: 0.8;
          }
          50% {
            transform: translateY(8px);
            opacity: 1;
          }
        }
        
        .scroll-indicator {
          animation: bounceArrow 2s ease-in-out infinite;
        }
        
        .path-node {
          transform-origin: center;
          transform-box: fill-box;
        }
        
        * {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
      `}</style>
    </div>
  );
}