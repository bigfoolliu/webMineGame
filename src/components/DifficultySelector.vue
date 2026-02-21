<template>
  <div class="difficulty-selector">
    <button
      v-for="level in difficultyLevels"
      :key="level.value"
      :class="{ active: difficulty === level.value }"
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

const difficultyLevels = [
  { value: 'easy' as Difficulty, label: '初级' },
  { value: 'medium' as Difficulty, label: '中级' },
  { value: 'hard' as Difficulty, label: '高级' }
];
</script>

<style scoped>
.difficulty-selector button {
  padding: 8px 16px;
  border-radius: 4px;
  border: 1px solid #ccc;
  background-color: #f0f0f0;
  cursor: pointer;
  transition: all 0.2s ease;
}

.difficulty-selector button:hover {
  background-color: #e0e0e0;
}

.difficulty-selector button.active {
  background-color: #646cff;
  color: white;
  border-color: #646cff;
}
</style>