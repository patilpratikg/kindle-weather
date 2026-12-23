# Spec: know when the dashboard is out of date

From: intent.md (accepted 2026-12-23). Status: accepted 2026-12-23.

## Behaviour

1. If the picture for the current slot can't be fetched after retries, the
   Kindle shows a warning on top of the old picture.
2. The warning sits in the black header, away from the sight word. The
   "Updated" time stays visible.
3. It gives one reason, the first thing that went wrong:

   | Reason shown          | What happened                                       |
   | --------------------- | --------------------------------------------------- |
   | No Wi-Fi              | The Kindle couldn't connect                         |
   | GitHub key expired    | The token was rejected                              |
   | GitHub not responding | The request to draw failed                          |
   | Picture not ready     | GitHub accepted the request but didn't finish in time |
   | Download failed       | The picture was ready but didn't arrive             |

4. The next good refresh removes the warning.
5. An old picture is never logged as "updated"; a missed one is logged with its
   reason. (Corrected during the build: with a token, today's script logs nothing
   when GitHub doesn't finish in time; without one, it does log "updated".)
6. Every picture says when the next one is due, for example "Next update 13:30".

## Decisions

- A failed 21:30 refresh does show the warning, and it stays up overnight:
  21:30 itself was missed. The night pause on its own never causes a warning.
- A frozen Kindle can't draw a warning about itself. "Next update" covers that:
  if the time has passed, something is wrong.
- The warning appears only after the retries finish (up to about 15 minutes),
  so short Wi-Fi drops don't cause false alarms.

## Done when

- Each of the five failures shows its own reason.
- A good refresh clears the warning.
- A normal night shows no warning.
- Every page shows the right "Next update" time, including 06:00 after 21:30.
