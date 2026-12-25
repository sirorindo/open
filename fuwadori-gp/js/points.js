// グランプリの得点（仕様 4.1）
export const POINTS = { 8: [15, 12, 10, 8, 6, 4, 2, 1], 4: [10, 7, 4, 2] };
// results = レースごとの着順（id の並び）。返り値は総合順位
// 同点は「1位の回数」→「最終レースの順位」で決める
export function standings(results, size) {
  const table = POINTS[size]; if (!table) throw Error('人数は 4 か 8');
  const ids = results[0] || [], sum = ids.map(id => {
    const places = results.map(r => { const i = r.indexOf(id); if (i < 0) throw Error('着順に ' + id + ' がいない'); return i + 1; });
    return { id, places, points: places.reduce((a, p) => a + table[p - 1], 0), wins: places.filter(p => p === 1).length, last: places.at(-1) };
  });
  return sum.sort((a, b) => b.points - a.points || b.wins - a.wins || a.last - b.last);
}
