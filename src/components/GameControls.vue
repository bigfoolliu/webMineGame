<template>
  <div class="game-controls" role="group" aria-label="游戏计数与重开">
    <div class="scoreboard-grid">
      <div class="counter-display score-display">
        <span class="counter-label">本局得分</span>
        <div class="score-counter">
          {{ score.toString().padStart(5, '0') }}
        </div>
        <span class="best-score">最高 {{ bestScore.toString().padStart(5, '0') }}</span>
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
      <span class="reset-icon" aria-hidden="true">{{ getResetButtonEmoji() }}</span>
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

const formatTime = (timeTenths: number): string => {
  const seconds = Math.floor(timeTenths / 10).toString().padStart(3, '0');
  return `${seconds}.${timeTenths % 10}`;
};

defineEmits<{
  'reset': [];
}>();

const getResetButtonEmoji = (): string => {
  switch (props.gameStatus) {
    case 'ready':
      return '🙂';
    case 'playing':
      return '🙂';
    case 'win':
      return '😎';
    case 'gameover':
      return '😵';
    default:
      return '🙂';
  }
};

const getResetButtonTitle = (): string => {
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

<style scoped>
/* 组件特定样式 */
</style>
