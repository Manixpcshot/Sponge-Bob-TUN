import type { ProgressData } from '../electron/types';

/* ── Achievements ─────────────────────────────────────────── */

export interface AchievementDef {
  id: string;
  icon: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-connect', icon: '🔗' },
  { id: 'jelly-10', icon: '🪼' },
  { id: 'jelly-50', icon: '⭐' },
  { id: 'jelly-200', icon: '🏆' },
  { id: 'speed-50', icon: '⚡' },
  { id: 'speed-100', icon: '🚀' },
  { id: 'ping-master', icon: '🎯' },
  { id: 'explorer', icon: '🧭' },
  { id: 'history-7', icon: '📅' },
  { id: 'diagnostics', icon: '🩺' },
  { id: 'theme-lover', icon: '🎨' },
  { id: 'collector', icon: '📚' },
];

/** Returns the achievement ids earned by the given signal. */
export function achievementForSignal(
  signal:
    | { type: 'connect' }
    | { type: 'jelly'; total: number }
    | { type: 'speed'; mbps: number }
    | { type: 'ping'; under100: number }
    | { type: 'servers'; count: number }
    | { type: 'traffic-days'; days: number }
    | { type: 'diagnostics' }
    | { type: 'themes-tried'; count: number },
): string[] {
  const earned: string[] = [];
  if (signal.type === 'connect') earned.push('first-connect');
  if (signal.type === 'jelly') {
    if (signal.total >= 10) earned.push('jelly-10');
    if (signal.total >= 50) earned.push('jelly-50');
    if (signal.total >= 200) earned.push('jelly-200');
  }
  if (signal.type === 'speed') {
    if (signal.mbps >= 50) earned.push('speed-50');
    if (signal.mbps >= 100) earned.push('speed-100');
  }
  if (signal.type === 'ping' && signal.under100 >= 3) earned.push('ping-master');
  if (signal.type === 'servers' && signal.count >= 10) earned.push('explorer');
  if (signal.type === 'traffic-days' && signal.days >= 7) earned.push('history-7');
  if (signal.type === 'diagnostics') earned.push('diagnostics');
  if (signal.type === 'themes-tried' && signal.count >= 3) earned.push('theme-lover');
  return earned;
}

/* ── Daily missions ───────────────────────────────────────── */

export interface MissionDef {
  id: string;
  icon: string;
}

export const MISSIONS: MissionDef[] = [
  { id: 'connect-today', icon: '🔗' },
  { id: 'ping-servers', icon: '📡' },
  { id: 'catch-5-jelly', icon: '🪼' },
  { id: 'visit-world', icon: '🌍' },
  { id: 'try-theme', icon: '🎨' },
];

export function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Rotating daily mission set — deterministic per date. */
export function missionsForDate(date: string): MissionDef[] {
  const seed = [...date].reduce((a, c) => a + c.charCodeAt(0), 0);
  const picked: MissionDef[] = [];
  for (let i = 0; i < 3; i++) {
    picked.push(MISSIONS[(seed + i * 2) % MISSIONS.length]);
  }
  return picked.filter((m, idx, arr) => arr.findIndex((x) => x.id === m.id) === idx);
}

/** Marks a mission as done (resets the day if needed). Returns updated progress. */
export function completeMission(progress: ProgressData, missionId: string): ProgressData {
  const today = todayString();
  const base: ProgressData =
    progress.missionsDate === today
      ? progress
      : { ...progress, missionsDate: today, missionsDone: [] };
  if (base.missionsDone.includes(missionId)) return base;
  return { ...base, missionsDone: [...base.missionsDone, missionId] };
}

/** Adds newly earned achievements (dedup). Returns updated progress. */
export function defaultProgress(): ProgressData {
  return {
    bestJellyScore: 0,
    totalJellyCatches: 0,
    achievements: [],
    missionsDate: todayString(),
    missionsDone: [],
    trafficHistory: [],
    speedHistory: [],
    lastBackupAt: 0,
  };
}

/** Appends a speed-test result (newest first, capped at 20 entries). */
export function recordSpeedTest(progress: ProgressData, mbps: number, at: number): ProgressData {
  const history = [{ at, mbps }, ...(progress.speedHistory ?? [])].slice(0, 20);
  return { ...progress, speedHistory: history };
}

export function earnAchievements(progress: ProgressData, ids: string[]): ProgressData {
  const fresh = ids.filter((id) => !progress.achievements.includes(id));
  if (fresh.length === 0) return progress;
  return { ...progress, achievements: [...progress.achievements, ...fresh] };
}
