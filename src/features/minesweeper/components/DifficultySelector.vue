<template>
  <div class="difficulty-selector">
    <button
      v-for="level in difficultyLevels"
      :key="level.value"
      type="button"
      :class="{ active: difficulty === level.value }"
      :aria-pressed="difficulty === level.value"
      @click="$emit('change', level.value)"
    >
      {{ level.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';
import type { Difficulty } from '../types';

defineProps<{
  difficulty: Difficulty;
}>();

defineEmits<{
  'change': [difficulty: Difficulty];
}>();

// 按钮值使用领域类型，展示标签只负责界面文案。
const difficultyLevels = [
  { value: 'easy' as Difficulty, label: '初级' },
  { value: 'medium' as Difficulty, label: '中级' },
  { value: 'hard' as Difficulty, label: '高级' }
];
</script>

