/**
 * Minesweeper Puzzle Module
 */
export default class Minesweeper {
    constructor(canvas, callbacks) {
        this.canvas = canvas;
        this.callbacks = callbacks || {};
        this.ctx = canvas.getContext('2d');

        // Configuration
        this.gridSize = 8;
        this.mineCount = 10;
        this.cellSize = 40;
        this.padding = 20;

        // Colors
        this.colors = {
            bg: '#ffffff',
            grid: '#333333',
            hidden: '#aaaaaa', // darker grey for hidden
            revealed: '#ffffff',
            flag: '#ef4444',
            mine: '#000000',
            text: '#333333',
            numbers: [
                '', // 0
                '#3b82f6', // 1: Blue
                '#10b981', // 2: Green
                '#ef4444', // 3: Red
                '#8b5cf6', // 4: Purple
                '#f59e0b', // 5: Orange
                '#06b6d4', // 6: Cyan
                '#111111', // 7: Black
                '#6b7280'  // 8: Gray
            ]
        };

        // State
        this.grid = []; // Stores cell data
        this.gameState = 'playing'; // playing, won, lost
        this.lastHoveredCell = { r: -1, c: -1 };
        
        this.offsetX = 0;
        this.offsetY = 0;

        // Bind events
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
            contextmenu: e => e.preventDefault()
        };

        Object.entries(this.handlers).forEach(([event, handler]) => {
            this.canvas.addEventListener(event, handler);
        });
    }

    destroy() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
        Object.entries(this.handlers).forEach(([event, handler]) => {
            this.canvas.removeEventListener(event, handler);
        });
    }

    reset() {
        // Reset with same config
        this.newGame({ size: this.gridSize, mines: this.mineCount });
    }

    newGame(config = {}) {
        this.gridSize = config.size || 8;
        // Allow updating mines if provided, else keep ratio or default
        if (config.mines) {
             this.mineCount = config.mines;
        } else {
             this.mineCount = Math.floor(this.gridSize * this.gridSize * 0.15); 
        }

        // 1. Initialize Grid
        this.grid = [];
        for (let r = 0; r < this.gridSize; r++) {
            const row = [];
            for (let c = 0; c < this.gridSize; c++) {
                row.push({
                    r, c,
                    isMine: false,
                    neighborMines: 0,
                    state: 'hidden' // hidden, revealed, flagged
                });
            }
            this.grid.push(row);
        }

        // 2. Place Mines
        let minesPlaced = 0;
        // Safety break
        let attempts = 0;
        while (minesPlaced < this.mineCount && attempts < 1000) {
            const r = Math.floor(Math.random() * this.gridSize);
            const c = Math.floor(Math.random() * this.gridSize);
            if (!this.grid[r][c].isMine) {
                this.grid[r][c].isMine = true;
                minesPlaced++;
            }
            attempts++;
        }

        // 3. Calculate Numbers
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                if (!this.grid[r][c].isMine) {
                    this.grid[r][c].neighborMines = this.countNeighborMines(r, c);
                }
            }
        }

        this.gameState = 'playing';
        this.resize();
    }

    countNeighborMines(r, c) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < this.gridSize && nc >= 0 && nc < this.gridSize) {
                    if (this.grid[nr][nc].isMine) count++;
                }
            }
        }
        return count;
    }

    resize() {
        const container = this.canvas.parentElement;
        if (!container) return;
        
        const size = Math.min(container.clientWidth, container.clientHeight);

        this.canvas.width = size;
        this.canvas.height = size;

        const availableSpace = size - this.padding * 2;
        this.cellSize = Math.floor(availableSpace / this.gridSize);

        // Center grid
        this.offsetX = (size - this.cellSize * this.gridSize) / 2;
        this.offsetY = (size - this.cellSize * this.gridSize) / 2;

        this.draw();
    }

    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Check dark mode
        const style = getComputedStyle(document.documentElement);
        this.colors.bg = style.getPropertyValue('--canvas-bg').trim() || '#fff';
        this.colors.grid = style.getPropertyValue('--grid-line-color').trim() || '#333';
        
        // Clear
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, w, h);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Font size relative to cell
        const fontSize = Math.floor(this.cellSize * 0.6);
        ctx.font = `bold ${fontSize}px "Segoe UI", Arial`;

        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const x = this.offsetX + c * this.cellSize;
                const y = this.offsetY + r * this.cellSize;
                const cell = this.grid[r][c];

                this.drawCell(ctx, x, y, cell);
            }
        }
    }

    drawCell(ctx, x, y, cell) {
        // Background
        if (cell.state === 'hidden' || cell.state === 'flagged') {
            // Draw 3D-ish button look
            ctx.fillStyle = this.colors.hidden;
            ctx.fillRect(x, y, this.cellSize, this.cellSize);

            // Bevel
            const b = 3; 
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + this.cellSize, y);
            ctx.lineTo(x + this.cellSize - b, y + b);
            ctx.lineTo(x + b, y + b);
            ctx.lineTo(x + b, y + this.cellSize - b);
            ctx.lineTo(x, y + this.cellSize);
            ctx.fill();

            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.moveTo(x + this.cellSize, y + this.cellSize);
            ctx.lineTo(x, y + this.cellSize);
            ctx.lineTo(x + b, y + this.cellSize - b);
            ctx.lineTo(x + this.cellSize - b, y + this.cellSize - b);
            ctx.lineTo(x + this.cellSize - b, y + b);
            ctx.lineTo(x + this.cellSize, y);
            ctx.fill();

        } else {
             // Revealed
             ctx.strokeStyle = '#ccc';
             ctx.lineWidth = 1;
             ctx.fillStyle = this.colors.revealed;
             ctx.fillRect(x, y, this.cellSize, this.cellSize);
             ctx.strokeRect(x, y, this.cellSize, this.cellSize);
        }

        // Content
        const cx = x + this.cellSize / 2;
        const cy = y + this.cellSize / 2;

        if (cell.state === 'flagged') {
            ctx.fillStyle = this.colors.flag;
            ctx.fillText('🚩', cx, cy);
        } else if (cell.state === 'revealed') {
            if (cell.isMine) {
                 ctx.fillStyle = 'black';
                 // If game lost and this was the mine that killed us, make it red background?
                 // For now simple.
                 ctx.fillText('💣', cx, cy);
            } else if (cell.neighborMines > 0) {
                 ctx.fillStyle = this.colors.numbers[cell.neighborMines];
                 ctx.fillText(cell.neighborMines, cx, cy);
            }
        }
        
        // Show mines if lost
        if (this.gameState === 'lost' && cell.isMine && cell.state !== 'flagged') {
             ctx.fillStyle = 'rgba(255, 0, 0, 0.2)';
             ctx.fillRect(x, y, this.cellSize, this.cellSize);
             ctx.fillStyle = 'black';
             ctx.fillText('💣', cx, cy);
        }
        // Show wrong flags if lost
        if (this.gameState === 'lost' && !cell.isMine && cell.state === 'flagged') {
             ctx.fillStyle = 'red';
             ctx.fillText('❌', cx, cy);
        }
    }

    handleMouseDown(e) {
        if (this.gameState !== 'playing') return;

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const cellPos = this.getCellFromPos(x, y);
        if (!cellPos) return;

        const cell = this.grid[cellPos.r][cellPos.c];

        if (e.button === 2) { // Right Click
            if (cell.state === 'hidden') cell.state = 'flagged';
            else if (cell.state === 'flagged') cell.state = 'hidden';
            this.draw();
        } else if (e.button === 0) { // Left Click
             this.reveal(cellPos.r, cellPos.c);
             this.draw();
             this.checkWin();
        }
    }
    
    reveal(r, c) {
        const cell = this.grid[r][c];
        if (cell.state !== 'hidden') return; // Can't reveal flagged or already revealed

        cell.state = 'revealed';

        if (cell.isMine) {
            this.gameState = 'lost';
        } else if (cell.neighborMines === 0) {
            // Recursive reveal
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                   const nr = r + dr;
                   const nc = c + dc;
                   if (nr >= 0 && nr < this.gridSize && nc >= 0 && nc < this.gridSize) {
                       this.reveal(nr, nc);
                   }
                }
            }
        }
    }

    handleMouseMove(e) {}
    handleMouseUp(e) {}

    checkWin() {
        if (this.gameState === 'lost') return;

        let won = true;
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const cell = this.grid[r][c];
                if (!cell.isMine && cell.state !== 'revealed') {
                    won = false;
                    break;
                }
            }
        }

        if (won) {
            this.gameState = 'won';
            // Flag all mines
            this.grid.forEach(row => row.forEach(cell => {
                if(cell.isMine) cell.state = 'flagged';
            }));
            this.draw();
            if (this.callbacks.onWin) this.callbacks.onWin();
        }
    }

    getCellFromPos(x, y) {
        if (x < this.offsetX || y < this.offsetY) return null;
        
        const c = Math.floor((x - this.offsetX) / this.cellSize);
        const r = Math.floor((y - this.offsetY) / this.cellSize);

        if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
            return { r, c };
        }
        return null;
    }
}
