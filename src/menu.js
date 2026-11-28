// Family menu from data/menu.json: today's and tomorrow's meals for the band at the bottom of every page.
import { readFileSync } from 'node:fs';

const MENU = JSON.parse(readFileSync(new URL('../data/menu.json', import.meta.url))).days;

const MEALS = [
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['dinnerMild', 'Dinner (mild)'],
];

const shortDate = (iso) => new Date(iso + 'T00:00:00Z')
  .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

// { iso, date: "Mon 30 Nov", items: [{ label, text }] } — items is empty when no menu is saved for that day.
export function menuFor(iso) {
  const day = MENU[iso] ?? {};
  return {
    iso,
    date: shortDate(iso),
    items: MEALS.filter(([key]) => day[key]).map(([key, label]) => ({ label, text: day[key] })),
  };
}
