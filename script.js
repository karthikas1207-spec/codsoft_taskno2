/**
 * AI Tic-Tac-Toe Game Using Minimax Algorithm
 * ============================================
 * A beginner-friendly implementation with:
 * - Minimax + Alpha-Beta pruning for optimal AI play
 * - Difficulty levels (Easy, Medium, Impossible)
 * - Score tracking, theme toggle, and sound effects
 */

/* ============================================
   CONSTANTS & GAME CONFIGURATION
   ============================================ */

const PLAYER = 'X';  // Human always plays X
const AI = 'O';      // Computer always plays O

// All 8 winning lines on a 3x3 board (indices 0-8)
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6]             // diagonals
];

// Delay before AI places O (feels more natural)
const AI_MOVE_DELAY_MIN = 500;
const AI_MOVE_DELAY_MAX = 800;

/* ============================================
   DOM ELEMENT REFERENCES
   ============================================ */

const boardElement = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const statusElement = document.getElementById('status');
const turnIndicator = document.getElementById('turn-indicator');
const restartBtn = document.getElementById('restart-btn');
const difficultySelect = document.getElementById('difficulty');
const themeToggle = document.getElementById('theme-toggle');
const soundToggle = document.getElementById('sound-toggle');
const scorePlayerEl = document.getElementById('score-player');
const scoreAiEl = document.getElementById('score-ai');
const scoreDrawEl = document.getElementById('score-draw');

/* ============================================
   GAME STATE VARIABLES
   ============================================ */

// Board is a 1D array of 9 cells: '' = empty, 'X' = player, 'O' = AI
let board = ['', '', '', '', '', '', '', '', ''];

let gameActive = true;      // false when game is over
let isAiThinking = false;   // prevents clicks during AI turn
let soundEnabled = true;

// Persistent scores (saved in browser localStorage)
let scores = {
  player: 0,
  ai: 0,
  draw: 0
};

/* ============================================
   INITIALIZATION
   ============================================ */

function init() {
  loadScores();
  loadTheme();
  attachEventListeners();
  updateScoreDisplay();
}

function attachEventListeners() {
  // Click or keyboard on each cell
  cells.forEach((cell) => {
    cell.addEventListener('click', handleCellClick);
    cell.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleCellClick({ currentTarget: cell });
      }
    });
  });

  restartBtn.addEventListener('click', restartGame);
  difficultySelect.addEventListener('change', restartGame);
  themeToggle.addEventListener('click', toggleTheme);
  soundToggle.addEventListener('click', toggleSound);
}

// Start when DOM is ready
document.addEventListener('DOMContentLoaded', init);

/* ============================================
   USER INPUT HANDLING
   ============================================ */

/**
 * Called when the human clicks an empty cell.
 * Validates the move, places X, then triggers the AI.
 */
function handleCellClick(event) {
  const cell = event.currentTarget;
  const index = parseInt(cell.dataset.index, 10);

  // Ignore invalid clicks
  if (!gameActive || isAiThinking || board[index] !== '') {
    return;
  }

  // Place player's mark
  makeMove(index, PLAYER);

  // Check if player won or board is full
  const result = checkGameResult();
  if (result) {
    endGame(result);
    return;
  }

  // AI's turn
  triggerAiMove();
}

/**
 * Updates board array and cell UI for a given move.
 */
function makeMove(index, player) {
  board[index] = player;
  const cell = cells[index];
  cell.textContent = player;
  cell.classList.add('filled', player.toLowerCase());
  cell.setAttribute('aria-label', `Cell ${index + 1}, ${player}`);
  playSound(player === PLAYER ? 'place' : 'place');
}

/* ============================================
   AI MOVE LOGIC
   ============================================ */

/**
 * Shows "AI thinking..." then picks a move based on difficulty.
 */
function triggerAiMove() {
  isAiThinking = true;
  boardElement.classList.add('ai-thinking');
  setStatus('AI is thinking...', 'thinking');
  turnIndicator.classList.add('hidden');

  const delay =
    AI_MOVE_DELAY_MIN +
    Math.random() * (AI_MOVE_DELAY_MAX - AI_MOVE_DELAY_MIN);

  setTimeout(() => {
    const moveIndex = findBestMove();
    if (moveIndex !== -1) {
      makeMove(moveIndex, AI);
      playSound('place');
    }

    isAiThinking = false;
    boardElement.classList.remove('ai-thinking');

    const result = checkGameResult();
    if (result) {
      endGame(result);
    } else {
      setStatus('Your turn — place an X', '');
      turnIndicator.classList.remove('hidden');
      turnIndicator.className = 'turn-indicator turn-player';
      turnIndicator.querySelector('.turn-symbol').textContent = 'X';
    }
  }, delay);
}

/**
 * Chooses the AI move based on selected difficulty.
 * - impossible: always optimal (Minimax)
 * - medium: ~40% random suboptimal moves
 * - easy: ~70% random moves
 */
function findBestMove() {
  const difficulty = difficultySelect.value;
  const emptyIndices = board
    .map((val, i) => (val === '' ? i : -1))
    .filter((i) => i !== -1);

  if (emptyIndices.length === 0) return -1;

  // Optimal move from Minimax (with alpha-beta pruning)
  const bestMove = getMinimaxBestMove();

  if (difficulty === 'impossible') {
    return bestMove;
  }

  const randomChance = difficulty === 'easy' ? 0.7 : 0.4;
  if (Math.random() < randomChance) {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  return bestMove;
}

/**
 * Wrapper: runs Minimax from AI's perspective and returns best cell index.
 */
function getMinimaxBestMove() {
  let bestScore = -Infinity;
  let bestMove = -1;

  for (let i = 0; i < 9; i++) {
    if (board[i] === '') {
      board[i] = AI;
      // Score from AI's view: higher is better for AI
      const score = minimax(board, 0, false, -Infinity, Infinity);
      board[i] = '';

      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
  }

  return bestMove;
}

/* ============================================
   MINIMAX ALGORITHM (with Alpha-Beta Pruning)
   ============================================
 *
 * Minimax imagines every possible future game tree:
 * - AI (maximizer) wants the HIGHEST score
 * - Human (minimizer) wants the LOWEST score
 *
 * Scores (from AI's perspective):
 *   +10  = AI wins
 *   -10  = Human wins
 *     0  = Draw
 *
 * Alpha-Beta pruning skips branches that cannot
 * change the final decision — same result, faster.
 */

/**
 * Recursive Minimax with alpha-beta pruning.
 *
 * @param {string[]} currentBoard - Current board state
 * @param {number} depth - How many moves deep we are (for depth-based scoring)
 * @param {boolean} isMaximizing - true if AI's turn, false if human's turn
 * @param {number} alpha - Best score maximizer can guarantee
 * @param {number} beta - Best score minimizer can guarantee
 * @returns {number} Evaluated score for this position
 */
function minimax(currentBoard, depth, isMaximizing, alpha, beta) {
  const winner = checkWinner(currentBoard);

  // Terminal states — return scores (prefer faster wins / slower losses)
  if (winner === AI) return 10 - depth;
  if (winner === PLAYER) return depth - 10;
  if (isBoardFull(currentBoard)) return 0;

  if (isMaximizing) {
    // AI's turn: pick move with maximum score
    let maxEval = -Infinity;

    for (let i = 0; i < 9; i++) {
      if (currentBoard[i] === '') {
        currentBoard[i] = AI;
        const evalScore = minimax(currentBoard, depth + 1, false, alpha, beta);
        currentBoard[i] = '';

        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);

        // Beta cut: minimizer already has a better option
        if (beta <= alpha) break;
      }
    }

    return maxEval;
  } else {
    // Human's turn: pick move with minimum score (worst for AI)
    let minEval = Infinity;

    for (let i = 0; i < 9; i++) {
      if (currentBoard[i] === '') {
        currentBoard[i] = PLAYER;
        const evalScore = minimax(currentBoard, depth + 1, true, alpha, beta);
        currentBoard[i] = '';

        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);

        // Alpha cut: maximizer already has a better option
        if (beta <= alpha) break;
      }
    }

    return minEval;
  }
}

/* ============================================
   WIN DETECTION & GAME RESULT
   ============================================ */

/**
 * Returns 'X', 'O', or null if no winner yet.
 * Checks all rows, columns, and diagonals.
 */
function checkWinner(boardState = board) {
  for (const [a, b, c] of WIN_LINES) {
    if (
      boardState[a] !== '' &&
      boardState[a] === boardState[b] &&
      boardState[a] === boardState[c]
    ) {
      return boardState[a];
    }
  }
  return null;
}

/**
 * True when every cell is filled.
 */
function isBoardFull(boardState = board) {
  return boardState.every((cell) => cell !== '');
}

/**
 * Returns { type: 'win'|'draw', winner?, line? } or null if game continues.
 */
function checkGameResult() {
  const winner = checkWinner();

  if (winner) {
    const line = getWinningLine();
    return { type: 'win', winner, line };
  }

  if (isBoardFull()) {
    return { type: 'draw' };
  }

  return null;
}

/**
 * Finds which winning line indices belong to the current winner.
 */
function getWinningLine() {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return line;
    }
  }
  return null;
}

/* ============================================
   END GAME & UI UPDATES
   ============================================ */

function endGame(result) {
  gameActive = false;
  boardElement.classList.add('disabled');
  turnIndicator.classList.add('hidden');

  if (result.type === 'win') {
    highlightWinningCells(result.line);
    playSound('win');

    if (result.winner === PLAYER) {
      setStatus('You win! Great job!', 'win');
      scores.player++;
    } else {
      setStatus('AI wins! Try again.', 'lose');
      scores.ai++;
      playSound('lose');
    }
  } else {
    setStatus("It's a draw!", 'draw');
    scores.draw++;
    playSound('draw');
  }

  saveScores();
  updateScoreDisplay();
}

/**
 * Adds visual highlight to the three winning cells.
 */
function highlightWinningCells(line) {
  if (!line) return;
  line.forEach((index) => {
    cells[index].classList.add('winning');
  });
}

/**
 * Updates status text with fade animation class.
 */
function setStatus(message, className) {
  statusElement.textContent = message;
  statusElement.className = 'status' + (className ? ' ' + className : '');
}

/* ============================================
   RESTART GAME
   ============================================ */

function restartGame() {
  board = ['', '', '', '', '', '', '', '', ''];
  gameActive = true;
  isAiThinking = false;

  boardElement.classList.remove('disabled', 'ai-thinking');

  cells.forEach((cell, index) => {
    cell.textContent = '';
    cell.className = 'cell';
    cell.setAttribute('aria-label', `Cell ${index + 1}, empty`);
  });

  setStatus('Your turn — place an X', '');
  turnIndicator.classList.remove('hidden');
  turnIndicator.className = 'turn-indicator turn-player';
  turnIndicator.querySelector('.turn-symbol').textContent = 'X';
}

/* ============================================
   SCORE PERSISTENCE
   ============================================ */

function updateScoreDisplay() {
  scorePlayerEl.textContent = scores.player;
  scoreAiEl.textContent = scores.ai;
  scoreDrawEl.textContent = scores.draw;
}

function saveScores() {
  localStorage.setItem('ttt-scores', JSON.stringify(scores));
}

function loadScores() {
  const saved = localStorage.getItem('ttt-scores');
  if (saved) {
    try {
      scores = JSON.parse(saved);
    } catch {
      scores = { player: 0, ai: 0, draw: 0 };
    }
  }
}

/* ============================================
   THEME TOGGLE (Dark / Light)
   ============================================ */

function toggleTheme() {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  themeToggle.querySelector('.theme-icon').textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('ttt-theme', isDark ? 'dark' : 'light');
}

function loadTheme() {
  if (localStorage.getItem('ttt-theme') === 'dark') {
    document.body.classList.add('dark');
    themeToggle.querySelector('.theme-icon').textContent = '☀️';
  }
}

/* ============================================
   SOUND EFFECTS (Web Audio API — no external files)
   ============================================ */

function toggleSound() {
  soundEnabled = !soundEnabled;
  soundToggle.querySelector('.sound-icon').textContent = soundEnabled ? '🔊' : '🔇';
}

/**
 * Generates short beep tones using Web Audio API.
 */
function playSound(type) {
  if (!soundEnabled) return;

  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const frequencies = {
      place: 440,
      win: 523,
      lose: 330,
      draw: 392
    };

    osc.frequency.value = frequencies[type] || 440;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Audio not supported — silently ignore
  }
}
