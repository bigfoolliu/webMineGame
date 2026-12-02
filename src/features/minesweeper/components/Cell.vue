<template>
  <div class="cell-container">
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
// 仅提供单元格布局容器，具体格子由棋盘组件负责渲染。
</script>

<style scoped>
.cell-container {
  display: contents;
}
</style>
