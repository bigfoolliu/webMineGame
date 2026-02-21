import type { Cell } from '../types';

/**
 * 生成游戏棋盘
 * @param rows 行数
 * @param cols 列数
 * @param mineCount 地雷数量
 * @returns 生成的棋盘
 */
export const generateBoard = (rows: number, cols: number, mineCount: number): Cell[][] => {
  // 初始化棋盘
  const board: Cell[][] = Array(rows).fill(null).map(() => 
    Array(cols).fill(null).map(() => ({
      isMine: false,
      nearbyMines: 0,
      revealed: false,
      flagged: false
    }))
  );

  // 随机放置地雷
  placeMines(board, mineCount);

  // 计算每个单元格周围的地雷数量
  calculateNearbyMines(board);

  return board;
};

/**
 * 随机放置地雷
 * @param board 棋盘
 * @param mineCount 地雷数量
 */
const placeMines = (board: Cell[][], mineCount: number): void => {
  const rows = board.length;
  const cols = board[0].length;
  let placedMines = 0;

  while (placedMines < mineCount) {
    const row = Math.floor(Math.random() * rows);
    const col = Math.floor(Math.random() * cols);

    if (!board[row][col].isMine) {
      board[row][col].isMine = true;
      placedMines++;
    }
  }
};

/**
 * 计算每个单元格周围的地雷数量
 * @param board 棋盘
 */
const calculateNearbyMines = (board: Cell[][]): void => {
  const rows = board.length;
  const cols = board[0].length;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!board[row][col].isMine) {
        board[row][col].nearbyMines = countNearbyMines(board, row, col);
      }
    }
  }
};

/**
 * 计算指定单元格周围的地雷数量
 * @param board 棋盘
 * @param row 行索引
 * @param col 列索引
 * @returns 周围的地雷数量
 */
const countNearbyMines = (board: Cell[][], row: number, col: number): number => {
  const rows = board.length;
  const cols = board[0].length;
  let count = 0;

  // 检查周围的8个单元格
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      if (r !== row || c !== col) {
        if (board[r][c].isMine) {
          count++;
        }
      }
    }
  }

  return count;
};
