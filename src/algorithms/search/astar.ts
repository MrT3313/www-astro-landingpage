import { getNeighbors } from './utils/index';
import type { Node, Grid, Wall, PathResult } from './types/index';

// Both are fractions of (cols + rows), so "local" scales with the screen size.
// e.g. a 57x36 desktop grid gives 8 and 12 cells, a 15x33 phone grid gives 4 and 6.

// Once the search is this close to the goal, it keeps exploring there before going
// back to the rest of the grid.
const LOCAL_RADIUS_RATIO = 0.085;

// ...but only while the local option's f_cost is within this much of the best f_cost anywhere.
// This also caps how much longer the final path can be than the shortest one.
const MAX_DETOUR_RATIO = 0.13;

// How many steps from the goal (across plus down, ignoring walls) count as "local"
export function getLocalRadius(cols: number, rows: number): number {
  return Math.round((cols + rows) * LOCAL_RADIUS_RATIO);
}

export class AStarSearch {
  private grid: Grid;
  private walls: Set<string>;
  private stayLocal: boolean;
  private searchSteps: Node[];

  // Without stayLocal, the tie-break is the only change from raw A*
  constructor(grid: Grid, walls: Wall[], stayLocal = true) {
    this.grid = grid;
    this.walls = new Set(walls.map(([x, y]) => `${x},${y}`));
    this.stayLocal = stayLocal;
    this.searchSteps = [];
  }

  // h_cost: Estimates distance from current to goal (Manhattan distance for 4-directional grid)
  private heuristic(a: Node, b: Node): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  findPath(start: Node, end: Node, cols: number, rows: number): PathResult {
    const openSet: Node[] = [start];
    const closedSet = new Set<string>();
    const cameFrom = new Map<string, Node>();
    
    // g_cost: Actual distance from start to node
    const gScore = new Map<string, number>();
    
    // f_cost: g_cost + h_cost (total estimated cost through node)
    const fScore = new Map<string, number>();

    const localRadius = getLocalRadius(cols, rows);
    const maxDetour = Math.round((cols + rows) * MAX_DETOUR_RATIO);

    const key = (node: Node): string => `${node.x},${node.y}`;
    
    gScore.set(key(start), 0);
    fScore.set(key(start), this.heuristic(start, end));

    while (openSet.length > 0) {
      // Order by lowest f_cost; on a tie, the one with the lowest h_cost (closest to goal)
      openSet.sort((a, b) =>
        (fScore.get(key(a)) ?? Infinity) - (fScore.get(key(b)) ?? Infinity) ||
        this.heuristic(a, end) - this.heuristic(b, end)
      );

      // Prefer the best node near the goal, otherwise take the best node overall
      const maxLocalFScore = (fScore.get(key(openSet[0])) ?? Infinity) + maxDetour;
      const localIndex = openSet.findIndex(n => this.stayLocal &&
        this.heuristic(n, end) <= localRadius && (fScore.get(key(n)) ?? Infinity) <= maxLocalFScore
      );
      const [current] = openSet.splice(Math.max(localIndex, 0), 1);
      
      // A revisited node is already on screen, so only record the first visit
      if (!closedSet.has(key(current))) {
        closedSet.add(key(current));
        this.searchSteps.push({ x: current.x, y: current.y });
      }

      if (current.x === end.x && current.y === end.y) {
        const path: Node[] = [];
        let temp: Node = current;
        while (cameFrom.has(key(temp))) {
          path.unshift(temp);
          temp = cameFrom.get(key(temp))!;
        }
        path.unshift(start);
        return { path, searchSteps: this.searchSteps };
      }

      for (const neighbor of getNeighbors(current, cols, rows, this.walls)) {
        const tentativeGScore = (gScore.get(key(current)) ?? Infinity) + 1;
        const currentGScore = gScore.get(key(neighbor)) ?? Infinity;
        
        // Staying local can reach a node by a longer route first, so a visited node
        // goes back in the open set if a shorter route to it turns up
        if (tentativeGScore < currentGScore) {
          cameFrom.set(key(neighbor), current);
          gScore.set(key(neighbor), tentativeGScore);
          
          // f_cost = g_cost + h_cost
          fScore.set(key(neighbor), tentativeGScore + this.heuristic(neighbor, end));
          
          const alreadyInOpen = openSet.some(n => n.x === neighbor.x && n.y === neighbor.y);
          
          if (!alreadyInOpen) {
            openSet.push(neighbor);
          }
        }
      }
    }
    return { path: [], searchSteps: this.searchSteps };
  }
}