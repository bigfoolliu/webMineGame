<template>
  <div class="game-controls">
    <div class="mine-counter">
      {{ mineCount.toString().padStart(3, '0') }}
    </div>
    <button
      class="reset-button"
      @click="$emit('reset')"
      :title="getResetButtonTitle()"
    >
      {{ getResetButtonEmoji() }}
    </button>
    <div class="timer">
      {{ time.toString().padStart(3, '0') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';
import type { GameStatus } from '../types';

const props = defineProps<{
  mineCount: number;
  time: number;
  gameStatus: GameStatus;
}>();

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