# Intent: know when the dashboard is out of date

Author: project owner. Status: accepted 2026-12-23.

## Problem

When a refresh fails, the Kindle keeps showing the old picture and looks
normal. The only clue is the small "Updated" time. It has shown the wrong page
for hours before anyone noticed.

## Proposed outcome

Someone glancing at the Kindle can tell when a scheduled refresh was missed,
and why it failed. It returns to normal after the next good refresh.

## Who and what is affected

- Adults: weather and menu may be wrong.
- Child: an old sight word is harmless.
- The Kindle, and possibly the server.

## Constraints

- Warn after one missed refresh (the pictures are 30 minutes apart).
- Overnight, 21:30 to 06:00, is not a missed refresh.
- Must not distract from the sight word.
- No noticeable extra battery use.

## Open questions

None. "Should it say why?" was answered: yes.
