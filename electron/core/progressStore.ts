import fs from 'node:fs';
import path from 'node:path';
import type { ProgressData, SpeedTestRecord, TrafficDayPoint } from '../types';

function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Simple JSON-backed progress store (achievements, missions, jellyfish records,
 * daily traffic history). Mirrors `src-tauri/src/progress.rs`.
 */
export class ProgressStore {
  private readonly filePath: string;
  private data: ProgressData;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'progress.json');
    this.data = {
      bestJellyScore: 0,
      totalJellyCatches: 0,
      achievements: [],
      missionsDate: '',
      missionsDone: [],
      trafficHistory: [],
      speedHistory: [],
      lastBackupAt: 0,
    };
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<ProgressData>;
        this.data = {
          bestJellyScore: typeof parsed.bestJellyScore === 'number' ? parsed.bestJellyScore : 0,
          totalJellyCatches:
            typeof parsed.totalJellyCatches === 'number' ? parsed.totalJellyCatches : 0,
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
          missionsDate: typeof parsed.missionsDate === 'string' ? parsed.missionsDate : '',
          missionsDone: Array.isArray(parsed.missionsDone) ? parsed.missionsDone : [],
          trafficHistory: Array.isArray(parsed.trafficHistory) ? parsed.trafficHistory : [],
          speedHistory: Array.isArray(parsed.speedHistory)
            ? (parsed.speedHistory as SpeedTestRecord[]).filter(
                (r) => typeof r?.at === 'number' && typeof r?.mbps === 'number',
              )
            : [],
          lastBackupAt: typeof parsed.lastBackupAt === 'number' ? parsed.lastBackupAt : 0,
        };
      }
    } catch {
      // Corrupt progress file — start fresh.
    }
  }

  get(): ProgressData {
    return JSON.parse(JSON.stringify(this.data)) as ProgressData;
  }

  /** Merges UI-side progress (scores, achievements, missions) into the store. */
  mergeUiProgress(incoming: ProgressData): void {
    this.data.bestJellyScore = incoming.bestJellyScore;
    this.data.totalJellyCatches = incoming.totalJellyCatches;
    this.data.achievements = incoming.achievements;
    this.data.missionsDate = incoming.missionsDate;
    this.data.missionsDone = incoming.missionsDone;
    this.data.speedHistory = Array.isArray(incoming.speedHistory) ? incoming.speedHistory : [];
    this.persist();
  }

  /** Records traffic deltas into today's bucket (kept to the last 60 days). */
  addTraffic(upDelta: number, downDelta: number): void {
    const today = todayString();
    const history: TrafficDayPoint[] = this.data.trafficHistory;
    const last = history[history.length - 1];
    if (last && last.date === today) {
      last.uploadBytes += upDelta;
      last.downloadBytes += downDelta;
    } else {
      history.push({ date: today, uploadBytes: upDelta, downloadBytes: downDelta });
    }
    if (history.length > 60) {
      history.splice(0, history.length - 60);
    }
    this.persist();
  }

  markBackupDone(): void {
    this.data.lastBackupAt = Date.now();
    this.persist();
  }

  private persist(): void {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Best-effort persistence.
    }
  }
}
