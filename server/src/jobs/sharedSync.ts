/**
 * One price sync at a time per process (decisions D-219, D-221). `createSharedSync` wraps `syncPrices`:
 * while a sync runs, any other caller (the scheduler's tick, another `POST /api/sync/run`) gets the same
 * promise, and so the same runs, instead of starting a second sync. The server (index.ts) creates one
 * and hands it to both the scheduler and the app; an app made without one (the tests) gets its own.
 */
import type { Pool } from 'pg';
import type { SyncRun } from '../../../src/models';
import { syncPrices, type SyncOptions } from './syncPrices';

export interface SharedSync {
  /** Runs a sync, or joins the one in progress; resolves with its runs. */
  run(): Promise<SyncRun[]>;
  /** True while a sync is in progress. */
  readonly running: boolean;
}

export function createSharedSync(pool: Pool, options: SyncOptions = {}): SharedSync {
  let inProgress: Promise<SyncRun[]> | null = null;
  return {
    run() {
      if (!inProgress) {
        inProgress = syncPrices(pool, options).finally(() => {
          inProgress = null;
        });
      }
      return inProgress;
    },
    get running() {
      return inProgress !== null;
    },
  };
}
