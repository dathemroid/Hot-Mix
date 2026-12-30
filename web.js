// HOT MIX on the web, and only there: the icon on the home screen, play without internet, new versions, a screen that stays on.
// The Android app and the one-file copy know nothing of this. tools/web.cjs puts it next to the game.
window.WEB = (() => {
'use strict';
const nav = navigator, ua = nav.userAgent, touch = matchMedia('(pointer: coarse)').matches, KEY = 'hotmix-web';
const icon = nav.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;      // started from the home screen
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1), droid = /Android/.test(ua), inside = !icon && (ios ? !/Safari\//.test(ua) : droid && /; wv\)|FBAV|Instagram/.test(ua));      // an iPad says it is a Mac. Inside = opened by a chat or a mail app: no home screen and no download from there
let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* private window: ask every time */ } const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* same */ } };

// ---- how to get the icon. An iPhone keeps what you earn in Safari apart from what you earn in the icon, so it asks before the first job.
// An Android phone is offered the app instead, for the same reason: it keeps a book of its own too
let offer = null; addEventListener('beforeinstallprompt', (e) => { offer = e; });
const PIC = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, SHARE = PIC('<path d="M12 15V2.500M8 6l4-3.500L16 6M8 9.500H5V21.500h14V9.500h-3"/>'), DOTS = PIC('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>');
const STEPS = inside ? [`This page is open inside another app. Tap ${DOTS} or the compass at the edge of the screen, then <b>Open in Safari</b>.`, 'In Safari this page tells you the rest.']
  : ios ? [`Tap <b>Share</b> ${SHARE} next to the address. No such button? Tap ${DOTS} first.`, 'Scroll down and tap <b>Add to Home Screen</b>. Not in the list? Open this page in Safari.', 'Tap <b>Add</b>. Then start Hot Mix from its icon.']
  : ['Open the menu of your browser.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Start Hot Mix from its icon.'];
const MORE = PIC('<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g>'), GET = inside ? [`This page is open inside another app. Tap ${MORE} at the edge of the screen, then <b>Open in Chrome</b> or <b>Open in browser</b>.`, 'In the browser this page gives you the app.']
  : ['If your browser warns about the file, download it anyway.', 'Open it. If the phone asks, allow your browser to install apps.', 'Tap <b>Install</b>, then start Hot Mix from its icon.'];
let page = null;
function how(first, app) {
  if (offer && !first && !app) { offer.prompt(); offer = null; return; } if (page) page.remove(); page = document.createElement('section'); page.id = 'home'; page.className = 'screen'; const what = app ? 'app' : 'icon';
  page.innerHTML = `<div class="sheet plate"><img src="icon-180.png" width="92" height="92" alt=""><h2>Get the ${what}${first ? ' first' : ''}</h2><p>${app ? 'The app fills the whole screen, plays without internet and keeps your cones. Already have it? Do not uninstall, the new one goes right over it.' : 'With an icon on your home screen Hot Mix fills the whole screen, plays without internet and keeps your cones.'}</p>${app && !inside ? '<a class="act up" href="Hot-Mix.apk" download>Download the app<small>Version 2.0, 2.2 MB</small></a>' : ''}<ol>${(app ? GET : STEPS).map((t, i) => `<li><i>${i + 1}</i><span>${t}</span></li>`).join('')}</ol><button class="act">${first ? `Play here instead<small>Cones you earn here do not move to the ${what}</small>` : 'Done'}</button></div>`;
  page.querySelector('button').onclick = () => { if (window.SND) SND.start(); mem.here = 1; keep(); page.remove(); page = null; }; document.body.append(page);
}

// ---- without internet, and new versions: sw.js keeps the files, this offers a new version on the title page. Never in the middle of a job
let news = null, asked = Date.now();
async function box() {
  if (!nav.serviceWorker || !/^https?:$/.test(location.protocol)) return; let go = false; const S = nav.serviceWorker; S.addEventListener('controllerchange', () => { if (go) location.reload(); });
  let reg; try { reg = await S.register('sw.js', { updateViaCache: 'none' }); } catch (e) { return; }      // private window: plays with internet only
  const ready = () => { if (!reg.waiting || !S.controller || news) return; news = document.createElement('button'); news.id = 'news'; news.className = 'plate'; news.innerHTML = 'New version ready<small>Tap to load it. Your cones stay</small>'; news.onclick = () => { go = true; if (reg.waiting) reg.waiting.postMessage('go'); else location.reload(); }; const t = document.querySelector('#title'); t.insertBefore(news, t.lastElementChild); };
  const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed') ready(); }); watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing)); ready();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 36e5) { asked = Date.now(); reg.update().catch(() => {}); } });      // an icon can stay open for days
}
if (icon && nav.storage && nav.storage.persist) nav.storage.persist().catch(() => {});

// ---- the screen stays on while a job is running, up to five minutes after the last touch, like in the Android app
let lock = null, busy = false, touched = 0;
async function awake() {
  const want = !document.hidden && !!window.HM && HM.mode === 'play' && Date.now() - touched < 3e5; if (busy || !nav.wakeLock || want === !!lock) return; busy = true;
  try { if (want) { const l = lock = await nav.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) lock = null; }); } else { const l = lock; lock = null; await l.release(); } } catch (e) { lock = null; } busy = false;      // refused while the battery is low: the phone knows best
}
addEventListener('pointerdown', () => { touched = Date.now(); awake(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', awake); setInterval(awake, 5000);

if ((ios || droid) && !icon && !mem.here) how(true, droid);
const t0 = Date.now(), first = setInterval(() => { if (window.READY || Date.now() - t0 > 25e3) { clearInterval(first); box(); } }, 400);      // the page's own files first, then the copy for later
return { icon, how: touch && !icon ? () => how(false) : null, app: droid && !icon ? () => how(false, true) : null };
})();
