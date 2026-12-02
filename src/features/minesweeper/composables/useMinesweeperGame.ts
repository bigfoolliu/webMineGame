import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { DIFFICULTY_CONFIG } from '../config/difficulty';
import { generateBoard } from '../utils/boardGenerator';
import {
  playExplosionSound,
  playFlagSound,
  playRevealSound,
  playVictorySound,
  setAudioEnabled,
  stopBackgroundMusic
} from '../services/gameAudio';
import { addScoreRecord, createEmptyScoreHistory, readScoreHistory } from '../services/scoreStorage';
import type { Cell, Difficulty, GameStatus, ScoreHistory, ScoreRecord } from '../types';

// 汇总对局状态和规则，供页面组件读取状态并调用操作方法。
export const useMinesweeperGame = () => {
  const difficulty = ref<Difficulty>('easy');
  const gameStatus = ref<GameStatus>('ready');
  const board = ref<Cell[][]>([]);
  const mineCount = ref(0);
  const elapsedTenths = ref(0);
  const currentScore = ref(0);
  const soundEnabled = ref(true);
  const triggeredMine = ref<{ row: number; col: number } | null>(null);
  const scoreHistory = ref<ScoreHistory>(createEmptyScoreHistory());
  let timerInterval: number | null = null;
  let timerStartedAt: number | null = null;

  // 最佳记录只从当前难度的历史成绩中计算。
  const bestScore = computed(() => scoreHistory.value[difficulty.value]
    .reduce((best, record) => Math.max(best, record.score), 0));
  const bestTimeTenths = computed(() => scoreHistory.value[difficulty.value]
    .reduce<number | null>((best, record) => {
      if (!record.won) return best;
      const recordTime = Math.round(record.time * 10);
      return best === null ? recordTime : Math.min(best, recordTime);
    }, null));

  // 重建棋盘并清空本局计时、得分和结束状态。
  const initGame = () => {
    const config = DIFFICULTY_CONFIG[difficulty.value];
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

  // 使用单调时钟计算经过时间，避免定时器延迟累积误差。
  const updateElapsedTime = () => {
    if (timerStartedAt !== null) {
      elapsedTenths.value = Math.floor((window.performance.now() - timerStartedAt) / 100);
    }
  };

  // 首次翻格后启动计时，保留已有的十分之一秒进度。
  const startTimer = () => {
    if (timerInterval === null) {
      timerStartedAt = window.performance.now() - elapsedTenths.value * 100;
      timerInterval = window.setInterval(updateElapsedTime, 100);
    }
  };

  // 结束计时时先刷新一次，避免丢失最后一个计时片段。
  const stopTimer = () => {
    if (timerInterval !== null) {
      updateElapsedTime();
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerStartedAt = null;
  };

  // 用户手势中解锁浏览器音频上下文。
  const activateAudio = () => {
    if (soundEnabled.value) setAudioEnabled(true);
  };

  // 同步界面开关与音频服务状态。
  const toggleAudio = () => {
    soundEnabled.value = !soundEnabled.value;
    setAudioEnabled(soundEnabled.value);
  };

  // 胜局按安全格得分并扣除时间惩罚，失败局记零分。
  const saveCompletedScore = (won: boolean) => {
    const config = DIFFICULTY_CONFIG[difficulty.value];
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
    scoreHistory.value = addScoreRecord(scoreHistory.value, difficulty.value, record);
  };

  // 切换难度后按新配置开始一局。
  const handleDifficultyChange = (newDifficulty: Difficulty) => {
    activateAudio();
    difficulty.value = newDifficulty;
    initGame();
  };

  // 终局状态不再接受棋盘操作。
  const isGameFinished = () => gameStatus.value === 'gameover' || gameStatus.value === 'win';

  // 重复点击数字格时，按邻格旗数执行经典的快速翻格操作。
  const handleCellClick = (row: number, col: number) => {
    if (isGameFinished()) return;

    const cell = board.value[row][col];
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
    if (gameStatus.value === 'ready') {
      gameStatus.value = 'playing';
      startTimer();
    }
    revealCell(row, col);
    checkGameStatus();
  };

  // 切换旗标并同步剩余雷数与音效反馈。
  const handleCellRightClick = (row: number, col: number) => {
    if (isGameFinished()) return;
    const cell = board.value[row][col];
    if (cell.revealed) return;

    cell.flagged = !cell.flagged;
    mineCount.value += cell.flagged ? -1 : 1;
    activateAudio();
    playFlagSound(cell.flagged);
  };

  // 翻开空白格时递归扩展区域；踩雷则进入失败结算。
  const revealCell = (row: number, col: number) => {
    const cell = board.value[row][col];
    if (cell.revealed || cell.flagged) return;

    cell.revealed = true;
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

    if (cell.nearbyMines === 0) {
      for (const [neighborRow, neighborCol] of getNeighbors(row, col)) {
        revealCell(neighborRow, neighborCol);
      }
    }
  };

  // 返回棋盘范围内、不包含自身的八邻格坐标。
  const getNeighbors = (row: number, col: number): [number, number][] => {
    const neighbors: [number, number][] = [];
    const rows = board.value.length;
    const cols = board.value[0].length;
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
      for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
        if (r !== row || c !== col) neighbors.push([r, c]);
      }
    }
    return neighbors;
  };

  // 失败时揭示未插旗的雷，保留玩家已放置的旗子。
  const revealAllMines = () => {
    for (const row of board.value) {
      for (const cell of row) {
        if (cell.isMine && !cell.flagged) cell.revealed = true;
      }
    }
  };

  // 所有安全格翻开后结束计时、播放胜利音效并保存成绩。
  const checkGameStatus = () => {
    let revealedCount = 0;
    let totalMines = 0;
    for (const row of board.value) {
      for (const cell of row) {
        if (cell.isMine) totalMines++;
        else if (cell.revealed) revealedCount++;
      }
    }

    const totalCells = board.value.length * board.value[0].length;
    if (revealedCount === totalCells - totalMines) {
      gameStatus.value = 'win';
      stopTimer();
      stopBackgroundMusic();
      playVictorySound();
      saveCompletedScore(true);
    }
  };

  // 重开时先激活音频，再重置当前难度的棋盘。
  const resetGame = () => {
    activateAudio();
    initGame();
  };

  onMounted(() => {
    scoreHistory.value = readScoreHistory();
    initGame();
  });

  onBeforeUnmount(() => {
    // 组件离开页面时清除计时器和背景音乐。
    if (timerInterval !== null) clearInterval(timerInterval);
    timerInterval = null;
    timerStartedAt = null;
    stopBackgroundMusic();
  });

  return {
    difficulty,
    gameStatus,
    board,
    mineCount,
    elapsedTenths,
    currentScore,
    bestScore,
    bestTimeTenths,
    soundEnabled,
    triggeredMine,
    handleDifficultyChange,
    handleCellClick,
    handleCellRightClick,
    resetGame,
    toggleAudio
  };
};
