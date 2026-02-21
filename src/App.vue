<template>
  <div class="game-container">
    <h1>扫雷游戏</h1>
    <DifficultySelector
      :difficulty="difficulty"
      @change="handleDifficultyChange"
    />
    <GameControls
      :mineCount="mineCount"
      :time="time"
      :gameStatus="gameStatus"
      @reset="resetGame"
    />
    <GameBoard
      :board="board"
      :gameStatus="gameStatus"
      @cell-click="handleCellClick"
      @cell-right-click="handleCellRightClick"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import GameBoard from './components/GameBoard.vue';
import GameControls from './components/GameControls.vue';
import DifficultySelector from './components/DifficultySelector.vue';
import { generateBoard } from './utils/boardGenerator';
import type { Cell, Difficulty, GameStatus } from './types';

// 游戏状态
const difficulty = ref<Difficulty>('easy');
const gameStatus = ref<GameStatus>('ready');
const board = ref<Cell[][]>([]);
const mineCount = ref(0);
const time = ref(0);
let timerInterval: number | null = null;

// 难度配置
const difficultyConfig = {
  easy: { rows: 9, cols: 9, mines: 10 },
  medium: { rows: 16, cols: 16, mines: 40 },
  hard: { rows: 16, cols: 30, mines: 99 }
};

// 初始化游戏
const initGame = () => {
  const config = difficultyConfig[difficulty.value];
  board.value = generateBoard(config.rows, config.cols, config.mines);
  mineCount.value = config.mines;
  time.value = 0;
  gameStatus.value = 'ready';
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
};

// 开始计时
const startTimer = () => {
  if (!timerInterval) {
    timerInterval = window.setInterval(() => {
      time.value++;
    }, 1000);
  }
};

// 停止计时
const stopTimer = () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
};

// 处理难度变化
const handleDifficultyChange = (newDifficulty: Difficulty) => {
  difficulty.value = newDifficulty;
  initGame();
};

// 处理单元格点击
const handleCellClick = (row: number, col: number) => {
  if (gameStatus.value === 'gameover' || gameStatus.value === 'win') return;

  // 第一次点击开始游戏
  if (gameStatus.value === 'ready') {
    gameStatus.value = 'playing';
    startTimer();
  }

  const cell = board.value[row][col];
  if (cell.revealed || cell.flagged) return;

  // 揭示单元格
  revealCell(row, col);

  // 检查游戏状态
  checkGameStatus();
};

// 处理单元格右键点击
const handleCellRightClick = (row: number, col: number) => {
  if (gameStatus.value === 'gameover' || gameStatus.value === 'win') return;

  const cell = board.value[row][col];
  if (cell.revealed) return;

  // 标记/取消标记地雷
  cell.flagged = !cell.flagged;
  mineCount.value += cell.flagged ? -1 : 1;
};

// 揭示单元格
const revealCell = (row: number, col: number) => {
  const cell = board.value[row][col];
  if (cell.revealed || cell.flagged) return;

  cell.revealed = true;

  // 如果是地雷，游戏结束
  if (cell.isMine) {
    gameStatus.value = 'gameover';
    stopTimer();
    revealAllMines();
    return;
  }

  // 如果周围没有地雷，递归揭示周围的单元格
  if (cell.nearbyMines === 0) {
    const neighbors = getNeighbors(row, col);
    for (const [r, c] of neighbors) {
      revealCell(r, c);
    }
  }
};

// 获取邻居单元格
const getNeighbors = (row: number, col: number) => {
  const neighbors: [number, number][] = [];
  const rows = board.value.length;
  const cols = board.value[0].length;

  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      if (r !== row || c !== col) {
        neighbors.push([r, c]);
      }
    }
  }

  return neighbors;
};

// 揭示所有地雷
const revealAllMines = () => {
  for (const row of board.value) {
    for (const cell of row) {
      if (cell.isMine) {
        cell.revealed = true;
      }
    }
  }
};

// 检查游戏状态
const checkGameStatus = () => {
  let revealedCount = 0;
  let mineCount = 0;

  for (const row of board.value) {
    for (const cell of row) {
      if (cell.isMine) {
        mineCount++;
      } else if (cell.revealed) {
        revealedCount++;
      }
    }
  }

  const totalCells = board.value.length * board.value[0].length;
  if (revealedCount === totalCells - mineCount) {
    gameStatus.value = 'win';
    stopTimer();
  }
};

// 重置游戏
const resetGame = () => {
  initGame();
};

// 监听难度变化
watch(difficulty, () => {
  initGame();
});

// 初始化游戏
onMounted(() => {
  initGame();
});
</script>

<style scoped>
/* 组件特定样式 */
</style>