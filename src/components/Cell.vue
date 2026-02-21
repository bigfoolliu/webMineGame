<template>
  <div class="cell-container">
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
// Cell 组件作为容器，主要内容在父组件中渲染
</script>

<style scoped>
.cell-container {
  display: contents;
}
</style>