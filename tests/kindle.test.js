// Runs the real dash.sh on a pretend Kindle (fake-kindle.sh) and checks what it shows.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/');
const shell = ['C:/Program Files/Git/usr/bin/dash.exe', 'C:/Program Files/Git/bin/sh.exe'].find(existsSync) ?? 'sh';
const gitBin = process.platform === 'win32' ? 'C:\\Program Files\\Git\\usr\\bin;' : '';

async function kindle({ start = '12:41', stop = '13:20', scenario = '', token = true } = {}) {
  const T = mkdtempSync(join(tmpdir(), 'kindle-')).replaceAll('\\', '/');
  try {
    mkdirSync(`${T}/tmp`);
    cpSync(`${root}kindle/weatherdash`, `${T}/dash`, { recursive: true, filter: (p) => !/token\.txt$|battery/.test(p) });
    appendFileSync(`${T}/dash/config.sh`, '\nRTC_DEV=/dev/null\n');
    if (token) writeFileSync(`${T}/dash/token.txt`, 'test-token\n');
    await promisify(execFile)(shell, [`${root}tests/fake-kindle.sh`], {
      timeout: 300000,
      env: { ...process.env, PATH: gitBin + process.env.PATH, T, START: start, STOP: stop, SCENARIO: scenario, DASH: `${root}kindle/weatherdash/dash.sh` },
    });
    const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
    const events = read(`${T}/events`).trim().split('\n');
    return {
      log: read(`${T}/dash/dash.log`), events,
      asks: events.filter((e) => e.includes(' ask ')),
      warnings: events.filter((e) => e.includes('warnings/')),
    };
  } finally {
    rmSync(T, { recursive: true, force: true });
  }
}

const reasonOf = (e) => /warnings\/([a-z-]+)\.png/.exec(e)?.[1];
const minutes = (e) => { const [h, m] = e.slice(0, 5).split(':').map(Number); return h * 60 + m; };

describe('the Kindle script', { concurrency: true }, () => {
test('a good refresh asks at :55, shows at :00 and has no warning', async () => {
  const k = await kindle();
  assert.deepEqual(k.asks, ['12:55 ask 2026-12-23T13:00 204']);
  assert.match(k.log, /13:00:\d\d updated: 2026-12-23T13:00/);
  assert.deepEqual(k.warnings, []);
});

const failures = {
  'no-wifi': 'wifi_works() { [ "$CLOCK" -lt 45900 ]; }', // drops at 12:45
  'key-expired': 'dispatch_code() { echo 401; }',
  'github-down': 'dispatch_code() { echo 500; }',
  'not-ready': 'drawing_works() { false; }',
  'download-failed': 'download_works() { [ "$CLOCK" -lt 45900 ]; }',
};
for (const [reason, scenario] of Object.entries(failures)) {
  test(`failure "${reason}" shows its own warning and isn't logged as updated`, async () => {
    const k = await kindle({ scenario });
    assert.deepEqual(k.warnings.map(reasonOf), [reason]);
    assert.doesNotMatch(k.log, /updated: 2026-12-23T13:00/);
  });
}

test('the picture site being unreachable counts as a failed download', async () => {
  const k = await kindle({ scenario: 'site_works() { [ "$CLOCK" -lt 45900 ]; }; download_works() { site_works; }' });
  assert.deepEqual(k.warnings.map(reasonOf), ['download-failed']);
});

test('the first failure is the one shown', async () => {
  // The request fails at 12:55; then Wi-Fi drops as well.
  const k = await kindle({ scenario: 'dispatch_code() { echo 500; }; wifi_works() { [ "$CLOCK" -lt 46700 ]; }' });
  assert.deepEqual(k.warnings.map(reasonOf), ['github-down']);
});

test('the next good refresh removes the warning', async () => {
  const k = await kindle({ stop: '13:45', scenario: 'drawing_works() { [ "$CLOCK" -gt 48000 ]; }' }); // works from 13:20
  assert.deepEqual(k.warnings.map(reasonOf), ['not-ready']);
  assert.match(k.log, /updated: 2026-12-23T13:30/);
  const redraw = k.events.findLast((e) => e.includes('eips -f -g'));
  assert.ok(minutes(redraw) >= 13 * 60 + 30 && minutes(redraw) > minutes(k.warnings[0]));
});

test('a failed request is sent again before waiting for the picture', async () => {
  const k = await kindle({ scenario: 'dispatch_code() { [ "$CLOCK" -lt 46800 ] && echo 500 || echo 204; }' }); // works from 13:00
  assert.deepEqual(k.asks, ['12:55 ask 2026-12-23T13:00 500', '13:00 ask 2026-12-23T13:00 204']);
  assert.match(k.log, /updated: 2026-12-23T13:00/);
  assert.deepEqual(k.warnings, []);
});

test('retrying stops after about 15 minutes, in time for the next request', async () => {
  // Worst case: Wi-Fi needs its second try every time, and the picture never comes.
  const slowWifi = `
    lipc_set_prop() { [ "$2" = wirelessEnable ] && { [ "$3" = 1 ] && ON=$CLOCK && N=$((N + 1)) || ON=; }; return 0; }
    wifi_works() { [ $((N % 2)) = 0 ] && [ $((CLOCK - ON)) -ge 55 ]; }
    N=0; drawing_works() { false; }`;
  const k = await kindle({ stop: '13:27', scenario: slowWifi });
  assert.equal(k.warnings.length, 1);
  assert.ok(minutes(k.warnings[0]) <= 13 * 60 + 17, k.warnings[0]);
  assert.ok(k.asks.some((e) => e.includes('T13:30') && minutes(e) <= 13 * 60 + 27), k.asks.join('\n'));
});

test('a normal night: last refresh 21:30, next 06:00, no warning', async () => {
  const k = await kindle({ start: '21:20', stop: '30:10' });
  assert.deepEqual(k.asks, ['21:25 ask 2026-12-23T21:30 204', '05:55 ask 2026-12-24T06:00 204']);
  assert.deepEqual(k.warnings, []);
});

test('a failed 21:30 refresh keeps its warning overnight', async () => {
  const k = await kindle({ start: '21:20', stop: '29:50', scenario: 'drawing_works() { false; }' });
  assert.deepEqual(k.warnings.map(reasonOf), ['not-ready']);
  assert.equal(k.events.at(-1), k.warnings[0]); // nothing is drawn over it before morning
});

test('without a token an old picture is not passed off as new', async () => {
  const k = await kindle({ token: false });
  assert.deepEqual(k.warnings.map(reasonOf), ['key-expired']);
  assert.doesNotMatch(k.log, /updated/);
});

// ---- Found in review ----

test('plugging in USB right after starting does not lose the token', async () => {
  // The Kindle drive (with token.txt) disappears at the first sleep, before the first request.
  const k = await kindle({ scenario: 'rtcwake() { rm -f "$T/dash/token.txt"; while [ "$1" != -s ]; do shift; done; pass_time "$2"; }' });
  assert.deepEqual(k.asks, ['12:55 ask 2026-12-23T13:00 204']);
  assert.deepEqual(k.warnings, []);
});

test('an unverifiable certificate on the picture site still updates, but the token is never sent unchecked', async () => {
  const k = await kindle({ scenario: 'site_cert_ok() { false; }' });
  assert.match(k.log, /updated: 2026-12-23T13:00/);
  assert.deepEqual(k.warnings, []);
  assert.ok(!k.events.some((e) => e.includes('UNCHECKED')));
});

for (const code of [403, 404]) {
  test(`HTTP ${code} (the key lacks permission) is reported as a key problem`, async () => {
    const k = await kindle({ scenario: `dispatch_code() { echo ${code}; }` });
    assert.deepEqual(k.warnings.map(reasonOf), ['key-expired']);
  });
}

test('starting just before a slot with slow Wi-Fi shows that slot late, not half an hour later', async () => {
  // Wi-Fi drops right after the start and is back at 13:00:30.
  const k = await kindle({ start: '12:59', stop: '13:20', scenario: 'wifi_works() { [ "$CLOCK" -le 46743 ] || [ "$CLOCK" -ge 46830 ]; }' });
  assert.deepEqual(k.asks, ['13:00 ask 2026-12-23T13:00 204']);
  assert.match(k.log, /13:00:\d\d updated: 2026-12-23T13:00/);
});
});
