// 五子棋规则：纯逻辑，不碰界面和网络，方便测试。
// 棋子：1 = 老曹，2 = 小吴；格子下标 i = y * N + x
(function (root) {
  const N = 15;

  function newState(prev) {
    return {
      board: new Array(N * N).fill(0),
      moves: [],            // 落子顺序（格子下标）
      first: prev ? prev.nextFirst : 1,
      winner: 0,            // 0 未结束，1/2 胜方，3 平局
      winLine: null,
      score: prev ? { ...prev.score } : { 1: 0, 2: 0 },
      round: prev ? prev.round + 1 : 1,
      nextFirst: prev ? prev.nextFirst : 1,
    };
  }

  function turnOf(s) {
    const other = s.first === 1 ? 2 : 1;
    return s.moves.length % 2 === 0 ? s.first : other;
  }

  function findLine(board, i, p) {
    const x = i % N, y = (i / N) | 0;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const line = [i];
      for (const sgn of [1, -1]) {
        let cx = x + dx * sgn, cy = y + dy * sgn;
        while (cx >= 0 && cy >= 0 && cx < N && cy < N && board[cy * N + cx] === p) {
          line.push(cy * N + cx);
          cx += dx * sgn; cy += dy * sgn;
        }
      }
      if (line.length >= 5) return line;
    }
    return null;
  }

  // 落子；合法返回 true 并更新状态
  function play(s, i) {
    if (s.winner || i < 0 || i >= N * N || s.board[i]) return false;
    const p = turnOf(s);
    s.board[i] = p;
    s.moves.push(i);
    const line = findLine(s.board, i, p);
    if (line) {
      s.winner = p; s.winLine = line; s.score[p]++;
      s.nextFirst = p === 1 ? 2 : 1;        // 输的人下一局先手
    } else if (s.moves.length === N * N) {
      s.winner = 3; s.nextFirst = s.first === 1 ? 2 : 1;
    }
    return true;
  }

  // 悔棋：撤回到轮到 who 下为止（至少撤 1 步）
  function undoFor(s, who) {
    if (s.winner || !s.moves.length) return false;
    let n = turnOf(s) === who ? 2 : 1;
    n = Math.min(n, s.moves.length);
    for (let k = 0; k < n; k++) s.board[s.moves.pop()] = 0;
    return true;
  }

  // 两份状态选进度更新的那份（重连时用）
  function newer(a, b) {
    if (!a) return b; if (!b) return a;
    if (a.round !== b.round) return a.round > b.round ? a : b;
    return a.moves.length >= b.moves.length ? a : b;
  }

  function valid(s) {
    return s && Array.isArray(s.board) && s.board.length === N * N && Array.isArray(s.moves)
      && s.score && typeof s.round === 'number';
  }

  const api = { N, newState, turnOf, play, undoFor, newer, valid, findLine };
  if (typeof module !== 'undefined') module.exports = api; else root.Gomoku = api;
})(this);
