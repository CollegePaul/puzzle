/**
 * Numberlink (Flow) Puzzle Module
 */
export default class Numberlink {
    constructor(canvas, callbacks) {
        this.canvas = canvas;
        this.callbacks = callbacks || {};
        this.ctx = canvas.getContext('2d');

        // Configuration
        this.gridSize = 6; // Default
        this.cellSize = 40;
        this.padding = 20;

        // Path Colors
        this.colors = [
            '#ef4444', // Red
            '#3b82f6', // Blue
            '#10b981', // Green
            '#eab308', // Yellow
            '#8b5cf6', // Purple
            '#ec4899', // Pink
            '#06b6d4', // Cyan
            '#f97316', // Orange
            '#6366f1', // Indigo
            '#84cc16'  // Lime
        ];

        this.grid = []; // Stores cell data
        this.isDragging = false;
        this.currentPathColorId = -1;
        this.lastCell = null;

        this.gameState = 'playing'; // playing, won
        this.invalidCells = []; // For visual feedback

        this.offsetX = 0;
        this.offsetY = 0;

        this.bindEvents();
    }

    bindEvents() {
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.canvas.parentElement);

        this.handlers = {
            mousedown: this.handleMouseDown.bind(this),
            mousemove: this.handleMouseMove.bind(this),
            mouseup: this.handleMouseUp.bind(this),
            mouseleave: this.handleMouseUp.bind(this),
            touchstart: this.handleTouchStart.bind(this),
            touchmove: this.handleTouchMove.bind(this),
            touchend: this.handleMouseUp.bind(this)
        };

        Object.entries(this.handlers).forEach(([event, handler]) => {
            this.canvas.addEventListener(event, handler, { passive: false });
        });
    }

    destroy() {
        if (this.resizeObserver) this.resizeObserver.disconnect();
        Object.entries(this.handlers).forEach(([event, handler]) => {
            this.canvas.removeEventListener(event, handler);
        });
    }

    resize() {
        const container = this.canvas.parentElement;
        if (!container) return;
        const size = Math.min(container.clientWidth, container.clientHeight);

        this.canvas.width = size;
        this.canvas.height = size;

        const availableSpace = size - this.padding * 2;
        this.cellSize = Math.floor(availableSpace / this.gridSize);

        this.offsetX = (size - this.cellSize * this.gridSize) / 2;
        this.offsetY = (size - this.cellSize * this.gridSize) / 2;

        this.draw();
    }

    reset() {
        // Clear all paths, keep endpoints
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                if (this.grid[r][c].type === 'path') {
                    this.grid[r][c] = { type: 'empty', colorId: -1 };
                }
            }
        }
        this.gameState = 'playing';
        this.invalidCells = [];
        this.draw();
    }

    newGame(config = {}) {
        this.gridSize = config.size || 6;
        this.grid = [];
        this.invalidCells = [];

        // Initialize Empty Grid
        for (let r = 0; r < this.gridSize; r++) {
            const row = [];
            for (let c = 0; c < this.gridSize; c++) {
                row.push({ type: 'empty', colorId: -1 });
            }
            this.grid.push(row);
        }

        if (config.endpoints) {
            // Premade
            this.endpoints = config.endpoints;
            this.endpoints.forEach(ep => {
                this.grid[ep.r][ep.c] = { type: 'endpoint', colorId: ep.colorId };
            });
        } else {
            // Random Generation
            this.generateRandomPuzzle();
        }

        this.gameState = 'playing';
        this.resize();
    }

    generateRandomPuzzle() {
        // Path-First Generation Algorithm
        // 1. Fill grid with placeholder paths (worms)
        // 2. Start from random points, wander until stuck or hit edge/other path

        const size = this.gridSize;
        const grid = Array(size).fill(0).map(() => Array(size).fill(-1)); // -1 empty

        let colorId = 0;
        let attempts = 0;
        let filledCount = 0;
        const totalCells = size * size;

        while (filledCount < totalCells && attempts < 1000) {
            // Find an empty cell to start
            let startR, startC;
            let found = false;

            // Try to find empty cell
            for (let i = 0; i < 50; i++) {
                const r = Math.floor(Math.random() * size);
                const c = Math.floor(Math.random() * size);
                if (grid[r][c] === -1) {
                    startR = r; startC = c;
                    found = true;
                    break;
                }
            }

            if (!found) {
                // Scan linear if random fails
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size; c++) {
                        if (grid[r][c] === -1) {
                            startR = r; startC = c;
                            found = true;
                            // break double loop
                            r = size; c = size;
                        }
                    }
                }
            }

            if (!found) break; // Full

            // Grow a path from here
            let path = [{ r: startR, c: startC }];
            grid[startR][startC] = colorId;
            filledCount++;

            let curr = { r: startR, c: startC };
            let stuck = false;

            while (!stuck) {
                // Get valid neighbors
                const neighbors = [];
                const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

                for (let d of dirs) {
                    const nr = curr.r + d[0];
                    const nc = curr.c + d[1];
                    if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === -1) {
                        neighbors.push({ r: nr, c: nc });
                    }
                }

                if (neighbors.length === 0) {
                    stuck = true;
                } else {
                    // Choose random neighbor
                    const next = neighbors[Math.floor(Math.random() * neighbors.length)];
                    grid[next.r][next.c] = colorId;
                    path.push(next);
                    curr = next;
                    filledCount++;

                    // Randomly stop path to allow shorter paths? 
                    // No, for "Flow" we usually want to fill as much as possible.
                }
            }

            // If path is too short (length 1), discard it?
            if (path.length < 2) {
                // Reset this cell to -1
                grid[path[0].r][path[0].c] = -1;
                filledCount--;
                // Try again
                attempts++;
                continue;
            }

            colorId++;
            if (colorId >= this.colors.length) break; // Too many colors
        }

        // Now convert this full grid into endpoints
        const seenColors = new Set();

        // Helper to find path endpoints
        // An endpoint in our generated grid is a cell with only 1 neighbor of same color
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const cid = grid[r][c];
                if (cid === -1) continue;

                // Count neighbors
                let n = 0;
                const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                for (let d of dirs) {
                    const nr = r + d[0];
                    const nc = c + d[1];
                    if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === cid) {
                        n++;
                    }
                }

                // Endpoints have 1 neighbor. Path body has 2.
                // If 0 neighbors, it's an island (shouldn't happen with length check >= 2).
                // If > 2, it's a branching path (shouldn't happen with our generation logic).

                if (n === 1) {
                    this.grid[r][c] = { type: 'endpoint', colorId: cid };
                    seenColors.add(cid);
                } else {
                    // It's a path, but we want the USER to draw it. So we clear it.
                    this.grid[r][c] = { type: 'empty', colorId: -1 };
                }
            }
        }

    }

    getCellFromPos(x, y) {
        if (x < this.offsetX || y < this.offsetY) return null;
        const c = Math.floor((x - this.offsetX) / this.cellSize);
        const r = Math.floor((y - this.offsetY) / this.cellSize);
        if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) return { r, c };
        return null;
    }

    handleMouseDown(e) {
        if (this.gameState !== 'playing') return;

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        this.startDrag(x, y);
    }

    handleTouchStart(e) {
        if (this.gameState !== 'playing') return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const touch = e.touches[0];
        const x = (touch.clientX - rect.left) * scaleX;
        const y = (touch.clientY - rect.top) * scaleY;

        this.startDrag(x, y);
    }

    startDrag(x, y) {
        const pos = this.getCellFromPos(x, y);
        if (!pos) return;

        const cell = this.grid[pos.r][pos.c];

        // Clear invalid feedback on interaction
        if (this.invalidCells.length > 0) {
            this.invalidCells = [];
            this.draw();
        }

        if (cell.type === 'endpoint' || cell.type === 'path') {
            this.isDragging = true;
            this.currentPathColorId = cell.colorId;
            this.lastCell = pos;

            if (cell.type === 'endpoint') {
                this.clearPath(this.currentPathColorId);
            } else {
                // If clicking on existing path, maybe truncate path from here?
                // For now, simpler to just start drawing.
            }
        }
    }

    handleMouseMove(e) {
        if (!this.isDragging) return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        this.continueDrag(x, y);
    }

    handleTouchMove(e) {
        if (!this.isDragging) return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const touch = e.touches[0];
        const x = (touch.clientX - rect.left) * scaleX;
        const y = (touch.clientY - rect.top) * scaleY;

        this.continueDrag(x, y);
    }

    continueDrag(x, y) {
        const pos = this.getCellFromPos(x, y);
        if (!pos) return;

        if (pos.r !== this.lastCell.r || pos.c !== this.lastCell.c) {
            const dr = Math.abs(pos.r - this.lastCell.r);
            const dc = Math.abs(pos.c - this.lastCell.c);

            if (dr + dc !== 1) return;

            const targetCell = this.grid[pos.r][pos.c];

            // Validate Move
            // Prevent self-intersection or T-junctions
            // Count neighbors for target cell before we enter? No, after we enter.

            if (targetCell.type === 'empty') {
                this.grid[pos.r][pos.c] = { type: 'path', colorId: this.currentPathColorId };
                this.lastCell = pos;
                this.draw();
            } else if (targetCell.type === 'endpoint' && targetCell.colorId === this.currentPathColorId) {
                // Connected to endpoint
                this.lastCell = pos;
                this.draw();
            } else if (targetCell.type === 'path' && targetCell.colorId === this.currentPathColorId) {
                // Backtracking logic: if we go back to a cell we already own, 
                // we should ideally truncate the path after that cell.
                // Simple approach: Allow moving over own path (no-op)
                this.lastCell = pos;
            }
        }
    }

    handleMouseUp() {
        if (this.isDragging) {
            this.isDragging = false;
            this.currentPathColorId = -1;
            this.checkWin();
        }
    }

    clearPath(colorId) {
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                if (this.grid[r][c].type === 'path' && this.grid[r][c].colorId === colorId) {
                    this.grid[r][c] = { type: 'empty', colorId: -1 };
                }
            }
        }
        this.draw();
    }

    checkWin() {
        this.invalidCells = [];

        let isFull = true;
        let emptyCells = [];

        // 1. Check Fullness
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                if (this.grid[r][c].type === 'empty') {
                    isFull = false;
                    emptyCells.push({ r, c });
                }
            }
        }

        // 2. Check Valid Connectivity (Degrees)
        let allColorsValid = true;

        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const cell = this.grid[r][c];
                if (cell.type === 'empty') continue;

                const neighbors = this.countNeighbors(r, c, cell.colorId);

                let isValidNode = true;
                if (cell.type === 'endpoint') {
                    if (neighbors !== 1) isValidNode = false;
                } else {
                    // Path
                    if (neighbors !== 2) isValidNode = false;
                }

                if (!isValidNode) {
                    allColorsValid = false;
                    // If grid is full, highlight these invalid nodes
                    if (isFull) {
                        this.invalidCells.push({ r, c });
                    }
                }
            }
        }

        if (isFull && allColorsValid) {
            this.gameState = 'won';
            this.draw();
            if (this.callbacks.onWin) this.callbacks.onWin();
        } else if (isFull && !allColorsValid) {
            // Grid is full but not valid -> Show errors
            this.draw();
        }
    }

    countNeighbors(r, c, colorId) {
        let count = 0;
        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (let d of dirs) {
            const nr = r + d[0];
            const nc = c + d[1];
            if (nr >= 0 && nr < this.gridSize && nc >= 0 && nc < this.gridSize) {
                const n = this.grid[nr][nc];
                if (n.colorId === colorId) count++;
            }
        }
        return count;
    }

    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Background
        const style = getComputedStyle(document.documentElement);
        const bg = style.getPropertyValue('--canvas-bg').trim() || '#fff';
        const gridColor = style.getPropertyValue('--grid-line-color').trim() || '#333';

        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Draw Grid
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= this.gridSize; i++) {
            const p = this.offsetX + i * this.cellSize;
            ctx.moveTo(p, this.offsetY);
            ctx.lineTo(p, this.offsetY + this.gridSize * this.cellSize);

            const p2 = this.offsetY + i * this.cellSize;
            ctx.moveTo(this.offsetX, p2);
            ctx.lineTo(this.offsetX + this.gridSize * this.cellSize, p2);
        }
        ctx.stroke();

        // Draw Invalid Highlights
        if (this.invalidCells.length > 0) {
            ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
            this.invalidCells.forEach(cell => {
                const x = this.offsetX + cell.c * this.cellSize;
                const y = this.offsetY + cell.r * this.cellSize;
                ctx.fillRect(x, y, this.cellSize, this.cellSize);
            });
        }

        // Draw Paths & Endpoints
        // Pass 1: Connections
        ctx.lineWidth = this.cellSize * 0.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const cell = this.grid[r][c];
                if (cell.colorId === -1) continue;

                const cx = this.offsetX + c * this.cellSize + this.cellSize / 2;
                const cy = this.offsetY + r * this.cellSize + this.cellSize / 2;

                ctx.strokeStyle = this.colors[cell.colorId % this.colors.length];

                // Check right neighbor
                if (c + 1 < this.gridSize && this.grid[r][c + 1].colorId === cell.colorId) {
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(cx + this.cellSize, cy);
                    ctx.stroke();
                }
                // Check bottom neighbor
                if (r + 1 < this.gridSize && this.grid[r + 1][c].colorId === cell.colorId) {
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(cx, cy + this.cellSize);
                    ctx.stroke();
                }
            }
        }

        // Pass 2: Dots
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const cell = this.grid[r][c];
                if (cell.type === 'endpoint') {
                    const cx = this.offsetX + c * this.cellSize + this.cellSize / 2;
                    const cy = this.offsetY + r * this.cellSize + this.cellSize / 2;

                    ctx.fillStyle = this.colors[cell.colorId % this.colors.length];
                    ctx.beginPath();
                    ctx.arc(cx, cy, this.cellSize * 0.35, 0, Math.PI * 2);
                    ctx.fill();

                    // Show valid/invalid state?
                    // Maybe small indicator if this node is invalid
                    if (this.invalidCells.some(ic => ic.r === r && ic.c === c)) {
                        ctx.strokeStyle = 'red';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    }
                }
            }
        }
    }
}
