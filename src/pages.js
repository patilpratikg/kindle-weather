// The dashboard pages. Each takes the render context and returns a full HTML page.
// Every page shows the sight word and, at the bottom, today's and tomorrow's menu.
import { icon } from './icons.js';
import { pic, moonSvg } from './art.js';
import { page, header, esc, wordCard, wordSection, sentenceHtml, menuBand } from './common.js';
import { family, nextCountdown, wearAdvice, outingIdea, isSchoolDay, addDays, nextFestival } from './family.js';
import { findGrid, storyLines } from './sightwords.js';

const updated = (ctx) => `Updated ${ctx.w.updated}`;
const dateLine = (d) => `${d.weekday.slice(0, 3)} ${d.day} ${d.month.slice(0, 3)}`;
// Strip with the next countdown and the air quality, used where a page has room.
function infoStrip(w, aq) {
  const cd = nextCountdown(w.date.iso);
  if (!cd && !aq) return '';
  return `<section class="strip panel row">
    ${cd ? `${pic(cd.icon || 'gift', 30, 1.5)}<span><b class="kid" style="font-size:21px">${cd.big}</b> ${esc(cd.label)}</span>` : ''}
    ${aq ? `<span class="aqs"><span class="cap">Air</span> <b>${aq.aqi}</b> ${esc(aq.label)}</span>` : ''}
  </section>`;
}
const STRIP_CSS = '.strip{gap:12px;padding:10px 16px;font-size:16px;margin-bottom:14px}.aqs{margin-left:auto;font-size:14px}.aqs b{font-size:18px}';

// Compact sight-word block used on the busier pages.
const compactWord = (sw) => wordSection(sw, { width: 176, height: 112, scale: 0.68, sentence: 24, pad: '12px 0 12px' });

// ---------------------------------------------------------------- main (weekday daytime)
export function main(ctx) {
  const { cfg, w, sw } = ctx;
  const { current: c, today: t, tomorrow: tm, date: d } = w;
  return page(cfg, {
    body: `
    ${header(esc(w.city), `${dateLine(d)} · ${updated(ctx)}`)}
    <section class="now panel">
      <div class="now-left">
        <div class="row" style="gap:6px">${icon(c.icon, 92, 1.2)}<div class="now-temp">${c.temp}°</div></div>
        <div class="now-label">${esc(c.label)}</div>
        <div class="sm muted">Feels like ${c.feels}° · Humidity ${c.humidity}%</div>
      </div>
      <div class="now-right">
        <div><div class="cap">Today</div><div class="hilo">${t.max}° / ${t.min}°</div>
          <div class="sm muted">${t.rain}% rain · ${t.wind} km/h · sunset ${d.sunset}</div></div>
        <div class="thin"></div>
        <div class="row" style="gap:10px;padding-top:6px">${icon(tm.icon, 36, 1.4)}
          <div><div class="cap">Tomorrow</div><div class="hilo" style="font-size:20px">${tm.max}° / ${tm.min}°</div><div class="sm muted">${tm.rain}% rain</div></div></div>
      </div>
    </section>
    ${wordSection(sw, { width: 232, height: 160, scale: 0.95, sentence: 30, pad: '20px 0 18px' })}
    ${infoStrip(w, ctx.aq)}
    ${menuBand(ctx.menu)}`,
    css: `
    .now{display:grid;grid-template-columns:1.15fr 1fr;gap:18px;padding:18px 18px;margin-top:14px}
    .now-left{display:flex;flex-direction:column;align-items:center;justify-content:center}
    .now-temp{font-size:96px;font-weight:600;line-height:1;letter-spacing:-2px}
    .now-label{font-size:20px;margin-top:6px}
    .now-right{display:flex;flex-direction:column;gap:8px}
    .hilo{font-size:26px;font-weight:700;line-height:1.15}
    ${STRIP_CSS}`,
  });
}

// ---------------------------------------------------------------- morning (school days, early)
export function morning(ctx) {
  const { cfg, w, sw } = ctx;
  const wear = wearAdvice(w);
  const cd = nextCountdown(w.date.iso);
  const hello = family.childName ? `Good morning, ${esc(family.childName)}!` : 'Good morning!';
  const jobs = family.morningJobs.slice(0, 6);
  return page(cfg, {
    body: `
    ${header(hello, cd ? `${cd.big} ${esc(cd.label)}` : dateLine(w.date))}
    <section class="wx row">
      <div class="row" style="gap:4px">${icon(w.current.icon, 64, 1.3)}<div class="t">${w.current.temp}°</div></div>
      <div class="wear panel row">${pic(wear.icon, 46, 1.5)}<div><div class="kid big">${esc(wear.title)}</div><div class="sm muted">${esc(wear.sub)}</div></div></div>
    </section>
    <section class="jobs">
      <div class="cap">Morning jobs</div>
      <div class="grid">${jobs.map((j) => `
        <div class="job"><div>${pic(j.icon, 38, 1.5)}</div><div class="kid lbl">${esc(j.label)}</div><div class="tick"></div></div>`).join('')}
      </div>
    </section>
    ${compactWord(sw)}
    ${menuBand(ctx.menu)}`,
    css: `
    .wx{gap:16px;padding:14px 0 6px}.t{font-size:56px;font-weight:600;letter-spacing:-1px}
    .wear{flex:1;gap:12px;padding:10px 14px}.big{font-size:22px;font-weight:700}
    .jobs{padding:10px 0 4px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
    .job{display:flex;align-items:center;gap:12px;border:1.5px solid #888;border-radius:14px;padding:9px 14px}
    .lbl{font-size:22px;flex:1;line-height:1.15}
    .tick{width:30px;height:30px;border:2px solid #000;border-radius:50%;flex:none}`,
  });
}

// ---------------------------------------------------------------- reading (school days, after school)
export function reading(ctx) {
  const { cfg, sw } = ctx;
  const { grid, hits } = findGrid(sw, 12, 3);
  const story = storyLines(sw, 3);
  const pct = Math.round((sw.number / sw.total) * 100);
  return page(cfg, {
    body: `
    ${header('Reading time', updated(ctx))}
    <section class="hero row">
      ${wordCard(sw, { width: 210, height: 150, scale: 0.92 })}
      <div class="side">
        <div class="cap">Spell it</div>
        <div class="kid letters">${[...sw.word].map(esc).join(' · ')}</div>
        <div class="sent" style="font-size:25px;margin-top:8px">${sentenceHtml(sw)}</div>
      </div>
    </section>
    <section class="story panel">
      <div class="cap">Read it yourself</div>
      <div class="kid lines">${story.map((l, i) => `<div>${i === 0 ? sentenceHtml({ sentence: l }) : esc(l)}</div>`).join('')}</div>
    </section>
    <section class="find">
      <div class="row between"><div class="cap">Find the word</div><div class="kid q">Can you find <b>${esc(sw.word)}</b> ${hits} times?</div></div>
      <div class="fgrid">${grid.map((g) => `<span class="kid fw">${esc(g)}</span>`).join('')}</div>
    </section>
    <section class="prog">
      <div class="row between"><div class="cap">${ctx.labels.progress}</div><div class="kid pn"><b>${sw.number}</b> of ${sw.total}</div></div>
      <div class="bar"><i style="width:${Math.max(pct, 2)}%"></i></div>
    </section>
    ${menuBand(ctx.menu)}`,
    css: `
    .hero{gap:20px;padding:14px 0 12px}.side{flex:1}
    .letters{font-size:34px;letter-spacing:1px}
    .story{padding:8px 16px 10px}.lines{font-size:23px;line-height:1.4;margin-top:2px}
    .lines b{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:2px}
    .between{justify-content:space-between}
    .find{padding-top:12px}.q{font-size:16px}.q b{text-decoration:underline;text-underline-offset:3px}
    .fgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}
    .fw{font-size:24px;text-align:center;border:1.5px solid #999;border-radius:10px;padding:2px 0 5px}
    .prog{padding:12px 0 12px}.pn{font-size:16px}
    .bar{height:12px;border:2px solid #000;border-radius:8px;margin-top:4px;overflow:hidden}
    .bar i{display:block;height:100%;background:#000}`,
  });
}

// ---------------------------------------------------------------- bedtime (night, dark)
export function bedtime(ctx) {
  const { cfg, w, sw, swTomorrow, moon } = ctx;
  // After midnight "tomorrow" is today's forecast.
  const late = ctx.now.hour < 12;
  const nextIso = late ? w.date.iso : addDays(w.date.iso, 1);
  const nextDay = late ? w.today : w.tomorrow;
  const school = isSchoolDay(nextIso);
  const when = late ? 'today' : 'tomorrow';
  const wake = school ? `Wake up at <b>${esc(family.wakeTime)}</b> · school day` : `No school ${when} · sleep in!`;
  return page(cfg, {
    dark: true,
    body: `
    ${header(esc(w.city), updated(ctx))}
    <div class="top row">
      ${moonSvg(moon.phase, 118)}
      <div><div class="kid gn">Good night${family.childName ? `, ${esc(family.childName)}` : ''}</div>
        <div class="sub">${moon.name} · ${moon.note}</div></div>
    </div>
    <div class="cards">
      <div class="card"><div class="cap">${ctx.labels.learned}</div><div class="kid w">${esc(sw.word)}</div></div>
      <div class="card"><div class="cap">${ctx.labels.next}</div><div class="kid w">${esc(swTomorrow.word)}</div></div>
    </div>
    <div class="tm row">${icon(nextDay.icon, 30, 1.4)}<span><span class="cap">${late ? 'Today' : 'Tomorrow'}</span> ${nextDay.max}° / ${nextDay.min}° · ${esc(nextDay.label)}</span></div>
    <div class="wake row">${pic('clock', 24, 1.6)}<span>${wake}</span></div>
    ${menuBand(ctx.menu)}`,
    css: `
    .dark svg.icon{stroke:#fff}
    .top{gap:22px;justify-content:center;padding:22px 0 8px}
    .gn{font-size:44px;font-weight:700;line-height:1.1}
    .sub{color:#bbb;font-size:14px;margin-top:4px}
    .cards{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}
    .card{border:1.5px solid #888;border-radius:16px;padding:10px 16px 12px;text-align:center}
    .w{font-size:56px;font-weight:700;line-height:1.1}
    .tm{gap:10px;justify-content:center;margin-top:18px;font-size:18px;font-weight:600}
    .wake{gap:10px;justify-content:center;margin:12px 0 16px;font-size:16px;color:#ddd}.wake b{color:#fff}`,
  });
}

// ---------------------------------------------------------------- weekend (Sat/Sun daytime)
export function weekend(ctx) {
  const { cfg, w, aq, sw } = ctx;
  const out = outingIdea(w, aq);
  const cd = nextCountdown(w.date.iso);
  const fest = nextFestival(w.date.iso);
  return page(cfg, {
    body: `
    ${header(esc(w.city), `Weekend · ${updated(ctx).toLowerCase()}`)}
    <section class="days">${w.days.map((d, i) => `
      <div class="day ${i === 0 ? 'box' : 'panel'}"><div class="dn">${i === 0 ? 'Today' : d.name}</div>${icon(d.icon, 44, 1.3)}
        <div class="hl">${d.max}° <span class="lo">${d.min}°</span></div><div class="sm">${esc(d.label)} · ${d.rain}%</div></div>`).join('')}
    </section>
    <section class="out panel row">
      ${pic(out.kind === 'outdoor' ? 'mountain' : 'house', 46, 1.4)}
      <div><div class="cap">${out.title}</div><div class="ot">${esc(out.place)}</div><div class="sm muted">${esc(out.tip)}</div></div>
    </section>
    ${compactWord(sw)}
    ${cd || fest ? `<section class="cd panel row">
      ${cd ? `${pic(cd.icon || 'gift', 28, 1.5)}<span><b class="kid">${cd.big}</b> ${esc(cd.label)}</span>` : ''}
      ${fest ? `<span class="muted fest">${esc(fest.name.replace(/!$/, ''))} in ${fest.days} days</span>` : ''}
    </section>` : ''}
    ${menuBand(ctx.menu)}`,
    css: `
    .days{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:12px 0 10px}
    .day{padding:8px 6px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px}
    .dn{font-size:16px;font-weight:700}.hl{font-size:22px;font-weight:700}.lo{font-size:16px;color:#555;font-weight:600}
    .out{gap:12px;padding:10px 14px}.ot{font-size:21px;font-weight:700;line-height:1.2}
    .cd{gap:10px;padding:8px 14px;font-size:16px;margin-bottom:12px}.cd b{font-size:20px}
    .fest{margin-left:auto;font-size:13px}`,
  });
}

// ---------------------------------------------------------------- festival (all day on festival dates)
export function festival(ctx) {
  const { cfg, w, aq, sw, fest } = ctx;
  return page(cfg, {
    body: `
    ${header(esc(w.city), `${dateLine(w.date)} · ${updated(ctx)}`)}
    <section class="banner row">
      <div class="art">${pic(fest.icon, 46, 1.4)}${pic(fest.icon, 34, 1.4)}${pic(fest.icon, 46, 1.4)}</div>
      <div><div class="hd">${esc(fest.name)}</div><div class="sm muted">${esc(fest.line)}</div></div>
    </section>
    <section class="wx row">
      <div class="row" style="gap:4px">${icon(w.current.icon, 60, 1.3)}<div class="t">${w.current.temp}°</div></div>
      ${aq ? `<div class="aq panel"><div class="cap">Air quality</div><div class="row" style="gap:10px"><div class="aqv">${aq.aqi}</div><div class="sm"><b>${esc(aq.label)}</b><br>${esc(aq.advice)}</div></div></div>`
           : `<div class="aq panel"><div class="cap">Today</div><div class="sm" style="font-size:16px">${w.today.max}° / ${w.today.min}° · ${esc(w.today.label)}</div></div>`}
    </section>
    ${wordSection(sw, { width: 210, height: 140, scale: 0.85, sentence: 27, pad: '16px 0 16px' })}
    ${menuBand(ctx.menu)}`,
    css: `
    .banner{gap:14px;padding:12px 16px;margin-top:12px;border:2px solid #000;border-radius:16px;background:#f0f0f0}
    .art{display:flex;align-items:flex-end;gap:2px}.hd{font-size:28px;font-weight:700;line-height:1.1}
    .wx{gap:14px;padding:12px 0}.t{font-size:58px;font-weight:600;letter-spacing:-1px}
    .aq{flex:1;padding:8px 14px}.aqv{font-size:32px;font-weight:700;line-height:1.1}`,
  });
}

export const PAGES = { main, morning, reading, bedtime, weekend, festival };
