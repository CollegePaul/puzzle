/**
 * Nonogram Puzzle Module
 */
export default class Nonogram {
    constructor(canvas, callbacks) {
        this.canvas = canvas;
        this.callbacks = callbacks || {};
        this.ctx = canvas.getContext('2d');

        // Configuration
        this.gridSize = 8;
        this.cellSize = 40; // Will be calculated dynamically based on canvas size
        this.clueSize = 0;  // Will be calculated
        this.padding = 20;

        // Colors (pulled from CSS variables in a real scenario, but hardcoded fallback for now or helper)
        this.colors = {
            bg: '#ffffff',
            grid: '#333333',
            filled: '#333333',
            crossed: '#ef4444',
            empty: '#ffffff',
            success: '#2ecc71', // Green for success
            highlight: 'rgba(59, 130, 246, 0.2)' // Light blue for hover
        };

        // State
        this.solution = []; // 2D array 0/1
        this.playerGrid = []; // 2D array 0: Empty, 1: Filled, 2: Crossed
        this.rowClues = [];
        this.colClues = [];
        this.isDragging = false;
        this.isSolved = false;
        this.dragType = 0; // The state we are painting (1 or 2)
        this.lastHoveredCell = { r: -1, c: -1 };

        // Bind events
        this.bindEvents();
    }

    bindEvents() {
        // We bind these to the canvas, but need to be careful to remove them if the puzzle is unloaded.
        // For this simple implementation, we assume the canvas is dedicated or cleared.
        // A better approach in a polished app is to have a teardown method.

        // Prevent context menu on right click
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());

        // Resize observer to handle responsiveness
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.canvas.parentElement);

        // Save bound handlers for removal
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
        this.playerGrid = Array(this.gridSize).fill(0).map(() => Array(this.gridSize).fill(0));
        this.isSolved = false;
        this.draw();
    }

    newGame(config) {
        // 1. Setup Clues
        if (config && config.clues) {
            // Premade Puzzle
            this.rowClues = config.clues.rows;
            this.colClues = config.clues.columns;
            this.solution = null; // No solution grid for premade
        } else {
            // Random Puzzle
            // Generate Random Solution
            this.solution = [];
            for (let r = 0; r < this.gridSize; r++) {
                const row = [];
                for (let c = 0; c < this.gridSize; c++) {
                    // ~60% fill rate usually makes for decent random puzzles
                    row.push(Math.random() > 0.4 ? 1 : 0);
                }
                this.solution.push(row);
            }

            // Ensure not empty
            let totalFilled = this.solution.reduce((acc, row) => acc + row.reduce((a, b) => a + b, 0), 0);
            if (totalFilled === 0) {
                this.solution[0][0] = 1; // Minimum viable
            }

            // Calculate Clues
            this.calculateClues();
        }

        // 3. Reset Player Grid
        this.playerGrid = Array(this.gridSize).fill(0).map(() => Array(this.gridSize).fill(0));
        this.isSolved = false;

        // 4. Initial Draw
        this.resize(); // This calls draw
    }

    calculateClues() {
        this.rowClues = this.solution.map(row => this.getSequence(row));

        this.colClues = [];
        for (let c = 0; c < this.gridSize; c++) {
            const col = [];
            for (let r = 0; r < this.gridSize; r++) {
                col.push(this.solution[r][c]);
            }
            this.colClues.push(this.getSequence(col));
        }
    }

    getSequence(arr) {
        const seq = [];
        let count = 0;
        for (let val of arr) {
            if (val === 1) {
                count++;
            } else if (count > 0) {
                seq.push(count);
                count = 0;
            }
        }
        if (count > 0) seq.push(count);
        return seq;
    }

    resize() {
        const container = this.canvas.parentElement;
        const size = Math.min(container.clientWidth, container.clientHeight);

        // Set actual canvas size (high DPI support could be added here)
        this.canvas.width = size;
        this.canvas.height = size;

        // Calculate dimensions
        // Reserve space for clues. 
        // Max clues for 8x8 is 4 (e.g. 1 1 1 1). Text needs space.
        // Let's allocate roughly 25% for top/left clues.
        const headerSize = Math.floor(size * 0.25);
        this.clueSize = headerSize;

        const availableSpace = size - headerSize - this.padding * 2;
        this.cellSize = Math.floor(availableSpace / this.gridSize);

        this.draw();
    }

    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Update colors from CSS variables
        const style = getComputedStyle(document.documentElement);
        this.colors.bg = style.getPropertyValue('--canvas-bg').trim() || '#fff';
        this.colors.grid = style.getPropertyValue('--grid-line-color').trim() || '#333';
        this.colors.filled = style.getPropertyValue('--filled-color').trim() || '#333';
        this.colors.crossed = style.getPropertyValue('--crossed-color').trim() || '#ea4444';
        this.colors.text = style.getPropertyValue('--text-color').trim() || '#333';

        // Background
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, w, h);

        const startX = this.clueSize + this.padding;
        const startY = this.clueSize + this.padding;

        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 1;
        ctx.font = '14px "Segoe UI", Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.colors.text;

        // Draw Row Clues
        ctx.textAlign = 'right'; // Right align to be closer to the grid
        for (let r = 0; r < this.gridSize; r++) {
            const clues = this.rowClues[r];
            const text = clues.join(' ');
            const yc = startY + r * this.cellSize + this.cellSize / 2;
            // Draw at startX - padding (slightly left of the grid start)
            ctx.fillText(text, startX - 8, yc);
        }
        ctx.textAlign = 'center'; // Reset for columns

        // Draw Column Clues
        for (let c = 0; c < this.gridSize; c++) {
            const clues = this.colClues[c];
            // Stack vertical
            const xc = startX + c * this.cellSize + this.cellSize / 2;
            let yBase = startY - 10;
            // Draw from bottom up
            for (let i = clues.length - 1; i >= 0; i--) {
                ctx.fillText(clues[i], xc, yBase);
                yBase -= 18;
            }
        }

        // Draw Grid & Cells
        for (let r = 0; r < this.gridSize; r++) {
            for (let c = 0; c < this.gridSize; c++) {
                const x = startX + c * this.cellSize;
                const y = startY + r * this.cellSize;

                // Fill
                const val = this.playerGrid[r][c];
                if (val === 1) { // Filled
                    ctx.fillStyle = this.isSolved ? this.colors.success : this.colors.filled;
                    ctx.fillRect(x + 2, y + 2, this.cellSize - 4, this.cellSize - 4);
                } else if (val === 2) { // Crossed
                    ctx.beginPath();
                    ctx.strokeStyle = this.colors.crossed;
                    ctx.lineWidth = 2;
                    ctx.moveTo(x + 4, y + 4);
                    ctx.lineTo(x + this.cellSize - 4, y + this.cellSize - 4);
                    ctx.moveTo(x + this.cellSize - 4, y + 4);
                    ctx.lineTo(x + 4, y + this.cellSize - 4);
                    ctx.stroke();
                }

                // Grid lines (rect)
                ctx.strokeStyle = this.colors.grid;
                ctx.strokeRect(x, y, this.cellSize, this.cellSize);
            }
        }

        // Thick borders for 5x5 blocks (not strictly necessary for 8x8 but nice)
        // For 8x8, let's just do a thick outer border
        ctx.lineWidth = 3;
        ctx.strokeRect(startX, startY, this.cellSize * this.gridSize, this.cellSize * this.gridSize);
    }

    getCellFromPos(x, y) {
        const startX = this.clueSize + this.padding;
        const startY = this.clueSize + this.padding;

        if (x < startX || y < startY) return null;

        const c = Math.floor((x - startX) / this.cellSize);
        const r = Math.floor((y - startY) / this.cellSize);

        if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
            return { r, c };
        }
        return null;
    }

    handleMouseDown(e) {
        if (this.isSolved) return; // Prevent interaction after win

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const cell = this.getCellFromPos(x, y);
        if (!cell) return;

        // Determine action
        // Left click = Toggle Fill (1)
        // Right click = Toggle Cross (2)

        const isRightClick = e.button === 2;
        const currentVal = this.playerGrid[cell.r][cell.c];

        if (isRightClick) {
            // Toggle Cross
            this.dragType = currentVal === 2 ? 0 : 2;
        } else {
            // Toggle Fill
            // If it's a cross, we might want to clear it first or ignore logic. 
            // Standard logic: Toggle between 0 and 1.
            this.dragType = currentVal === 1 ? 0 : 1;
        }

        this.isDragging = true;
        this.paintCell(cell.r, cell.c);
        this.draw();
    }

    handleMouseMove(e) {
        if (!this.isDragging || this.isSolved) return;

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const cell = this.getCellFromPos(x, y);

        if (cell && (cell.r !== this.lastHoveredCell.r || cell.c !== this.lastHoveredCell.c)) {
            this.paintCell(cell.r, cell.c);
            this.draw();
            this.lastHoveredCell = cell;
        }
    }

    handleMouseUp() {
        if (this.isSolved) return; // Prevent interaction after win
        this.isDragging = false;
        this.checkWin();
    }

    paintCell(r, c) {
        // Don't overwrite existing marks if we are not in "erase" mode?
        // Simple paint logic: Force state to dragType
        // But usually, you don't want to overwrite 'Crosses' with 'Fills' accidentally.
        // Let's implement smart painting:
        // If dragType is Fill (1), only overwrite 0 or 1. Don't overwrite 2.
        // If dragType is Cross (2), only overwrite 0 or 2. Don't overwrite 1.
        // If dragType is Empty (0), overwrite anything.

        const current = this.playerGrid[r][c];

        if (this.dragType === 1 && current === 2) return; // Don't fill over cross
        if (this.dragType === 2 && current === 1) return; // Don't cross over fill

        this.playerGrid[r][c] = this.dragType;
    }

    checkWin() {
        // Validation now needs to check against Clues, because we might not have 'solution' for premade puzzles.

        // 1. Check Rows
        for (let r = 0; r < this.gridSize; r++) {
            const currentRow = this.playerGrid[r].map(cell => cell === 1 ? 1 : 0);
            const currentSeq = this.getSequence(currentRow);
            const targetSeq = this.rowClues[r];

            // Compare arrays
            if (currentSeq.length !== targetSeq.length) return false;
            if (!currentSeq.every((val, index) => val === targetSeq[index])) return false;
        }

        // 2. Check Columns
        for (let c = 0; c < this.gridSize; c++) {
            const currentCol = [];
            for (let r = 0; r < this.gridSize; r++) {
                currentCol.push(this.playerGrid[r][c] === 1 ? 1 : 0);
            }
            const currentSeq = this.getSequence(currentCol);
            const targetSeq = this.colClues[c];

            // Compare arrays
            if (currentSeq.length !== targetSeq.length) return false;
            if (!currentSeq.every((val, index) => val === targetSeq[index])) return false;
        }

        // Win!
        if (!this.isSolved) {
            this.isSolved = true;
            this.draw(); // Redraw to show success color
            setTimeout(() => {
                if (this.callbacks.onWin) this.callbacks.onWin();
            }, 100);
        }
        return true;
    }
}
