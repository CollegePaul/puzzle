/**
 * Main Application Logic
 */

// State
const state = {
    theme: localStorage.getItem('theme') || 'light',
    gameType: null, // 'nonogram' | 'sudoku'
    currentPuzzle: null,
    completedPuzzles: JSON.parse(localStorage.getItem('completedPuzzles') || '[]'),
};

// DOM Elements
const elements = {
    // Views
    homeView: document.getElementById('home-view'),
    menuView: document.getElementById('menu-view'),
    gameView: document.getElementById('game-view'),

    // Buttons
    themeToggle: document.getElementById('theme-toggle'),
    backBtn: document.getElementById('back-btn'),
    resetBtn: document.getElementById('reset-btn'),
    homeBtn: document.getElementById('home-btn'),

    // Game Type Buttons
    btnNonogram: document.getElementById('btn-nonogram'),
    btnSudoku: document.getElementById('btn-sudoku'),

    // Containers
    puzzleGrid: document.getElementById('puzzle-grid'),

    // Canvas
    canvas: document.getElementById('puzzle-canvas'),
};

// Initialization
function init() {
    applyTheme(state.theme);
    setupEventListeners();
    showHome();
}

// Event Listeners
function setupEventListeners() {
    // Theme Toggle
    elements.themeToggle.addEventListener('click', () => {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        localStorage.setItem('theme', state.theme);
        applyTheme(state.theme);
        if (state.currentPuzzle && state.currentPuzzle.draw) {
            state.currentPuzzle.draw();
        }
    });

    // Game Type Selection
    elements.btnNonogram.addEventListener('click', () => selectGameType('nonogram'));
    elements.btnSudoku.addEventListener('click', () => selectGameType('sudoku'));

    // Navigation
    elements.homeBtn.addEventListener('click', showHome);

    elements.backBtn.addEventListener('click', () => {
        showMenu();
        renderPuzzleMenu();
    });

    // Reset
    if (elements.resetBtn) {
        elements.resetBtn.addEventListener('click', () => {
            if (state.currentPuzzle) {
                state.currentPuzzle.reset();
            }
        });
    }
}

// Helpers
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
}

function showHome() {
    if (state.currentPuzzle && state.currentPuzzle.destroy) {
        state.currentPuzzle.destroy();
    }
    state.currentPuzzle = null;
    state.gameType = null;

    elements.homeView.classList.remove('hidden');
    elements.menuView.classList.add('hidden');
    elements.gameView.classList.add('hidden');
}

function selectGameType(type) {
    state.gameType = type;
    showMenu();
    renderPuzzleMenu();
}

function showMenu() {
    if (state.currentPuzzle && state.currentPuzzle.destroy) {
        state.currentPuzzle.destroy();
    }
    state.currentPuzzle = null;

    elements.homeView.classList.add('hidden');
    elements.gameView.classList.add('hidden');
    elements.menuView.classList.remove('hidden');
}

function showGame() {
    elements.menuView.classList.add('hidden');
    elements.gameView.classList.remove('hidden');
}

function saveProgress(puzzleId) {
    if (!state.completedPuzzles.includes(puzzleId)) {
        state.completedPuzzles.push(puzzleId);
        localStorage.setItem('completedPuzzles', JSON.stringify(state.completedPuzzles));
    }
}

async function renderPuzzleMenu() {
    const container = elements.puzzleGrid;
    container.innerHTML = '';

    // 1. Add Random Button (Only for Nonogram for now)
    if (state.gameType === 'nonogram') {
        const randomBtn = document.createElement('button');
        randomBtn.id = 'random-btn';
        randomBtn.className = 'puzzle-btn';
        randomBtn.innerHTML = '<span class="icon">🎲</span> Random (8x8)';
        randomBtn.onclick = () => loadGame('random');
        container.appendChild(randomBtn);
    }

    // 2. Load and Add Premade Puzzles
    try {
        let module;
        if (state.gameType === 'nonogram') {
            module = await import('./puzzles/json/nonogram.js');
        } else if (state.gameType === 'sudoku') {
            module = await import('./puzzles/json/sudoku.js');
        }

        const puzzles = module.default;

        puzzles.forEach(puzzle => {
            const btn = document.createElement('button');
            const isSolved = state.completedPuzzles.includes(puzzle.id);
            btn.className = `puzzle-btn ${isSolved ? 'solved' : ''}`;
            btn.dataset.id = puzzle.id;

            const icon = isSolved ? '✅' : '🧩';

            btn.innerHTML = `<span class="icon">${icon}</span> ${puzzle.name}`;
            btn.onclick = () => loadGame('premade', puzzle);
            container.appendChild(btn);
        });

    } catch (e) {
        console.error("Failed to load puzzle list", e);
    }
}

async function loadGame(mode, puzzleData = null) {
    try {
        let module;
        if (state.gameType === 'nonogram') {
            module = await import('./puzzles/nonogram.js');
        } else if (state.gameType === 'sudoku') {
            module = await import('./puzzles/sudoku.js');
        }

        showGame();

        // Initialize the puzzle module
        state.currentPuzzle = new module.default(elements.canvas, {
            onWin: () => {
                const hint = document.querySelector('.game-controls-hint');
                if (hint) hint.innerHTML = '<div style="color:var(--success-color); font-weight:bold; font-size:1.2rem;">🎉 PUZZLE SOLVED! 🎉</div>';

                // Save Progress if it's a premade puzzle
                if (mode === 'premade' && puzzleData) {
                    saveProgress(puzzleData.id);
                }
            },
        });

        // Expose for debugging/verification
        window.currentPuzzle = state.currentPuzzle;

        // Start Game
        if (mode === 'premade') {
            document.getElementById('puzzle-title').innerText = puzzleData.name;
            const desc = document.querySelector('.description');
            if (desc) {
                if (state.gameType === 'nonogram') {
                    desc.innerHTML = `Nonogram ${puzzleData.size}x${puzzleData.size} • <span class="difficulty-text ${puzzleData.difficulty}">${puzzleData.difficulty.toUpperCase()}</span>`;
                } else if (state.gameType === 'sudoku') {
                    desc.innerHTML = `Sudoku • <span class="difficulty-text ${puzzleData.difficulty}">${puzzleData.difficulty.toUpperCase()}</span>`;
                }
            }
            state.currentPuzzle.newGame(puzzleData);
        } else {
            document.getElementById('puzzle-title').innerText = "Random 8x8";
            const desc = document.querySelector('.description');
            if (desc) {
                desc.innerText = "Nonogram 8x8";
            }
            state.currentPuzzle.newGame();
        }

    } catch (error) {
        console.error('Failed to load puzzle module:', error);
        alert('Could not load puzzle module. Check console for details.');
    }
}

// Start
init();
