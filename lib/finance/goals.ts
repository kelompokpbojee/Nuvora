import { jakartaToday } from "./dates";

export interface GoalLike {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  createdAt: string;
}

export interface ContributionLike {
  amount: number;
  kind: "tracked" | "verified_transfer";
}

export interface GoalProgress {
  saved: number;
  verified: number;
  trackedOnly: number;
  remaining: number;
  percent: number | null;
  daysLeft: number | null;
  requiredPerDay: number | null;
  onTrack: boolean | null;
  completed: boolean;
}

const DAY = 86_400_000;

/** Progress is derived from contributions; tracked entries are never shown as verified. */
export function computeGoalProgress(
  goal: GoalLike,
  contributions: ContributionLike[],
  todayYMD = jakartaToday(),
): GoalProgress {
  const saved = contributions.reduce((sum, c) => sum + c.amount, 0);
  const verified = contributions
    .filter((c) => c.kind === "verified_transfer")
    .reduce((sum, c) => sum + c.amount, 0);
  const remaining = Math.max(0, goal.targetAmount - saved);
  const percent = goal.targetAmount > 0
    ? Math.round((saved / goal.targetAmount) * 1000) / 10
    : null;

  const start = goal.createdAt.slice(0, 10);
  if (!goal.targetDate) {
    return {
      saved, verified, trackedOnly: saved - verified, remaining, percent,
      daysLeft: null, requiredPerDay: null, onTrack: null,
      completed: saved >= goal.targetAmount,
    };
  }

  const today = Date.parse(`${todayYMD}T12:00:00+07:00`);
  const target = Date.parse(`${goal.targetDate}T12:00:00+07:00`);
  const startMs = Date.parse(`${start}T12:00:00+07:00`);
  const daysLeft = Math.max(0, Math.ceil((target - today) / DAY));
  const totalDays = Math.max(1, Math.ceil((target - startMs) / DAY));
  const elapsed = Math.min(totalDays, Math.max(0, Math.ceil((today - startMs) / DAY)));
  const expected = Math.round((goal.targetAmount * elapsed) / totalDays);
  const requiredPerDay = daysLeft > 0 ? Math.ceil(remaining / daysLeft) : remaining;

  return {
    saved,
    verified,
    trackedOnly: saved - verified,
    remaining,
    percent,
    daysLeft,
    requiredPerDay,
    onTrack: saved >= expected,
    completed: saved >= goal.targetAmount,
  };
}
