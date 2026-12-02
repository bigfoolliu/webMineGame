<template>
  <main class="game-container" aria-label="扫雷游戏">
    <header class="game-header">
      <p class="game-eyebrow">像素终端 · 经典模式</p>
      <h1>扫雷游戏</h1>
      <button
        class="audio-toggle"
        :class="{ 'is-muted': !soundEnabled }"
        type="button"
        :aria-pressed="soundEnabled"
        :aria-label="soundEnabled ? '关闭背景音和音效' : '开启背景音和音效'"
        :title="soundEnabled ? '声音已开启，首次操作后播放' : '开启背景音和音效'"
        @click="toggleAudio"
      >
        <span aria-hidden="true">{{ soundEnabled ? '♫' : '×' }}</span>
      </button>
    </header>
    <div class="game-toolbar">
      <DifficultySelector
        :difficulty="difficulty"
        @change="handleDifficultyChange"
      />
      <GameControls
        :mineCount="mineCount"
        :timeTenths="elapsedTenths"
        :bestTimeTenths="bestTimeTenths"
        :score="currentScore"
        :bestScore="bestScore"
        :gameStatus="gameStatus"
        @reset="resetGame"
      />
    </div>
    <div class="board-viewport">
      <GameBoard
        :board="board"
        :gameStatus="gameStatus"
        @cell-click="handleCellClick"
        @cell-right-click="handleCellRightClick"
      />
    </div>
    <p class="game-hint">左键翻开 <span>·</span> 右键插旗 <span>·</span> 点击表情重新开始</p>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import GameBoard from './components/GameBoard.vue';
import GameControls from './components/GameControls.vue';
import DifficultySelector from './components/DifficultySelector.vue';
import { generateBoard } from './utils/boardGenerator';
import {
  playExplosionSound,
  playFlagSound,
  playRevealSound,
  playVictorySound,
  setAudioEnabled,
  stopBackgroundMusic
} from './utils/gameAudio';
import type { Cell, Difficulty, GameStatus } from './types';

// 游戏状态
const difficulty = ref<Difficulty>('easy');
const gameStatus = ref<GameStatus>('ready');
const board = ref<Cell[][]>([]);
const mineCount = ref(0);
const elapsedTenths = ref(0);
const currentScore = ref(0);
const soundEnabled = ref(true);
let timerInterval: number | null = null;
let timerStartedAt: number | null = null;

interface ScoreRecord {
  score: number;
  time: number;
  recordedAt: string;
  won: boolean;
}

type ScoreHistory = Record<Difficulty, ScoreRecord[]>;

const SCORE_STORAGE_KEY = 'webMineGame.scoreHistory.v1';

const createEmptyScoreHistory = (): ScoreHistory => ({
  easy: [],
  medium: [],
  hard: []
});

const isScoreRecord = (value: unknown): value is ScoreRecord => {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;
  return Number.isSafeInteger(record.score)
    && typeof record.time === 'number'
    && Number.isFinite(record.time)
    && record.time >= 0
    && typeof record.recordedAt === 'string'
    && typeof record.won === 'boolean';
};

const readScoreHistory = (): ScoreHistory => {
  try {
    const rawHistory = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!rawHistory) return createEmptyScoreHistory();

    const parsed: unknown = JSON.parse(rawHistory);
    if (typeof parsed !== 'object' || parsed === null) return createEmptyScoreHistory();

    const stored = parsed as Record<string, unknown>;
    return {
      easy: Array.isArray(stored.easy) ? stored.easy.filter(isScoreRecord) : [],
      medium: Array.isArray(stored.medium) ? stored.medium.filter(isScoreRecord) : [],
      hard: Array.isArray(stored.hard) ? stored.hard.filter(isScoreRecord) : []
    };
  } catch {
    return createEmptyScoreHistory();
  }
};

const scoreHistory = ref<ScoreHistory>(createEmptyScoreHistory());
const bestScore = computed(() => scoreHistory.value[difficulty.value]
  .reduce((best, record) => Math.max(best, record.score), 0));
const bestTimeTenths = computed(() => scoreHistory.value[difficulty.value]
  .reduce<number | null>((best, record) => {
    if (!record.won) return best;
    const recordTime = Math.round(record.time * 10);
    return best === null ? recordTime : Math.min(best, recordTime);
  }, null));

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
  elapsedTenths.value = 0;
  currentScore.value = 0;
  gameStatus.value = 'ready';
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerStartedAt = null;
};

const updateElapsedTime = () => {
  if (timerStartedAt !== null) {
    elapsedTenths.value = Math.floor((window.performance.now() - timerStartedAt) / 100);
  }
};

// 开始计时
const startTimer = () => {
  if (timerInterval === null) {
    timerStartedAt = window.performance.now() - elapsedTenths.value * 100;
    timerInterval = window.setInterval(updateElapsedTime, 100);
  }
};

// 停止计时
const stopTimer = () => {
  if (timerInterval !== null) {
    updateElapsedTime();
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerStartedAt = null;
};

const activateAudio = () => {
  if (soundEnabled.value) setAudioEnabled(true);
};

const toggleAudio = () => {
  soundEnabled.value = !soundEnabled.value;
  setAudioEnabled(soundEnabled.value);
};

// 将已结束对局的成绩追加到对应难度的本地记录
const saveCompletedScore = (won: boolean) => {
  const config = difficultyConfig[difficulty.value];
  const safeCellCount = config.rows * config.cols - config.mines;
  const elapsedSeconds = elapsedTenths.value / 10;
  const score = won
    ? Math.max(0, safeCellCount * 10 - Math.floor(elapsedSeconds) * 5)
    : 0;
  const record: ScoreRecord = {
    score,
    time: elapsedSeconds,
    recordedAt: new Date().toISOString(),
    won
  };

  currentScore.value = score;
  scoreHistory.value[difficulty.value].unshift(record);

  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(scoreHistory.value));
  } catch {
    // 保留当前会话的成绩；浏览器禁用本地存储时不影响游戏。
  }
};

// 处理难度变化
const handleDifficultyChange = (newDifficulty: Difficulty) => {
  activateAudio();
  difficulty.value = newDifficulty;
  initGame();
};

// 处理单元格点击
const handleCellClick = (row: number, col: number) => {
  if (gameStatus.value === 'gameover' || gameStatus.value === 'win') return;

  const cell = board.value[row][col];
  if (cell.revealed || cell.flagged) return;

  activateAudio();
  if (!cell.isMine) playRevealSound();

  // 第一次点击开始游戏
  if (gameStatus.value === 'ready') {
    gameStatus.value = 'playing';
    startTimer();
  }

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
  activateAudio();
  playFlagSound(cell.flagged);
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
    stopBackgroundMusic();
    playExplosionSound();
    revealAllMines();
    saveCompletedScore(false);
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
    stopBackgroundMusic();
    playVictorySound();
    saveCompletedScore(true);
  }
};

// 重置游戏
const resetGame = () => {
  activateAudio();
  initGame();
};

// 初始化游戏
onMounted(() => {
  scoreHistory.value = readScoreHistory();
  initGame();
});
</script>

<style scoped>
/* 组件特定样式 */
</style>
