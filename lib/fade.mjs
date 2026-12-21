import {setTimeout as delay} from 'node:timers/promises';
import {InputError} from './state.mjs';

// Each device has its own namespace. Manual changes supersede automation on
// that destination only. An interrupted cue must not proceed to its next step.
const owners = new WeakMap();

export async function fade(owner, target, {signal, ms, value, interval, read, write}) {
  signal?.throwIfAborted();
  if (!Number.isFinite(ms) || ms < 0 || ms > 30000 ||
      !Number.isFinite(value) || value < 0 || value > 1) throw new InputError('Fade');
  if (!owners.has(owner)) owners.set(owner, new Map());
  const active = owners.get(owner);
  active.get(target)?.abort(new InputError('Рівень змінено іншою командою / Level overridden'));
  const token = new AbortController();
  active.set(target, token);
  const stop = signal ? AbortSignal.any([signal, token.signal]) : token.signal;
  try {
    const from = await read();
    if (!Number.isFinite(from)) throw new InputError('Немає рівня / Level unavailable');
    const start = performance.now();
    for (;;) {
      stop.throwIfAborted();
      const elapsed = performance.now() - start;
      if (elapsed < ms) await delay(Math.min(interval, ms - elapsed), null, {signal:stop});
      stop.throwIfAborted();
      // The clock includes USB/WebSocket round trips. Skip missed intermediate
      // values instead of accumulating transport delay on each write.
      const fraction = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
      await write(fraction === 1 ? value : from + (value - from) * fraction, stop);
      stop.throwIfAborted();
      if (fraction === 1) return;
    }
  } catch (error) {
    stop.throwIfAborted();
    throw error;
  } finally {
    if (active.get(target) === token) active.delete(target);
  }
}
