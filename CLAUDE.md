# Kindle dashboard

GitHub Actions draws a 600x800 picture, GitHub Pages hosts it, and the Kindle asks
for it (at :25/:55), downloads it and shows it (at :00/:30). See README.md.

## Commands

- Test: `npm test` (all green; fix the code, not the test)
- Preview all pages: `PAGE=all npm run render` (writes out/pages/)

Run both before reporting a change as done.

## Rules

- The repo is public: no family names, exact location or tokens.
- Confirm the plan before changing code. Show previews before pushing.
- Pushing to main publishes a new picture.
- Every page shows a sight word and the menu.
- Each feature has intent.md, spec.md and plan.md in docs/changes/. If the build
  departs from plan.md, update it in the same commit.

## Known mistakes

- Kindle scripts need LF line endings.
- The dashboard must run from /tmp, or plugging in USB stops it.
- Never skip certificate checks on a request that carries the token.
