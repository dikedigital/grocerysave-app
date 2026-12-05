/**
 * The process-wide sync guard (D-219, D-221) without a database: `syncPrices` is replaced by a fake
 * whose end the test controls.
 */
import type { Pool } from 'pg';
import type { SyncRun } from '../../../../src/models';
import { createSharedSync } from '../sharedSync';

const calls: Array<{ resolve: (runs: SyncRun[]) => void; reject: (error: Error) => void; options: unknown }> = [];
jest.mock('../syncPrices', () => ({
  syncPrices: (_pool: unknown, options: unknown) => new Promise<SyncRun[]>((resolve, reject) => calls.push({ resolve, reject, options })),
}));

// (ts-jest hoists jest.mock above the imports, so sharedSync gets the fake.)

const run = (id: number): SyncRun => ({ id, chainId: 'freshmart', startedAt: '', finishedAt: '', status: 'ok', rowsIngested: 1, error: null });
const pool = {} as Pool;

beforeEach(() => {
  calls.length = 0;
});

describe('createSharedSync', () => {
  it('callers during a sync share it: one syncPrices call, the same runs for all', async () => {
    const shared = createSharedSync(pool, { dataDir: '/data' });
    expect(shared.running).toBe(false);
    const first = shared.run();
    const second = shared.run();
    const third = shared.run();
    expect([calls.length, shared.running, calls[0].options]).toEqual([1, true, { dataDir: '/data' }]);
    calls[0].resolve([run(1)]);
    expect(await Promise.all([first, second, third])).toEqual([[run(1)], [run(1)], [run(1)]]);
    expect(shared.running).toBe(false);
  });

  it('after it finished, the next call starts a new sync', async () => {
    const shared = createSharedSync(pool);
    const first = shared.run();
    calls[0].resolve([run(1)]);
    await first;
    const second = shared.run();
    expect(calls).toHaveLength(2);
    calls[1].resolve([run(2)]);
    expect(await second).toEqual([run(2)]);
  });

  it('a failed sync is shared too, and the next call starts afresh', async () => {
    const shared = createSharedSync(pool);
    const [a, b] = [shared.run(), shared.run()];
    calls[0].reject(new Error('database down'));
    await expect(a).rejects.toThrow('database down');
    await expect(b).rejects.toThrow('database down');
    expect(shared.running).toBe(false);
    void shared.run();
    expect(calls).toHaveLength(2);
  });

  it('each guard runs its own sync (the server makes one, D-221)', () => {
    void createSharedSync(pool).run();
    void createSharedSync(pool).run();
    expect(calls).toHaveLength(2);
  });
});
