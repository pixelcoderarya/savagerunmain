// ===== SAVAGE RUN — A* Pathfinding System =====

class PathNode {
    constructor(x, z, walkable = true) {
        this.x = x;
        this.z = z;
        this.walkable = walkable;
        this.g = 0;
        this.h = 0;
        this.f = 0;
        this.parent = null;
        this.dangerLevel = 0; // proximity to predator
        this.terrainCost = 1; // base terrain difficulty
        this.neighbors = [];
    }

    reset() {
        this.g = 0;
        this.h = 0;
        this.f = 0;
        this.parent = null;
    }
}

// Binary Heap Priority Queue for A*
class MinHeap {
    constructor() {
        this.data = [];
    }

    push(node) {
        this.data.push(node);
        this._bubbleUp(this.data.length - 1);
    }

    pop() {
        const top = this.data[0];
        const last = this.data.pop();
        if (this.data.length > 0) {
            this.data[0] = last;
            this._sinkDown(0);
        }
        return top;
    }

    get size() { return this.data.length; }

    contains(node) {
        return this.data.indexOf(node) !== -1;
    }

    _bubbleUp(idx) {
        while (idx > 0) {
            const parent = Math.floor((idx - 1) / 2);
            if (this.data[idx].f < this.data[parent].f) {
                [this.data[idx], this.data[parent]] = [this.data[parent], this.data[idx]];
                idx = parent;
            } else break;
        }
    }

    _sinkDown(idx) {
        const len = this.data.length;
        while (true) {
            let smallest = idx;
            const left = 2 * idx + 1;
            const right = 2 * idx + 2;
            if (left < len && this.data[left].f < this.data[smallest].f) smallest = left;
            if (right < len && this.data[right].f < this.data[smallest].f) smallest = right;
            if (smallest !== idx) {
                [this.data[idx], this.data[smallest]] = [this.data[smallest], this.data[idx]];
                idx = smallest;
            } else break;
        }
    }
}

class PathfindingGrid {
    constructor(width, depth, cellSize) {
        this.width = width;
        this.depth = depth;
        this.cellSize = cellSize;
        this.cols = Math.ceil(width / cellSize);
        this.rows = Math.ceil(depth / cellSize);
        this.nodes = [];
        this.lastPath = [];
        this.pathStrategy = 'balanced'; // 'safe', 'balanced', 'risky'
        this.dangerWeight = 5.0;
        this._initGrid();
    }

    _initGrid() {
        this.nodes = [];
        for (let z = 0; z < this.rows; z++) {
            const row = [];
            for (let x = 0; x < this.cols; x++) {
                row.push(new PathNode(x, z, true));
            }
            this.nodes.push(row);
        }
        // Connect neighbors (8-directional)
        for (let z = 0; z < this.rows; z++) {
            for (let x = 0; x < this.cols; x++) {
                const node = this.nodes[z][x];
                for (let dz = -1; dz <= 1; dz++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dz === 0) continue;
                        const nx = x + dx;
                        const nz = z + dz;
                        if (nx >= 0 && nx < this.cols && nz >= 0 && nz < this.rows) {
                            node.neighbors.push(this.nodes[nz][nx]);
                        }
                    }
                }
            }
        }
    }

    // Convert world position to grid coordinates
    worldToGrid(worldX, worldZ) {
        const gx = Math.floor((worldX + this.width / 2) / this.cellSize);
        const gz = Math.floor((worldZ + this.depth / 2) / this.cellSize);
        return {
            x: Utils.clamp(gx, 0, this.cols - 1),
            z: Utils.clamp(gz, 0, this.rows - 1)
        };
    }

    // Convert grid coordinates to world position
    gridToWorld(gx, gz) {
        return {
            x: gx * this.cellSize - this.width / 2 + this.cellSize / 2,
            z: gz * this.cellSize - this.depth / 2 + this.cellSize / 2
        };
    }

    getNode(gx, gz) {
        if (gx >= 0 && gx < this.cols && gz >= 0 && gz < this.rows) {
            return this.nodes[gz][gx];
        }
        return null;
    }

    // Set obstacle on grid
    setWalkable(worldX, worldZ, walkable, radius = 1) {
        const g = this.worldToGrid(worldX, worldZ);
        for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const node = this.getNode(g.x + dx, g.z + dz);
                if (node) node.walkable = walkable;
            }
        }
    }

    // Update danger levels based on predator position
    updateDangerZones(predatorWorldX, predatorWorldZ, radius = 8) {
        // Reset all danger levels
        for (let z = 0; z < this.rows; z++) {
            for (let x = 0; x < this.cols; x++) {
                this.nodes[z][x].dangerLevel = 0;
            }
        }
        const pg = this.worldToGrid(predatorWorldX, predatorWorldZ);
        const gridRadius = Math.ceil(radius / this.cellSize) + 1;

        for (let dz = -gridRadius; dz <= gridRadius; dz++) {
            for (let dx = -gridRadius; dx <= gridRadius; dx++) {
                const nx = pg.x + dx;
                const nz = pg.z + dz;
                const node = this.getNode(nx, nz);
                if (node) {
                    const dist = Math.sqrt(dx * dx + dz * dz);
                    if (dist <= gridRadius) {
                        // Exponential falloff
                        node.dangerLevel = Math.pow(1 - dist / gridRadius, 2) * 10;
                    }
                }
            }
        }
    }

    // Heuristic: octile distance
    _heuristic(a, b) {
        const dx = Math.abs(a.x - b.x);
        const dz = Math.abs(a.z - b.z);
        return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    }

    // A* pathfinding with advanced cost function
    findPath(startWorldX, startWorldZ, endWorldX, endWorldZ) {
        const sg = this.worldToGrid(startWorldX, startWorldZ);
        const eg = this.worldToGrid(endWorldX, endWorldZ);
        const startNode = this.getNode(sg.x, sg.z);
        const endNode = this.getNode(eg.x, eg.z);

        if (!startNode || !endNode || !startNode.walkable || !endNode.walkable) {
            return this.lastPath;
        }

        // Reset nodes
        for (let z = 0; z < this.rows; z++) {
            for (let x = 0; x < this.cols; x++) {
                this.nodes[z][x].reset();
            }
        }

        const openSet = new MinHeap();
        const closedSet = new Set();

        startNode.g = 0;
        startNode.h = this._heuristic(startNode, endNode);
        startNode.f = startNode.h;
        openSet.push(startNode);

        let iterations = 0;
        const maxIterations = 2000;

        // Danger weight based on strategy
        let dangerMult;
        switch (this.pathStrategy) {
            case 'safe': dangerMult = this.dangerWeight * 3; break;
            case 'risky': dangerMult = this.dangerWeight * 0.3; break;
            default: dangerMult = this.dangerWeight; break;
        }

        while (openSet.size > 0 && iterations < maxIterations) {
            iterations++;
            const current = openSet.pop();

            if (current === endNode) {
                // Reconstruct path
                const path = [];
                let node = endNode;
                while (node) {
                    const wp = this.gridToWorld(node.x, node.z);
                    path.unshift({ x: wp.x, z: wp.z, danger: node.dangerLevel });
                    node = node.parent;
                }
                this.lastPath = path;
                return path;
            }

            closedSet.add(current);

            for (const neighbor of current.neighbors) {
                if (closedSet.has(neighbor) || !neighbor.walkable) continue;

                // Movement cost (diagonal = sqrt(2))
                const isDiag = neighbor.x !== current.x && neighbor.z !== current.z;
                const moveCost = isDiag ? Math.SQRT2 : 1;

                // Total cost: movement + terrain + danger
                const dangerCost = neighbor.dangerLevel * dangerMult;
                const terrainCost = neighbor.terrainCost;
                const tentativeG = current.g + moveCost * terrainCost + dangerCost;

                if (tentativeG < neighbor.g || !openSet.contains(neighbor)) {
                    neighbor.g = tentativeG;
                    neighbor.h = this._heuristic(neighbor, endNode);
                    neighbor.f = neighbor.g + neighbor.h;
                    neighbor.parent = current;

                    if (!openSet.contains(neighbor)) {
                        openSet.push(neighbor);
                    }
                }
            }
        }

        // No path found, return last known path
        return this.lastPath;
    }

    // Quick path for predator (simpler, faster)
    findPathSimple(startWorldX, startWorldZ, endWorldX, endWorldZ) {
        const sg = this.worldToGrid(startWorldX, startWorldZ);
        const eg = this.worldToGrid(endWorldX, endWorldZ);
        const startNode = this.getNode(sg.x, sg.z);
        const endNode = this.getNode(eg.x, eg.z);

        if (!startNode || !endNode) return [];

        for (let z = 0; z < this.rows; z++) {
            for (let x = 0; x < this.cols; x++) {
                this.nodes[z][x].reset();
            }
        }

        const openSet = new MinHeap();
        const closedSet = new Set();

        startNode.g = 0;
        startNode.h = this._heuristic(startNode, endNode);
        startNode.f = startNode.h;
        openSet.push(startNode);

        let iterations = 0;
        while (openSet.size > 0 && iterations < 1000) {
            iterations++;
            const current = openSet.pop();

            if (current === endNode) {
                const path = [];
                let node = endNode;
                while (node) {
                    const wp = this.gridToWorld(node.x, node.z);
                    path.unshift({ x: wp.x, z: wp.z });
                    node = node.parent;
                }
                return path;
            }

            closedSet.add(current);

            for (const neighbor of current.neighbors) {
                if (closedSet.has(neighbor) || !neighbor.walkable) continue;
                const isDiag = neighbor.x !== current.x && neighbor.z !== current.z;
                const moveCost = isDiag ? Math.SQRT2 : 1;
                const tentativeG = current.g + moveCost * neighbor.terrainCost;

                if (tentativeG < neighbor.g || !openSet.contains(neighbor)) {
                    neighbor.g = tentativeG;
                    neighbor.h = this._heuristic(neighbor, endNode);
                    neighbor.f = neighbor.g + neighbor.h;
                    neighbor.parent = current;
                    if (!openSet.contains(neighbor)) {
                        openSet.push(neighbor);
                    }
                }
            }
        }
        return [];
    }

    setStrategy(strategy) {
        this.pathStrategy = strategy;
    }
}
