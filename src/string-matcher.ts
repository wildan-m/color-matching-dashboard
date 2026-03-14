export function levenshteinDistance(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;

  if (la === 0) return lb;
  if (lb === 0) return la;

  const matrix: number[][] = [];

  for (let i = 0; i <= la; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= lb; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[la][lb];
}

export function fuzzyScore(query: string, target: string): number {
  const q = query.toLowerCase();
  const t = target.toLowerCase();

  if (t === q) return 1;
  if (t.includes(q)) return 0.9;

  const distance = levenshteinDistance(q, t);
  const maxLen = Math.max(q.length, t.length);

  if (maxLen === 0) return 1;
  return Math.max(0, 1 - distance / maxLen);
}

export function tokenizedMatch(query: string, target: string): number {
  const queryTokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const targetTokens = target.toLowerCase().split(/\s+/).filter(Boolean);

  if (queryTokens.length === 0) return 0;

  let totalScore = 0;

  for (const qt of queryTokens) {
    let bestTokenScore = 0;
    for (const tt of targetTokens) {
      const score = fuzzyScore(qt, tt);
      bestTokenScore = Math.max(bestTokenScore, score);
    }
    totalScore += bestTokenScore;
  }

  return totalScore / queryTokens.length;
}

export function searchAndRank<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
  threshold: number = 0.3
): { item: T; score: number; distance: number }[] {
  return items
    .map((item) => {
      const text = getText(item);
      const direct = fuzzyScore(query, text);
      const tokenized = tokenizedMatch(query, text);
      const score = Math.max(direct, tokenized);
      const distance = levenshteinDistance(
        query.toLowerCase(),
        text.toLowerCase()
      );
      return { item, score, distance };
    })
    .filter((r) => r.score >= threshold)
    .sort((a, b) => b.score - a.score || a.distance - b.distance);
}
