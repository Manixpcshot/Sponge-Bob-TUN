import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  MISSIONS,
  achievementForSignal,
  completeMission,
  defaultProgress,
  earnAchievements,
  missionsForDate,
  recordSpeedTest,
} from '../src/progress';

describe('progress: achievements and daily missions', () => {
  it('exposes 12 achievements and 5 daily missions', () => {
    expect(ACHIEVEMENTS).toHaveLength(12);
    expect(MISSIONS).toHaveLength(5);
  });

  it('maps signals to medal ids with thresholds', () => {
    expect(achievementForSignal({ type: 'connect' })).toEqual(['first-connect']);
    expect(achievementForSignal({ type: 'jelly', total: 12 })).toEqual(['jelly-10']);
    expect(achievementForSignal({ type: 'jelly', total: 250 })).toContain('jelly-200');
    expect(achievementForSignal({ type: 'speed', mbps: 120 })).toEqual(['speed-50', 'speed-100']);
    expect(achievementForSignal({ type: 'ping', under100: 2 })).toEqual([]);
    expect(achievementForSignal({ type: 'ping', under100: 3 })).toEqual(['ping-master']);
    expect(achievementForSignal({ type: 'servers', count: 10 })).toEqual(['explorer']);
    expect(achievementForSignal({ type: 'traffic-days', days: 7 })).toEqual(['history-7']);
    expect(achievementForSignal({ type: 'diagnostics' })).toEqual(['diagnostics']);
    expect(achievementForSignal({ type: 'themes-tried', count: 3 })).toEqual(['theme-lover']);
  });

  it('completes missions once and resets them on a new date', () => {
    let p = defaultProgress();
    expect(p.missionsDone).toEqual([]);
    p = completeMission(p, 'connect-today');
    p = completeMission(p, 'connect-today');
    expect(p.missionsDone).toEqual(['connect-today']);
    // simulate yesterday's progress arriving today
    const yesterday = { ...p, missionsDate: '2000-01-01' };
    const fresh = completeMission(yesterday, 'visit-world');
    expect(fresh.missionsDone).toEqual(['visit-world']);
  });

  it('keeps the mission list deterministic per date', () => {
    const a = missionsForDate('2026-11-10').map((m) => m.id);
    const b = missionsForDate('2026-11-10').map((m) => m.id);
    const c = missionsForDate('2026-11-11').map((m) => m.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    // different day rotates the set
    expect(a).not.toEqual(c);
  });

  it('awards each medal only once', () => {
    let p = defaultProgress();
    p = earnAchievements(p, ['first-connect', 'diagnostics']);
    p = earnAchievements(p, ['first-connect']);
    expect(p.achievements).toEqual(['first-connect', 'diagnostics']);
  });

  it('records speed history newest first with a cap of 20', () => {
    let p = defaultProgress();
    expect(p.speedHistory).toEqual([]);
    for (let i = 1; i <= 25; i++) {
      p = recordSpeedTest(p, i * 10, 1000 + i);
    }
    expect(p.speedHistory).toHaveLength(20);
    expect(p.speedHistory[0].mbps).toBe(250); // newest first
    expect(p.speedHistory[19].mbps).toBe(60);
  });
});
