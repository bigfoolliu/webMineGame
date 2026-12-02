// 鱼群只保存动画参数；外观和运动由全局样式中的鱼类规则决定。
export const oceanFish = [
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
