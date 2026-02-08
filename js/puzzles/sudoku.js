/**
 * Sudoku Puzzle Module
 */
export default class Sudoku {
    constructor(canvas, callbacks) {
        this.canvas = canvas;
        this.callbacks = callbacks || {};
        this.ctx = canvas.getContext('2d');

        // Configuration
        this.gridSize = 9;
        this.cellSize = 40;
        this.padding = 20;

        // Colors
        this.colors = {
            bg: '#ffffff',
            grid: '#333333',
            gridThick: '#000000',
            fixedText: '#000000',
            playerText: '#3b82f6', // Blue for user input
            highlight: 'rgba(59, 130, 246, 0.2)',
            selected: 'rgba(59, 130, 246, 0.4)',
            error: '#ef4444',
            success: '#2ecc71',
        };

        // State
        this.fixedGrid = []; // 9x9, values 1-9 or 0
        this.playerGrid = []; // 9x9, values 1-9 or 0
        this.selectedCell = null; // {r, c}
        this.isSolved = false;

        // Bind events
        this.bindEvents();
    }

    bindEvents() {
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());

        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.canvas.parentElement);

        this.handlers = {
            mousedown: this.handleMouseDown.bind(this),
            keydown: this.handleKeyDown.bind(this),
        };

        this.canvas.addEventListener('mousedown', this.handlers.mousedown);
        window.addEventListener('keydown', this.handlers.keydown);
    }

    destroy() {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }

        this.canvas.removeEventListener('mousedown', this.handlers.mousedown);
        window.removeEventListener('keydown', this.handlers.keydown);
    }

    reset() {
        // Clear player grid but keep fixed grid
        this.playerGrid = Array(this.gridSize).fill(0).map(() => Array(this.gridSize).fill(0));
        this.isSolved = false;
        this.selectedCell = null;
        this.draw();
    }

    newGame(config) {
        if (config && config.grid) {
            // Clone grid to avoid mutation issues
            this.fixedGrid = config.grid.map(row => [...row]);
        } else {
            // Default empty grid if no config (shouldn't happen with our setup)
            this.fixedGrid = Array(this.gridSize).fill(0).map(() => Array(this.gridSize).fill(0));
        }

        this.reset();
        this.resize();
    }

    resize() {
        const container = this.canvas.parentElement;
        const size = Math.min(container.clientWidth, container.clientHeight);

        this.canvas.width = size;
        this.canvas.height = size;

        const availableSpace = size - this.padding * 2;
        this.cellSize = Math.floor(availableSpace / this.gridSize);

        this.draw();
    }

    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Background
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, w, h);

        const startX = this.padding + (w - this.padding * 2 - this.cellSize * this.gridSize) / 2;
        const startY = this.padding + (h - this.padding * 2 - this.cellSize * this.gridSize) / 2;

        this.startX = startX;
        this.startY = startY;

        // Highlighting
        if (this.selectedCell) {
            const { r, c } = this.selectedCell;
            const x = startX + c * this.cellSize;
            const y = startY + r * this.cellSize;

            ctx.fillStyle = this.colors.selected;
            ctx.fillRect(x, y, this.cellSize, this.cellSize);

            // Highlight row and col
            ctx.fillStyle = this.colors.highlight;
            ctx.fillRect(startX, y, this.cellSize * this.gridSize, this.cellSize);
            ctx.fillRect(x, startY, this.cellSize, this.cellSize * this.gridSize);

            // Re-draw selected cell to be darker
            ctx.fillStyle = this.colors.selected;
            ctx.fillRect(x, y, this.cellSize, this.cellSize);
        }

        // Grid Lines
        ctx.beginPath();
        for (let i = 0; i <= this.gridSize; i++) {
            const pos = i * this.cellSize;
            const isThick = i % 3 === 0;

            ctx.lineWidth = isThick ? 3 : 1;
            ctx.strokeStyle = isThick ? this.colors.gridThick : this.colors.grid;

            // Vertical
            ctx.beginPath();
            ctx.moveTo(startX + pos, startY);
            ctx.lineTo(startX + pos, startY + this.cellSize * this.gridSize);
            ctx.stroke();

            // Horizontal
            ctx.beginPath();
            ctx.moveTo(startX, startY + pos);
            ctx.lineTo(startX + this.cellSize * this.gridSize, startY + pos);
            ctx.stroke();
        }

        // Numbers
        ctx.font = `${Math.floor(this.cellSize * 0.6)}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const fixedVal = this.fixedGrid[r][c];
                const playerVal = this.playerGrid[r][c];

                const x = startX + c * this.cellSize + this.cellSize / 2;
                const y = startY + r * this.cellSize + this.cellSize / 2 + 2; // +2 for visual centering

                if (fixedVal !== 0) {
                    ctx.fillStyle = this.colors.fixedText;
                    ctx.fillText(fixedVal, x, y);
                } else if (playerVal !== 0) {
                    ctx.fillStyle = this.isSolved ? this.colors.success : this.colors.playerText;
                    ctx.fillText(playerVal, x, y);
                }
            }
        }
    }

    getCellFromPos(x, y) {
        if (!this.startX) return null;

        const c = Math.floor((x - this.startX) / this.cellSize);
        const r = Math.floor((y - this.startY) / this.cellSize);

        if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
            return { r, c };
        }
        return null;
    }

    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const cell = this.getCellFromPos(x, y);

        if (cell) {
            this.selectedCell = cell;
        } else {
            this.selectedCell = null;
        }
        this.draw();
    }

    handleKeyDown(e) {
        if (!this.selectedCell || this.isSolved) return;

        const { r, c } = this.selectedCell;

        // If cell is fixed, cannot change
        if (this.fixedGrid[r][c] !== 0) return;

        // Numbers 1-9
        if (e.key >= '1' && e.key <= '9') {
            this.playerGrid[r][c] = parseInt(e.key);
            this.checkWin();
            this.draw();
            return;
        }

        // Backspace / Delete
        if (e.key === 'Backspace' || e.key === 'Delete') {
            this.playerGrid[r][c] = 0;
            this.draw();
            return;
        }

        // Navigation arrows
        if (e.key === 'ArrowUp') this.moveSelection(-1, 0);
        if (e.key === 'ArrowDown') this.moveSelection(1, 0);
        if (e.key === 'ArrowLeft') this.moveSelection(0, -1);
        if (e.key === 'ArrowRight') this.moveSelection(0, 1);
    }

    moveSelection(dr, dc) {
        let newR = this.selectedCell.r + dr;
        let newC = this.selectedCell.c + dc;

        // Clamp
        newR = Math.max(0, Math.min(this.gridSize - 1, newR));
        newC = Math.max(0, Math.min(this.gridSize - 1, newC));

        this.selectedCell = { r: newR, c: newC };
        this.draw();
    }

    checkWin() {
        // 1. Check if full
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                if (this.fixedGrid[r][c] === 0 && this.playerGrid[r][c] === 0) return false;
            }
        }

        // 2. Validate Rows, Cols, Boxes
        if (this.isValid()) {
            this.isSolved = true;
            this.draw();
            setTimeout(() => {
                if (this.callbacks.onWin) this.callbacks.onWin();
            }, 100);
            return true;
        }
        return false;
    }

    isValid() {
        const fullGrid = this.fixedGrid.map((row, r) => row.map((val, c) => val !== 0 ? val : this.playerGrid[r][c]));

        const checkSet = (arr) => {
            const seen = new Set();
            for (let val of arr) {
                if (val === 0) return false; // Should be full
                if (seen.has(val)) return false;
                seen.add(val);
            }
            return true;
        };

        // Rows
        for (let r = 0; r < 9; r++) {
            if (!checkSet(fullGrid[r])) return false;
        }

        // Cols
        for (let c = 0; c < 9; c++) {
            const col = [];
            for (let r = 0; r < 9; r++) col.push(fullGrid[r][c]);
            if (!checkSet(col)) return false;
        }

        // 3x3 Boxes
        for (let br = 0; br < 3; br++) {
            for (let bc = 0; bc < 3; bc++) {
                const box = [];
                for (let r = 0; r < 3; r++) {
                    for (let c = 0; c < 3; c++) {
                        box.push(fullGrid[br * 3 + r][bc * 3 + c]);
                    }
                }
                if (!checkSet(box)) return false;
            }
        }

        return true;
    }
}
