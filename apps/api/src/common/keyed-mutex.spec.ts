import { KeyedMutex } from './keyed-mutex';

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('KeyedMutex', () => {
  it('runs tasks for the same key one after another', async () => {
    const mutex = new KeyedMutex();
    const events: string[] = [];
    const task = (name: string, ms: number) => async () => {
      events.push(`${name}:start`);
      await delay(ms);
      events.push(`${name}:end`);
      return name;
    };

    const results = await Promise.all([mutex.run('a', task('first', 20)), mutex.run('a', task('second', 1))]);

    expect(results).toEqual(['first', 'second']);
    expect(events).toEqual(['first:start', 'first:end', 'second:start', 'second:end']);
  });

  it('runs tasks for different keys in parallel', async () => {
    const mutex = new KeyedMutex();
    const events: string[] = [];
    await Promise.all([
      mutex.run('a', async () => {
        events.push('a:start');
        await delay(20);
        events.push('a:end');
      }),
      mutex.run('b', async () => {
        events.push('b:start');
        await delay(1);
        events.push('b:end');
      }),
    ]);
    expect(events.indexOf('b:end')).toBeLessThan(events.indexOf('a:end'));
  });

  it('keeps going after a task fails', async () => {
    const mutex = new KeyedMutex();
    await expect(mutex.run('a', () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(mutex.run('a', () => Promise.resolve('ok'))).resolves.toBe('ok');
  });
});
