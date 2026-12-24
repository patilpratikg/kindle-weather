# Plan: know when the dashboard is out of date

From: spec.md (accepted 2026-12-23). Status: approved 2026-12-23.

## Files that change

- `kindle/weatherdash/dash.sh`: remember the first failure, draw or clear the
  warning, stop logging old pictures as "updated".
- `kindle/weatherdash/config.sh`: warning position and retry limit.
- `kindle/weatherdash/warnings/` (new): five ready-made warning images.
- `tools/warning-icons.mjs` (new): makes those images.
- `src/pages.js`, `src/common.js`, `src/render.js`: two-line header with
  "Updated 12:55 · Next update 13:30".
- `tests/` (new), `package.json`: one `npm test` command.

## Order of work

1. Tests for the five failures and the false "updated" log; see them fail.
2. Fix the Kindle script until they pass.
3. Warning images, covering the page title on the left of the header.
4. Header on all six pages.
5. Run everything, then show pictures.

## Added when the plan was challenged

- If the request to draw failed, send it again before waiting for the picture.
- Stop retrying after about 15 minutes, well before the next request at :25/:55.
- Back up the current dash.sh on the Kindle before replacing it.
- A test for each of the first two.

## Changed during the build

- The separate "no token" path in dash.sh is gone. It logged old pictures as
  "updated", so a missing token now warns like an expired one.
- "Picture not ready" is now retried like the other failures. Before, the script
  gave up after about 2 minutes.

## Fixed after review

- The token is copied to RAM at the start again, so plugging into a PC before
  the first request doesn't look like an expired key.
- page.txt has the same certificate fallback as the picture (public files only;
  requests with the token never skip the check).
- HTTP 403 and 404 from GitHub count as a key problem.
- Starting just before a slot with slow Wi-Fi shows that slot a little late,
  not at the next slot. (Older bug, fixed here because it broke the spec.)
- Left alone: a push to main just after a slot can cause one false "Picture not
  ready" until the next refresh. Rare and harmless.

## Risks

- dash.sh keeps the screen alive; a mistake could leave it blank until a restart.
- The Morning page had no "Updated" time (the countdown took its place).
- Files on the Kindle drive can't be read while it is plugged into a PC, so the
  warning images are copied to /tmp.
- The tests simulate the Kindle. Real Wi-Fi and sleep need a check on the device.

## Rejected

- GitHub draws the warning: when GitHub or Wi-Fi fails, it never arrives.
- Only "Next update": can't say why.
- Plain text drawn by the Kindle: blocky; kept only as a fallback.
- A full-width warning: would hide the sight word.

## Proof

`npm test` passes; pictures of six headers and five warnings are approved.
