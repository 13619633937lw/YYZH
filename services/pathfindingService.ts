
import { Obstacle, NoFlyZone } from '../types';

interface Point {
    x: number;
    y: number;
}

const GRID_SIZE = 50; // 50x50 grid for 0-100% map
const OBSTACLE_MARGIN = 2; // Grid cells margin

export const PathfindingService = {
    // A* Algorithm
    findPath: (start: Point, end: Point, obstacles: Obstacle[]): Point[] => {
        // Convert pct to grid coords
        const sNode = { x: Math.floor(start.x / 2), y: Math.floor(start.y / 2) };
        const eNode = { x: Math.floor(end.x / 2), y: Math.floor(end.y / 2) };

        // Simple check: if start and end are same or close
        if (sNode.x === eNode.x && sNode.y === eNode.y) return [];

        // Build Obstacle Map
        const grid = new Array(GRID_SIZE).fill(0).map(() => new Array(GRID_SIZE).fill(false));
        obstacles.forEach(obs => {
            // Convert obstacle radius (meters) to grid size. 
            // 100% = 1000m. 1 grid = 2%. 1 grid = 20m.
            const rGrid = Math.ceil((obs.radius / 10) / 2) + 0.5; // Reduced margin for cleaner paths
            const ox = obs.x / 2;
            const oy = obs.y / 2;

            for (let x = Math.floor(ox - rGrid); x <= Math.ceil(ox + rGrid); x++) {
                for (let y = Math.floor(oy - rGrid); y <= Math.ceil(oy + rGrid); y++) {
                    if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
                        grid[x][y] = true; // Blocked
                    }
                }
            }
        });

        // If start or end is blocked, find nearest free neighbor
        // (Simplified: just return direct if blocked to avoid getting stuck in sim)
        if (grid[sNode.x][sNode.y] || grid[eNode.x][eNode.y]) {
             // In a real scenario we would project to nearest valid point.
             // For sim, we assume we can fly out of obstacle if spawned inside.
             // return [];
        }

        const openSet: any[] = [];
        const closedSet = new Set<string>();
        
        openSet.push({ x: sNode.x, y: sNode.y, g: 0, h: 0, f: 0, parent: null });

        while (openSet.length > 0) {
            // Get node with lowest f
            let lowestIndex = 0;
            for (let i = 1; i < openSet.length; i++) {
                if (openSet[i].f < openSet[lowestIndex].f) lowestIndex = i;
            }
            const current = openSet[lowestIndex];

            // Reached end?
            if (Math.abs(current.x - eNode.x) <= 1 && Math.abs(current.y - eNode.y) <= 1) {
                const path = [];
                let temp = current;
                while (temp.parent) {
                    path.push({ x: temp.x * 2 + 1, y: temp.y * 2 + 1 }); // Center of grid cell
                    temp = temp.parent;
                }
                return path.reverse();
            }

            // Move current to closed
            openSet.splice(lowestIndex, 1);
            closedSet.add(`${current.x},${current.y}`);

            // Neighbors
            const neighbors = [
                {x:0, y:-1}, {x:0, y:1}, {x:-1, y:0}, {x:1, y:0},
                {x:-1, y:-1}, {x:1, y:-1}, {x:-1, y:1}, {x:1, y:1} // Diagonals
            ];

            for (const n of neighbors) {
                const nx = current.x + n.x;
                const ny = current.y + n.y;

                if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) continue;
                if (grid[nx][ny]) continue; // Obstacle
                if (closedSet.has(`${nx},${ny}`)) continue;

                const gScore = current.g + Math.sqrt(n.x*n.x + n.y*n.y);
                let gScoreIsBest = false;
                let neighbor = openSet.find(o => o.x === nx && o.y === ny);

                if (!neighbor) {
                    gScoreIsBest = true;
                    neighbor = { x: nx, y: ny, g: gScore, h: 0, f: 0, parent: current };
                    openSet.push(neighbor);
                } else if (gScore < neighbor.g) {
                    gScoreIsBest = true;
                }

                if (gScoreIsBest) {
                    neighbor.parent = current;
                    neighbor.g = gScore;
                    neighbor.h = Math.sqrt(Math.pow(nx - eNode.x, 2) + Math.pow(ny - eNode.y, 2));
                    neighbor.f = neighbor.g + neighbor.h;
                }
            }
        }

        // No path found
        return [];
    },

    // Check if direct line is clear
    isLineClear: (start: Point, end: Point, obstacles: Obstacle[]): boolean => {
        const steps = 10;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = start.x + (end.x - start.x) * t;
            const y = start.y + (end.y - start.y) * t;
            
            for (const obs of obstacles) {
                const dist = Math.sqrt(Math.pow(x - obs.x, 2) + Math.pow(y - obs.y, 2));
                // 100% = 1000m. Radius is in meters. Need to convert radius to %
                const obsRadiusPct = (obs.radius / 10); 
                if (dist < obsRadiusPct + 2) { // +2% safety margin
                    return false;
                }
            }
        }
        return true;
    },

    // Calculate Adjusted Path around No-Fly Zones (Simple Circular Avoidance)
    getAdjustedPathAroundNFZ: (start: Point, end: Point, nfzs: NoFlyZone[]): Point[] => {
        // Simplified geometric approach: If line cuts circle, return point on edge perpendicular to center
        
        for (const nfz of nfzs) {
            // Convert NFZ radius to %
            const rPct = (nfz.radius / 10) * 1.2; // Add 20% safety buffer
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const fx = start.x - nfz.x;
            const fy = start.y - nfz.y;
            
            // Quadratic equation for line-circle intersection
            const a = dx*dx + dy*dy;
            const b = 2 * (fx*dx + fy*dy);
            const c = (fx*fx + fy*fy) - rPct*rPct;
            
            let discriminant = b*b - 4*a*c;

            if (discriminant > 0) {
                // Intersects!
                // Calculate simple waypoint: Point from NFZ center towards start vector + normal
                // A better simple approach: Tangent point.
                // For this simulation, let's pick a point on the perimeter of NFZ that is closest to the intersection midpoint
                
                const t1 = (-b - Math.sqrt(discriminant)) / (2*a);
                const t2 = (-b + Math.sqrt(discriminant)) / (2*a);

                if ( (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1) ) {
                     // Find midpoint of intersection chord
                     const midT = (t1 + t2) / 2;
                     const chordMidX = start.x + dx * midT;
                     const chordMidY = start.y + dy * midT;
                     
                     // Vector from center to chord mid
                     const vCX = chordMidX - nfz.x;
                     const vCY = chordMidY - nfz.y;
                     const vLen = Math.sqrt(vCX*vCX + vCY*vCY);
                     
                     // Push out to radius
                     const pushX = (vCX / vLen) * rPct;
                     const pushY = (vCY / vLen) * rPct;
                     
                     return [
                        { x: nfz.x + pushX, y: nfz.y + pushY }
                     ];
                }
            }
        }
        return [];
    }
};
