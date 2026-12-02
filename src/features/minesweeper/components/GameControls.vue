<template>
  <div class="game-controls" role="group" aria-label="游戏计数与重开">
    <div class="scoreboard-grid">
      <div class="counter-display score-display">
        <span class="counter-label">本局得分</span>
        <div class="score-counter">
          {{ formatScore(score) }}
        </div>
        <span class="best-score">最高 {{ formatScore(bestScore) }}</span>
      </div>
      <div class="counter-display">
        <span class="counter-label">剩余地雷</span>
        <div class="mine-counter" aria-live="polite">
          {{ mineCount.toString().padStart(3, '0') }}
        </div>
      </div>
      <div class="counter-display">
        <span class="counter-label">用时</span>
        <div class="timer">
          {{ formatTime(timeTenths) }}
        </div>
        <span class="best-time">
          最快 {{ bestTimeTenths === null ? '--.-' : formatTime(bestTimeTenths) }}
        </span>
      </div>
    </div>
    <button
      class="reset-button"
      type="button"
      @click="$emit('reset')"
      :title="getResetButtonTitle()"
      :aria-label="getResetButtonTitle()"
    >
      <span class="reset-icon" aria-hidden="true">
        <svg
          class="pixel-face"
          :class="`face-${getResetButtonMood()}`"
          viewBox="0 0 24 24"
          shape-rendering="crispEdges"
        >
          <path class="face-outline" d="M5 1h14v2h3v18h-3v2H5v-2H2V3h3z" />
          <path class="face-fill" d="M6 3h12v2h2v14h-2v2H6v-2H4V5h2z" />
          <template v-if="gameStatus === 'win'">
            <path class="face-feature" d="M5 8h6v4H5zM13 8h6v4h-6zM11 9h2v2h-2zM7 15h2v2h6v-2h2v3H7z" />
          </template>
          <template v-else-if="gameStatus === 'gameover'">
            <path class="face-feature" d="M6 8h2v2h2v2H8v-2H6zM14 10h2V8h2v2h-2v2h-2zM7 17v-2h2v-1h6v1h2v2h-2v-1H9v1z" />
          </template>
          <template v-else>
            <path class="face-feature" d="M7 8h2v3H7zM15 8h2v3h-2zM7 15h2v2h6v-2h2v3H7z" />
          </template>
        </svg>
      </span>
      <span class="reset-label">重新开始</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';
import type { GameStatus } from '../types';

const props = defineProps<{
  mineCount: number;
  timeTenths: number;
  bestTimeTenths: number | null;
  score: number;
  bestScore: number;
  gameStatus: GameStatus;
}>();

// 计时单位为 0.1 秒，固定宽度显示便于对齐。
const formatTime = (timeTenths: number): string => {
  const seconds = Math.floor(timeTenths / 10).toString().padStart(3, '0');
  return `${seconds}.${timeTenths % 10}`;
};

const formatScore = (score: number): string => {
  // 补足整数位，并省略无意义的小数零。
  const [whole, fraction] = score.toFixed(1).split('.');
  return `${whole.padStart(5, '0')}${fraction === '0' ? '' : `.${fraction}`}`;
};

defineEmits<{
  'reset': [];
}>();

// 表情随对局状态变化，给重开按钮提供即时反馈。
const getResetButtonMood = (): 'ready' | 'win' | 'gameover' => {
  switch (props.gameStatus) {
    case 'ready':
    case 'playing':
      return 'ready';
    case 'win':
      return 'win';
    case 'gameover':
      return 'gameover';
    default:
      return 'ready';
  }
};

const getResetButtonTitle = (): string => {
  // 按当前状态提供按钮的无障碍名称和提示文案。
  switch (props.gameStatus) {
    case 'ready':
      return '开始游戏';
    case 'playing':
      return '重置游戏';
    case 'win':
      return '恭喜获胜！点击重新开始';
    case 'gameover':
      return '游戏结束！点击重新开始';
    default:
      return '重置游戏';
  }
};
</script>
