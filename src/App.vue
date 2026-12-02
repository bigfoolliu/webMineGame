<template>
  <main class="game-container" aria-label="扫雷游戏">
    <header class="game-header">
      <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      <div class="brand-copy">
        <p class="game-eyebrow">PIXEL ARCADE <span>//</span> MISSION 01</p>
        <h1>扫雷游戏<span class="title-cursor">_</span></h1>
        <p class="game-subtitle">扫描未知区域 · 标记隐藏地雷</p>
      </div>
      <button
        class="audio-toggle"
        :class="{ 'is-muted': !soundEnabled }"
        type="button"
        :aria-pressed="soundEnabled"
        :aria-label="soundEnabled ? '关闭背景音和音效' : '开启背景音和音效'"
        :title="soundEnabled ? '声音已开启，首次操作后播放' : '开启背景音和音效'"
        @click="toggleAudio"
      >
        <svg
          class="audio-icon"
          :class="{ 'is-muted': !soundEnabled }"
          viewBox="0 0 24 24"
          aria-hidden="true"
          shape-rendering="crispEdges"
        >
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          <path v-if="soundEnabled" d="M15 8v2h2v4h-2v2h-2v-2h2v-4h-2V8zm4-3h2v2h-2v2h2v6h-2v2h-2v-2h2V9h-2V7h2z" fill="currentColor" />
          <path v-else d="m16 9 2 2 2-2 1 1-2 2 2 2-1 1-2-2-2 2-1-1 2-2-2-2z" fill="currentColor" />
        </svg>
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
    <section class="board-section" aria-label="雷区">
      <div class="board-section-heading"><span>FIELD / 3D VIEW</span><span class="board-live">● LIVE SIGNAL</span></div>
      <div class="board-viewport">
        <div class="ocean-fish-layer" :class="{ 'is-cheering': gameStatus === 'win' }" aria-hidden="true">
          <span
            v-for="fish in oceanFish"
            :key="fish.id"
            class="ocean-fish"
            :class="[`fish-${fish.species}`, fish.direction === 'left' ? 'swim-left' : 'swim-right']"
            :style="{
              '--fish-width': `${fish.width}px`,
              '--fish-top': `${fish.top}%`,
              '--fish-duration': `${fish.duration}s`,
              '--fish-delay': `${fish.delay}s`,
              '--fish-opacity': fish.opacity,
              '--fish-still-left': `${fish.stillLeft}%`,
              '--fish-cheer-delay': `${(fish.id % 5) * -0.12}s`,
              '--fish-flip': fish.direction === 'left' ? -1 : 1
            }"
          ></span>
        </div>
        <ThreeGameBoard
          :board="board"
          :gameStatus="gameStatus"
          :triggeredMine="triggeredMine"
          @cell-click="handleCellClick"
          @cell-right-click="handleCellRightClick"
        />
      </div>
      <div class="board-section-footer"><span>◢ 01</span><span>MINESWEEPER SYSTEM</span><span>02 ◣</span></div>
    </section>
    <p class="game-hint"><span>操作指南</span> 左键翻开 <b>+</b> 右键插旗 <b>+</b> 点击表情重新开始</p>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import ThreeGameBoard from './components/ThreeGameBoard.vue';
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

const oceanFish = [
  { id: 1, species: 'reef', direction: 'right', width: 46, top: 10, duration: 26, delay: -5, opacity: 0.52, stillLeft: 14 },
  { id: 2, species: 'gold', direction: 'left', width: 30, top: 19, duration: 31, delay: -21, opacity: 0.55, stillLeft: 72 },
  { id: 3, species: 'striped', direction: 'right', width: 52, top: 28, duration: 27, delay: -12, opacity: 0.44, stillLeft: 34 },
  { id: 4, species: 'puffer', direction: 'left', width: 36, top: 39, duration: 39, delay: -18, opacity: 0.48, stillLeft: 79 },
  { id: 5, species: 'reef', direction: 'left', width: 25, top: 48, duration: 35, delay: -29, opacity: 0.36, stillLeft: 23 },
  { id: 6, species: 'gold', direction: 'right', width: 43, top: 57, duration: 24, delay: -16, opacity: 0.55, stillLeft: 56 },
  { id: 7, species: 'striped', direction: 'left', width: 33, top: 65, duration: 34, delay: -7, opacity: 0.42, stillLeft: 86 },
  { id: 8, species: 'puffer', direction: 'right', width: 48, top: 73, duration: 42, delay: -31, opacity: 0.45, stillLeft: 42 },
  { id: 9, species: 'reef', direction: 'right', width: 38, top: 81, duration: 29, delay: -11, opacity: 0.38, stillLeft: 65 },
  { id: 10, species: 'gold', direction: 'left', width: 28, top: 88, duration: 36, delay: -24, opacity: 0.48, stillLeft: 12 }
] as const;

// 游戏状态
const difficulty = ref<Difficulty>('easy');
const gameStatus = ref<GameStatus>('ready');
const board = ref<Cell[][]>([]);
const mineCount = ref(0);
const elapsedTenths = ref(0);
const currentScore = ref(0);
const soundEnabled = ref(true);
const triggeredMine = ref<{ row: number; col: number } | null>(null);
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
  return typeof record.score === 'number'
    && Number.isFinite(record.score)
    && record.score >= 0
    && Number.isSafeInteger(record.score * 2)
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
  triggeredMine.value = null;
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
  const timePenalty = elapsedTenths.value / 2;
  const score = won
    ? Math.max(0, safeCellCount * 10 - timePenalty)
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

const isGameFinished = () => gameStatus.value === 'gameover' || gameStatus.value === 'win';

// 处理单元格点击
const handleCellClick = (row: number, col: number) => {
  if (isGameFinished()) return;

  const cell = board.value[row][col];

  // 数字格周围旗子数量匹配时，翻开其余未揭示的邻格。
  if (cell.revealed) {
    if (cell.nearbyMines === 0) return;

    const neighbors = getNeighbors(row, col);
    const flaggedCount = neighbors.reduce(
      (count, [neighborRow, neighborCol]) =>
        count + Number(board.value[neighborRow][neighborCol].flagged),
      0
    );
    if (flaggedCount !== cell.nearbyMines) return;

    const hiddenNeighbors = neighbors.filter(([neighborRow, neighborCol]) => {
      const neighbor = board.value[neighborRow][neighborCol];
      return !neighbor.revealed && !neighbor.flagged;
    });
    if (hiddenNeighbors.length === 0) return;

    activateAudio();
    playRevealSound();

    for (const [neighborRow, neighborCol] of hiddenNeighbors) {
      if (isGameFinished()) break;
      revealCell(neighborRow, neighborCol);
    }

    if (!isGameFinished()) checkGameStatus();
    return;
  }

  if (cell.flagged) return;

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
    triggeredMine.value = { row, col };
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
      if (cell.isMine && !cell.flagged) {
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
