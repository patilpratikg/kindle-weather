# Kindle weather dashboard (Baner, Pune)

Turns a jailbroken Kindle into a wall-mounted family display: weather, a sight word of the day
for an early reader, and a different page for each part of the day.

The Kindle refreshes **exactly at :00 and :30**, from 06:00 to 21:30, and starts each drawing
itself (GitHub's own schedule proved too unreliable):

1. At :25 / :55 the Kindle wakes and asks GitHub (workflow_dispatch, using `weatherdash/token.txt`)
   to draw the picture for the coming slot, e.g. `2026-12-12T13:00`.
2. GitHub draws it within about a minute and publishes it with `page.txt` naming the slot.
3. At :00 / :30 the Kindle downloads it, checks `page.txt` matches (retrying for up to 2 minutes),
   and shows it. After 21:30 it sleeps until 05:55.

If a refresh is missed, the Kindle keeps the old picture and draws a warning over the page title
with the reason: No Wi-Fi, GitHub key expired (or missing), GitHub not responding, Picture not
ready, or Download failed. The next good refresh removes it. The warnings are pictures in
`kindle/weatherdash/warnings/`, made by `npm run warning-icons`.

`npm test` runs the real Kindle script on a simulated Kindle (a minute or two).

The token is a fine-grained GitHub token for this repo only, with "Actions: read and write". It
lives only on the Kindle (`.gitignore` keeps `kindle/weatherdash/token.txt` out of the repo).
Run **Weather Dashboard - GitHub Check** on the Kindle to test the connection and the token.

```
Kindle asks (:25/:55) ──► GitHub Actions + Open-Meteo ──► GitHub Pages: dashboard.png ──► Kindle (Wi-Fi, curl + eips)
```

## Project layout

| Path | What it does |
|---|---|
| `config.json` | City, coordinates, timezone, screen size |
| `src/weather.js` | Fetches the Open-Meteo forecast (no API key) and maps weather codes to labels/icons |
| `src/icons.js` | Line-art weather icons drawn for e-ink |
| `src/pages.js` | The six pages: main, morning, reading, bedtime, weekend, festival |
| `src/schedule.js` | Picks the page from the local time (rules in `config.json` → `schedule`) |
| `src/common.js`, `src/art.js` | Shared fonts, page shell, sight-word card, line-art pictures |
| `src/airquality.js`, `src/moon.js` | Air quality (Open-Meteo) and moon phase |
| `src/family.js` | Reads `data/` and turns weather into advice (what to wear, outing ideas) |
| `data/family.json` | **You edit this:** morning jobs, countdowns, weekend plans, outing ideas, wake time |
| `data/menu.json` | **Weekly menu:** lunch, dinner and mild dinner per date, shown at the bottom of every page |
| `src/menu.js` | Reads the menu for today and tomorrow |
| `data/festivals.json` | **You edit this:** festival dates that get a themed page |
| `src/sightwords.js` | Sight word of the day: 92 Dolch pre-primer and primer words, each with a short sentence |
| `src/render.js` | Renders HTML → screenshot → 8-bit grayscale PNG in `out/` |
| `.github/workflows/render.yml` | Draws the picture for the slot the Kindle asks for (or the next :00/:30 on push) and publishes `out/` to GitHub Pages |
| `kindle/weatherdash/` | Dashboard scripts for the Kindle (`/mnt/us/weatherdash`) |
| `kindle/documents/` | Scriptlets that start the dashboard from the Kindle library |

## 1. Preview on your PC

```powershell
npm install
npm run render
```

This writes `out/dashboard.png` (the page for right now) and `out/preview.html`. To see every page:
`$env:PAGE="all"; npm run render` writes them all to `out/pages/`. To force one page:
`$env:PAGE="bedtime"; npm run render`.

The battery badge in the header is drawn by the Kindle itself, from pre-rendered images in
`kindle/weatherdash/battery/` (one per level, 0–100), or `battery-dark/` when the published
`theme.txt` says `dark` (the black bedtime page). The dashboard leaves that corner blank. To
change the badge's look, edit `tools/battery-icons.mjs`, run `npm run battery-icons`, and copy the
`battery/` and `battery-dark/` folders to the Kindle again.

## 2. Publish with GitHub (free)

1. Create a new **public** GitHub repo named `kindle-weather` and push this folder to it.
2. Go to the repo's **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Open **Actions → Render dashboard → Run workflow** once.
4. The image is now at `https://<your-username>.github.io/kindle-weather/dashboard.png`.

GitHub turns off scheduled workflows in repos with no activity for 60 days. If the image stops
updating, re-enable the workflow on the Actions tab.

## 3. Jailbreak the Kindle (done)

This Kindle (7th gen, firmware 5.12.2.2) was jailbroken with WinterBreak2. Modern jailbreaks block
updates automatically and run apps as **scriptlets**: `.sh` files in `documents/` that show up in
the library like books. The hotfix and KUAL are no longer needed (KUAL no longer works).

## 4. Install the dashboard on the Kindle

Connect the Kindle by USB and copy:

| From this repo | To the Kindle drive |
|---|---|
| `kindle/weatherdash/` | `weatherdash/` |
| `kindle/documents/weather-test.sh`, `weather-start.sh` | `documents/` |

Scripts must keep Unix (LF) line endings. `.gitattributes` enforces that.

1. **Test the screen:** in the library, open **Weather Dashboard - Test**. Until `IMAGE_URL` is set,
   it shows the bundled `sample.png` without using Wi-Fi.
2. **Point it at your image:** set `IMAGE_URL` in `weatherdash/config.sh` to your Pages URL, then run
   the test again to check the download.
3. **Start it:** open **Weather Dashboard - Start**. The reader UI stops, and the screen refreshes
   every 30 minutes.

**To exit:** hold the power button for about 40 seconds. The Kindle restarts normally, because the
dashboard does not start automatically.

## Tuning on the device

Tested on a Kindle 7th gen (firmware 5.12.2.2): the test mode, image display and battery badge work.
Every run writes a step-by-step log to `weatherdash/dash.log` on the Kindle drive. Settings in
`config.sh`:

- **Battery badge in the wrong place:** change `BATTERY_X` / `BATTERY_Y` (pixels).
- **Never wakes up / only refreshes while plugged in:** try `RTC_DEV=/dev/rtc0`.
- **Download fails:** check `dash.log`. It records curl's error.

## Pages

The page is chosen by Pune time; the first matching rule wins:

| Page | When | What's on it |
|---|---|---|
| Bedtime | 20:00–06:00 every day | Black calm page: real moon phase, today's and tomorrow's word, tomorrow's weather, wake-up time |
| Festival | All day on a date in `data/festivals.json` | Themed banner, weather, air quality, sight word, date |
| Weekend | Saturday and Sunday | 3-day forecast, outing idea (outdoor if dry and air is OK), sight word, countdown, weekend plans |
| Morning | School days 06:00–09:00 | What to wear, morning jobs, countdown, today's word |
| Reading | School days 15:00–20:00 | Big word card, spelling, read-alone story, find-the-word puzzle, progress |
| Main | Other weekday hours | Weather, sight word, date |

Change the hours in `config.json` → `schedule`. Edit `data/family.json` on github.com (pencil icon)
to change jobs, countdowns, plans and outings; the Kindle shows it within about 30 minutes.
Festival dates marked `"check": true` follow the Hindu calendar and need confirming.

## Menu

Every page ends with a band showing **today's and tomorrow's** lunch, dinner and mild dinner from
`data/menu.json` (one entry per date). Dates without an entry show "No menu yet". The repo is
public, so the file holds dish names only, no family names.

## Sight word of the day

Every page shows a sight word in the Andika font (made for early readers), with a short sentence
using it and the previous three words to practise. Settings are in `config.json` → `sightWords`:

- `"mode": "refresh"` (current): a **new word and sentence at every refresh** (:00 and :30,
  06:00-21:30, set in `config.json` → `refresh`). That is 32 words a day, so the 92-word list cycles about every 3 days.
- `"mode": "daily"`: one word for the whole day, cycling every 92 days.

Words follow the clock, not the number of runs, so a late or skipped GitHub run doesn't throw the
order off. To start the list over from "a", set `startDate` to today. To preview a moment:
`$env:SW_DATE="2026-11-23"; $env:SW_TIME="07:00"; $env:PAGE="morning"; npm run render`.

## Changing city

Edit `city`, `latitude`, `longitude` and `timezone` in `config.json`, then push.
