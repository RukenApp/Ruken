type Group = { stars: number; tellAFriend: boolean | null; fromPlaytest: boolean; _count: number };

export function reviewScore(groups: Group[]) {
  let count = 0,
    sum = 0,
    answered = 0,
    yes = 0;
  const bars = Array.from({ length: 5 }, (_, i) => ({ stars: 5 - i, count: 0, percent: 0 }));
  for (const { stars, tellAFriend, _count } of groups) {
    count += _count;
    sum += stars * _count;
    bars[5 - stars]!.count += _count;
    if (tellAFriend !== null) answered += _count;
    if (tellAFriend) yes += _count;
  }
  for (const bar of bars) bar.percent = count ? Math.round((100 * bar.count) / count) : 0;
  return {
    count,
    bars,
    mean: count >= 3 ? Math.round((10 * sum) / count) / 10 : null,
    tellAFriend: count >= 3 && answered ? Math.round((100 * yes) / answered) : null,
    playtestOnly: count > 0 && groups.every(group => group.fromPlaytest),
  };
}
