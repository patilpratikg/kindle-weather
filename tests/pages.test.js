// The "Next update" time printed on every page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clock, nextSlot, slotOf } from '../src/schedule.js';

const { refresh } = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const nextAfter = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return clock(nextSlot(slotOf('2026-12-23', h * 60 + m), refresh).minutes);
};

test('"Next update" is the following refresh, and 06:00 after 21:30', () => {
  assert.equal(nextAfter('13:00'), '13:30');
  assert.equal(nextAfter('21:00'), '21:30');
  assert.equal(nextAfter('21:30'), '06:00');
});
