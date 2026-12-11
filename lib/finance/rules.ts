/**
 * Deterministic, explainable categorization rules (MVP rules engine).
 * Rules are ordered by priority (lower first), then by pattern length so the
 * most specific rule wins. Every suggestion carries the rule that produced it.
 */

export type MatchType = "contains" | "exact" | "prefix";

export interface CategoryRuleInput {
  id: string;
  name: string;
  pattern: string;
  matchType: MatchType;
  categoryId: string;
  priority: number;
  isActive: boolean;
}

export interface CategorySuggestion {
  categoryId: string;
  ruleId: string;
  ruleName: string;
  reason: string;
}

const normalize = (s: string) => s.trim().toLowerCase();

export function matchesRule(rule: CategoryRuleInput, description: string): boolean {
  if (!rule.isActive) return false;
  const pattern = normalize(rule.pattern);
  const text = normalize(description);
  if (!pattern || !text) return false;
  switch (rule.matchType) {
    case "exact":
      return text === pattern;
    case "prefix":
      return text.startsWith(pattern);
    case "contains":
      return text.includes(pattern);
    default:
      return false;
  }
}

export function suggestCategory(
  rules: CategoryRuleInput[],
  description: string,
): CategorySuggestion | null {
  const sorted = [...rules].sort(
    (a, b) => a.priority - b.priority || b.pattern.length - a.pattern.length,
  );
  const rule = sorted.find((r) => matchesRule(r, description));
  if (!rule) return null;
  return {
    categoryId: rule.categoryId,
    ruleId: rule.id,
    ruleName: rule.name,
    reason: `Aturan "${rule.name}" cocok dengan deskripsi (${rule.matchType}: "${rule.pattern}")`,
  };
}

export interface DuplicateCheck {
  id: string;
  description: string;
  amount: number;
  occurredAt: string;
}

/** Deteksi pola pengeluaran berulang: deskripsi & nominal sama dalam 90 hari. */
export function detectRecurringPattern(
  transactions: DuplicateCheck[],
  candidate: DuplicateCheck,
  windowDays = 90,
): { count: number; averageGapDays: number | null } {
  const t = Date.parse(candidate.occurredAt);
  const matches = transactions
    .filter(
      (tx) =>
        tx.id !== candidate.id &&
        tx.amount === candidate.amount &&
        normalize(tx.description) === normalize(candidate.description) &&
        Math.abs(Date.parse(tx.occurredAt) - t) <= windowDays * 86_400_000,
    )
    .map((tx) => Date.parse(tx.occurredAt))
    .sort((a, b) => a - b);

  if (matches.length < 2) return { count: matches.length, averageGapDays: null };
  const gaps: number[] = [];
  for (let i = 1; i < matches.length; i++) {
    gaps.push((matches[i] - matches[i - 1]) / 86_400_000);
  }
  return {
    count: matches.length,
    averageGapDays: Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length),
  };
}

export interface UnusualResult {
  isUnusual: boolean;
  baseline: number;
  ratio: number | null;
  reason: string;
}

/** Pengeluaran tidak biasa: > 2x rata-rata transaksi sejenis (deterministik). */
export function detectUnusual(
  transactions: Array<{ amount: number; categoryId: string | null }>,
  candidate: { amount: number; categoryId: string | null },
): UnusualResult {
  const peers = transactions.filter(
    (tx) => tx.categoryId === candidate.categoryId && tx.amount > 0,
  );
  if (peers.length < 3) {
    return {
      isUnusual: false,
      baseline: 0,
      ratio: null,
      reason: "Data pembanding kurang dari 3 transaksi; belum dapat disimpulkan.",
    };
  }
  const baseline = Math.round(peers.reduce((s, tx) => s + tx.amount, 0) / peers.length);
  const ratio = baseline > 0 ? Math.round((candidate.amount / baseline) * 100) / 100 : null;
  return {
    isUnusual: ratio !== null && ratio > 2,
    baseline,
    ratio,
    reason:
      ratio !== null && ratio > 2
        ? `Nominal ${ratio}x rata-rata kategori ini (${baseline}).`
        : `Nominal ${ratio ?? 0}x rata-rata kategori ini (${baseline}).`,
  };
}
