import { cases, rooms } from './cases.js';
import { simulate, bill, position, FPS, W, H } from './world.js';
import { loadArt, painting, clamp } from './paint.js';

const $ = (q) => document.querySelector(q);
const home = $('#home'),
  game = $('#game'),
  modal = $('#modal'),
  panel = $('#panel'),
  canvas = $('#scene');
const draw = painting(canvas);
const paths = {
  play: 'M6 4v16l14-8z',
  pause: 'M8 5v14m8-14v14',
  back: 'M5 5v14M19 5 9 12l10 7z',
  forward: 'M19 5v14M5 5l10 7-10 7z',
  rewind: 'M11 6v12l-9-6zM22 6v12l-9-6z',
  end: 'M2 6v12l9-6zM13 6v12l9-6z',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  fit: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  folder: 'M2 6a2 2 0 012-2h6l2 3h8a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2zM3 10h18',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 010 8M19 5a10 10 0 010 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  question: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 016 0c0 3-3 2-3 5m0 3v.2',
  settings: 'M3 6h4m4 0h10M3 18h4m4 0h10M3 12h10m4 0h4M7 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  left: 'M20 12H4m7-7-7 7 7 7',
  close: 'M5 5l14 14m0-14L5 19',
  eye: 'M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 11-6 0 3 3 0 016 0',
  bulb: 'M9 18h6M10 21h4M9 15C9 12 5 12 5 8a7 7 0 0114 0c0 4-4 4-4 7z',
  home: 'M2 11l10-9 10 9M5 10v11h5v-7h4v7h5V10',
  again: 'M3 4v6h6M4 9a8.6 8.6 0 118 12A9 9 0 013 15',
  check: 'M4 12l5 5L20 6',
};
const icon = (k) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k === 'pause' ? 4 : 1.9) +
  '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const button = (key, title, kind = 'quiet', symbol = '') =>
  '<button class="' +
  kind +
  '" data-do="' +
  key +
  '">' +
  (symbol ? icon(symbol) : '') +
  title +
  '</button>';
const number = (n) => String(n).padStart(2, '0');
const money = (n) => n.toLocaleString('ru-RU') + ' ₽';
const seconds = (n) => n.toFixed(2).replace('.', ',') + ' с';
const row = (text, value, cls = '') =>
  '<div class="between ' + cls + '"><span>' + text + '</span><b>' + value + '</b></div>';
const stars = (n) =>
  '<span class="stars" aria-label="Звёзд из трёх — ' +
  n +
  '">' +
  [1, 2, 3]
    .map(
      (i) =>
        '<svg viewBox="0 0 24 24" class="' +
        (i <= n ? 'earned' : '') +
        '"><path d="M12 1.5l3.05 6.32 7 1.06-5.06 4.93 1.21 7L12 17.5 5.8 20.8 7 13.81 1.95 8.88l7-1.06Z"/></svg>',
    )
    .join('') +
  '</span>';
const key = 'second-before.v1';
let saved = {
  best: {},
  last: 0,
  music: true,
  fx: true,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
};
let canSave = true;
try {
  Object.assign(saved, JSON.parse(localStorage.getItem(key)) || {});
} catch {
  canSave = false;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    canSave = false;
  }
}
const cleared = () => Object.values(saved.best).filter((b) => b.medals > 0).length;
const awards = () => Object.values(saved.best).reduce((a, b) => a + b.medals, 0);
function homeText() {
  const again = cleared() || saved.last;
  $('#start').innerHTML =
    icon('play') + (again ? 'Продолжить · ' + number(saved.last + 1) : 'Начать смену');
  $('#progress').textContent = cleared()
    ? 'Дел закрыто ' + cleared() + ' / 18   ·   Звёзд ' + awards() + ' / 54'
    : '6 комнат   ·   18 дел   ·   1 ход';
  $('[data-do=settings].round').innerHTML = icon(saved.music || saved.fx ? 'sound' : 'mute');
}
homeText();

const music = new Audio('sounds/theme.mp3');
music.loop = true;
music.volume = 0.17;
music.preload = 'none';
let hasGesture = false;
function theme() {
  if (saved.music && hasGesture && !document.hidden) {
    if (music.paused) music.play().catch(() => {});
  } else music.pause();
}
const clips = {};
function sound(name, volume = 0.6) {
  if (!saved.fx || document.hidden || !hasGesture) return;
  const pool = (clips[name] ??= []);
  let a = pool.find((clip) => clip.paused);
  if (!a && pool.length < 3) {
    a = new Audio('sounds/' + name + '.mp3');
    pool.push(a);
  }
  if (!a) return;
  a.volume = volume;
  a.currentTime = 0;
  a.play().catch(() => {});
}
function gesture() {
  hasGesture = true;
  theme();
}
document.addEventListener('pointerdown', gesture, { once: true });
document.addEventListener('keydown', gesture, { once: true });
let noticeTimer;
function notify(msg) {
  const el = $('#notice');
  el.hidden = false;
  el.textContent = msg;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (el.hidden = true), 3200);
}
let overlay = false,
  guest = false,
  stage = null,
  original,
  branch = null,
  mode = 'intake',
  t = 0,
  playing = false,
  rewinding = false,
  comparing = false;
let selected = -1,
  option = -1,
  hover = -1,
  pins = false,
  speed = 1,
  busy = false,
  resume = false,
  ready = 0,
  resultsShown = false;
let camera = { z: 1, x: 0, y: 0 };
const current = () => (branch && !comparing ? branch : original);
function stop() {
  playing = false;
  rewinding = false;
  $('#play').innerHTML = icon('play');
  $('#play').setAttribute('aria-label', 'Смотреть');
}
function start() {
  if (t >= current().seconds) t = 0;
  playing = true;
  rewinding = false;
  $('#play').innerHTML = icon('pause');
  $('#play').setAttribute('aria-label', 'Пауза');
}
function goto(time) {
  t = clamp(Math.round(time * FPS) / FPS, 0, current().seconds);
  updateTime();
  ready = 0;
}
function ribbon() {
  const film = current();
  $('#chapter').textContent = 'Дело ' + number(stage.n + 1) + ' · ' + rooms[stage.room][0];
  $('#caseName').textContent = stage.title;
  $('#before').textContent = money(original.loss);
  $('.now').hidden = !branch;
  if (branch) $('#now').textContent = resultsShown ? money(branch.total) : '…';
  $('#seek').max = film.frames;
  $('#time').dataset.time = '';
  $('#track').style.setProperty('--sec', 100 / film.seconds + '%');
  $('#marks').innerHTML = film.events
    .filter((e) => e.what === 'break' || e.what === 'edit')
    .map(
      (e) =>
        '<i class="' +
        (e.what === 'edit' ? 'teal' : '') +
        '" style="left:' +
        (100 * e.t) / film.seconds +
        '%"></i>',
    )
    .join('');
  $('#label').textContent =
    mode === 'intake'
      ? 'Последствия'
      : overlay
        ? 'Две записи'
        : film.edit
          ? 'После вмешательства'
          : 'Исходная запись';
  $('#pins').hidden = !!branch;
  $('#pins').classList.toggle('on', pins);
  $('#pins').setAttribute('aria-pressed', String(pins));
  updateTime();
}
function updateTime() {
  const film = current(),
    frame = Math.round(t * FPS);
  if ($('#seek').valueAsNumber !== frame) $('#seek').value = frame;
  const time = seconds(frame / FPS);
  if ($('#time').dataset.time !== time) {
    $('#time').dataset.time = time;
    $('#time').innerHTML = time + ' <span>/ ' + film.seconds + ' с</span>';
    $('#seek').setAttribute('aria-valuetext', time);
    $('#track').style.setProperty('--pos', (100 * frame) / film.frames + '%');
    if ($('#editTime')) $('#editTime').textContent = time;
    if (branch && !resultsShown) {
      const loss = branch.failures.reduce((n, e) => n + (e.t <= t ? e.value : 0), 0);
      const fee = branch.edit.time <= t ? branch.cost : 0;
      $('#now').textContent = money(loss + fee);
      if ($('#runningTotal')) $('#runningTotal').textContent = money(loss + fee);
      if ($('#runningDamage')) $('#runningDamage').textContent = money(loss);
    }
  }
}
const hint = () => button('hint', 'Подсказка', 'helpLink', 'bulb');
const ledger = (film) =>
  film.failures
    .map(
      (e) =>
        '<button class="incident" title="За полсекунды до удара" data-do="incident-' +
        Math.max(0, Math.round((e.t - 0.5) * FPS)) +
        '"><small>' +
        seconds(e.t) +
        '</small><span>' +
        stage.items[e.id].name +
        '</span><b>' +
        money(e.value) +
        '</b></button>',
    )
    .join('') || row('Вещи целы', money(0));
function sidebar() {
  ribbon();
  const savedTry = saved.best[stage.n];
  const head = (title, right = hint()) =>
    '<div class="headrow"><h3>' + title + '</h3>' + right + '</div>';
  let html = '';
  if (mode === 'intake') {
    html =
      head('Заявление', '<small>' + rooms[stage.room][2] + '</small>') +
      '<p class="quote">' +
      stage.quote +
      '</p><div class="lines">' +
      ledger(original) +
      row('Ущерб', money(original.loss), 'sum') +
      '</div>' +
      '<div class="tail"><p>' +
      (stage.n === 0
        ? 'Отмотайте время. Можно изменить одну вещь. Сэкономьте больше, чем потратите на ход.'
        : rooms[stage.room][1]) +
      '</p>' +
      button('watch', 'Смотреть запись', 'primary', 'rewind') +
      button('plan', 'Сразу к началу', 'quiet') +
      (savedTry ? button('best', 'Лучший ход · ' + money(savedTry.total), 'quiet') : '') +
      '</div>';
  } else if (mode === 'outcome') {
    const edit = branch.edit,
      a = stage.actions[edit.action],
      o = a.choices[edit.choice];
    html =
      head('Две версии', '<small>' + seconds(edit.time) + '</small>') +
      '<p>' +
      a.name +
      ' · ' +
      o.title +
      '</p>' +
      '<div class="lines">' +
      (resultsShown ? ledger(branch) : row('Ущерб в кадре', '<span id="runningDamage">—</span>')) +
      row('Цена хода', money(branch.cost)) +
      row(
        resultsShown ? 'Итого' : 'Уже потрачено',
        resultsShown ? money(branch.total) : '<span id="runningTotal">—</span>',
        'sum',
      ) +
      '</div>' +
      '<div class="tail"><p>' +
      (overlay
        ? 'Светлым контуром отмечено прежнее положение предметов.'
        : 'Сравнивайте версии на одной и той же секунде.') +
      '</p>' +
      button(
        'overlay',
        overlay ? 'Убрать наложение' : 'Наложить записи',
        overlay ? 'quiet on' : 'quiet',
      ) +
      button('compare', comparing ? 'Вернуть ваш вариант' : 'Показать оригинал', 'quiet', 'eye') +
      button('result', 'Подвести итог', 'primary', 'check') +
      button('retry', 'Переиграть', 'quiet', 'again') +
      '</div>';
  } else if (selected < 0) {
    html =
      head('Один ход') +
      '<p>Поставьте запись на паузу в нужный момент. Выберите предмет в комнате или здесь.</p><div class="actions">' +
      stage.actions
        .map((a, i) =>
          button(
            'pick-' + i,
            '<span class="num">' +
              (i + 1) +
              '</span><span>' +
              a.name +
              '</span><span class="price">' +
              money(a.cost) +
              '</span>',
            'action',
          ),
        )
        .join('') +
      '</div><div class="tail"><div class="between">' +
      stars(3) +
      '<span class="sub">Итог до ' +
      money(stage.par) +
      '</span></div>' +
      (stage.n === 0
        ? '<p>Красные метки на плёнке — поломки. Время можно двигать в обе стороны.</p>'
        : '') +
      button('report', 'К заявлению', 'quiet', 'folder') +
      '</div>';
  } else {
    const action = stage.actions[selected];
    html =
      '<div class="headrow">' +
      button('cancel', 'Назад', 'helpLink', 'left') +
      hint() +
      '</div><h3>' +
      action.name +
      '</h3>' +
      '<p>Момент хода · <span id="editTime">' +
      seconds(t) +
      '</span><br>Передвиньте ползунок, чтобы выбрать другую секунду.</p>' +
      '<div class="actions">' +
      action.choices
        .map((o, i) =>
          button(
            'option-' + i,
            '<span>' +
              o.title +
              '</span><span class="price">' +
              money(o.cost ?? action.cost) +
              '</span>',
            'option' + (option === i ? ' on' : ''),
          ),
        )
        .join('') +
      '</div><div class="tail">' +
      (action.choices[0].op === 'kick'
        ? '<p>Толчок действует на свободный предмет в движении.</p>'
        : '') +
      '<button data-do="apply" class="primary" ' +
      (option < 0 ? 'disabled' : '') +
      '>' +
      icon('check') +
      'Вмешаться</button></div>';
  }
  panel.innerHTML = '<div class="content">' + html + '</div>';
  $('#time').dataset.time = '';
  updateTime();
}
let slot = 0;
async function enter(n, fromLink = false) {
  guest = fromLink;
  overlay = false;
  const id = ++slot;
  stop();
  dismiss(false);
  home.hidden = true;
  game.hidden = false;
  busy = true;
  $('#loading').hidden = false;
  panel.innerHTML = '';
  $('#caseName').textContent = cases[n].title;
  camera = { x: 0, y: 0, z: 1 };
  selected = option = hover = -1;
  comparing = false;
  branch = null;
  mode = 'intake';
  pins = false;
  stage = cases[n];
  try {
    await Promise.all([stage.room, 6, 8, 9].map(loadArt));
  } catch {
    if (slot !== id) return;
    busy = false;
    goHome();
    notify('Не удалось открыть иллюстрации. Обновите страницу.');
    return;
  }
  if (slot !== id) return;
  original = simulate(stage);
  t = original.seconds;
  if (!guest) {
    saved.last = n;
    save();
  }
  sidebar();
  busy = false;
  $('#loading').hidden = true;
  ready = 0;
  window.scrollTo(0, 0);
  sound('stamp', 0.52);
}
function goHome() {
  slot++;
  stop();
  dismiss(false);
  stage = null;
  homeText();
  home.hidden = false;
  game.hidden = true;
  busy = false;
  window.scrollTo(0, 0);
}
function plan(time = 0) {
  overlay = false;
  if (guest) {
    guest = false;
    saved.last = stage.n;
    save();
  }
  stop();
  goto(time);
  mode = 'plan';
  branch = null;
  comparing = false;
  selected = option = hover = -1;
  pins = true;
  sidebar();
}
function watch() {
  plan(original.seconds);
  pins = false;
  rewinding = true;
  if (!saved.motion) {
    t = 0;
    start();
  } else sound('rewind', 0.46);
  ribbon();
}
function pick(i) {
  if (branch || !stage.actions[i]) return;
  stop();
  if (mode === 'intake' || t >= original.seconds) plan(0);
  mode = 'plan';
  pins = true;
  selected = i;
  hover = -1;
  option = stage.actions[i].choices.length === 1 ? 0 : -1;
  sidebar();
}
function intervene(edit) {
  stop();
  const film = simulate(stage, edit);
  if (film.invalid) {
    notify(film.invalid);
    return;
  }
  branch = film;
  comparing = false;
  overlay = false;
  mode = 'outcome';
  resultsShown = false;
  selected = hover = option = -1;
  goto(edit.time - 0.85);
  sidebar();
  sound('rewind', 0.36);
  start();
}
function apply() {
  if (selected < 0 || option < 0) return;
  intervene({ action: selected, choice: option, time: Math.round(t * FPS) / FPS });
}
function retry() {
  dismiss(false);
  const edit = branch?.edit;
  plan(edit?.time ?? 0);
  if (edit) {
    pick(edit.action);
    option = edit.choice;
    sidebar();
  }
}
function transport(action) {
  if (mode === 'intake') {
    if (action === 'play') {
      watch();
      return;
    }
    plan(action === 'stepBack' ? original.seconds : 0);
  }
  if (action === 'play') {
    if (playing || rewinding) stop();
    else start();
    return;
  }
  stop();
  if (action === 'rewind') {
    sound('rewind', 0.35);
    goto(0);
  }
  if (action === 'stepBack') goto(t - 1 / FPS);
  if (action === 'step') goto(t + 1 / FPS);
  if (action === 'end') {
    goto(current().seconds);
    if (branch && !comparing) result();
  }
}
$('#seek').addEventListener('input', (e) => {
  if (busy) return;
  const value = e.target.valueAsNumber;
  if (mode === 'intake') plan();
  stop();
  goto(value / FPS);
});
panel.addEventListener('pointerover', (e) => {
  const item = e.target.closest('.action');
  if (item && e.pointerType !== 'touch') hover = Number(item.dataset.do.split('-')[1]);
});
panel.addEventListener('pointerout', (e) => {
  if (e.target.closest('.action')) hover = -1;
});

function dismiss(restore = true) {
  if (!modal.open) return;
  modal.close();
  if (restore && resume) start();
  resume = false;
}
function show(content, cls = '') {
  if (!modal.open) {
    resume = playing;
    stop();
  }
  modal.className = cls;
  modal.innerHTML =
    '<button data-do="close" class="plain close" aria-label="Закрыть">' +
    icon('close') +
    '</button>' +
    content;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  dismiss();
});
modal.addEventListener('click', (e) => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss();
});
function archive() {
  show(
    '<small>Бюро страховых случаев</small><h2>Архив дел</h2><div class="between"><p>Закрыто ' +
      cleared() +
      ' из 18 · ' +
      awards() +
      ' из 54 звёзд</p>' +
      button('home', 'В меню', 'quiet', 'home') +
      '</div><div class="rooms">' +
      rooms
        .map(
          ([title, desc, clock], i) =>
            '<section class="room"><h3 style="background-image:linear-gradient(transparent,#001b1ecc),url(art/' +
            i +
            '.webp)">' +
            title +
            '<small>' +
            clock +
            '</small></h3>' +
            cases
              .slice(i * 3, i * 3 + 3)
              .map((s) =>
                button(
                  'case-' + s.n,
                  '<small>' +
                    number(s.n + 1) +
                    '</small><span>' +
                    s.title +
                    '</span>' +
                    stars(saved.best[s.n]?.medals ?? 0),
                  stage === s ? 'current' : '',
                ),
              )
              .join('') +
            '</section>',
        )
        .join('') +
      '</div>' +
      (cleared() === 18
        ? '<div class="stack">' + button('final', 'Закрыть смену', 'primary') + '</div>'
        : ''),
    'archive',
  );
}
function help() {
  show(
    '<small>Карманная инструкция</small><h2>Как играть</h2>' +
      '<p><b>1. Изучите аварию.</b> Красные метки показывают моменты поломок. Остановите запись, потяните ползунок, смените скорость. Колесо мыши или два пальца приближают комнату.</p>' +
      '<p><b>2. Измените одну вещь.</b> Выберите предмет на экране или в списке. Подберите действие и секунду. До подтверждения можно менять всё сколько угодно.</p>' +
      '<p><b>3. Проверьте последствия.</b> К новой сумме ущерба прибавится цена хода. Снизьте общую сумму, чтобы закрыть дело. Чем больше экономия, тем больше звёзд.</p>' +
      '<p class="note">Пробел — пауза. Стрелки — по кадру, с Shift — по полсекунды. Цифры 1–4 выбирают предмет. Esc возвращает на шаг назад.</p>' +
      '<div class="stack">' +
      button('close', 'Понятно', 'primary') +
      '</div>',
  );
}
function settings() {
  const toggles = [
    ['music', 'Музыка'],
    ['fx', 'Звуковые эффекты'],
    ['motion', 'Анимация фона'],
  ];
  show(
    '<small>Бюро страховых случаев</small><h2>Настройки</h2><div class="stack">' +
      toggles
        .map(([key, label]) =>
          button(
            'set-' + key,
            '<span>' + label + '</span><span class="price">' + (saved[key] ? 'Вкл' : 'Выкл') + '</span>',
            'option' + (saved[key] ? ' on' : ''),
          ),
        )
        .join('') +
      button('help', 'Как играть', 'quiet', 'question') +
      button('close', 'Готово', 'primary') +
      '</div>' +
      '<p class="note">' +
      (canSave
        ? 'Лучшие ходы сохраняются в этом браузере.'
        : 'Браузер блокирует сохранение. Рекорды останутся до закрытия страницы.') +
      '</p>',
  );
}
function result() {
  stop();
  if (!branch) return;
  const { medals, gain } = bill(stage, original, branch),
    old = saved.best[stage.n];
  const improved = !guest && medals && (!old || branch.total < old.total);
  if (improved) {
    saved.best[stage.n] = { total: branch.total, gain, medals, edit: branch.edit };
    save();
  }
  resultsShown = true;
  sidebar();
  sound(medals ? 'bell' : 'stamp', 0.53);
  const end = cleared() === 18;
  show(
    '<div class="hero"><small>Дело ' +
      number(stage.n + 1) +
      ' · ' +
      stage.title +
      '</small><h2>' +
      (medals ? 'Дело закрыто' : gain < 0 ? 'Ущерб вырос' : 'Без экономии') +
      '</h2>' +
      stars(medals) +
      '<div class="saving">' +
      (gain >= 0 ? 'Сэкономлено ' : 'Перерасход ') +
      money(Math.abs(gain)) +
      '</div></div>' +
      '<div class="lines">' +
      row('Первоначальный ущерб', money(original.loss)) +
      row('Новый ущерб', money(branch.loss)) +
      row('Цена хода', money(branch.cost)) +
      row('Итого', money(branch.total), 'sum') +
      '</div>' +
      '<p>' +
      (medals
        ? stage.answer
        : 'Вернитесь к исходной записи. Попробуйте выбрать другой момент или изменить ход.') +
      '</p>' +
      '<p class="note">' +
      (medals === 3
        ? 'Максимальная оценка.'
        : 'Три звезды за итог до ' + money(stage.par) + ' включительно.') +
      ' ' +
      (improved ? 'Лучший ход сохранён.' : '') +
      '</p>' +
      '<div class="stack">' +
      (guest
        ? button('own', 'Решить самому', 'primary')
        : medals
          ? button(end ? 'final' : 'next', end ? 'Закрыть смену' : 'Следующее дело', 'primary', 'arrow')
          : '') +
      '<div class="row">' +
      (guest ? '' : button('retry', 'Ещё раз', medals ? 'quiet' : 'primary', 'again')) +
      button('replay', 'Повтор', 'quiet', 'play') +
      '</div>' +
      (location.protocol.startsWith('http')
        ? button('share', 'Скопировать ссылку на повтор', 'quiet')
        : '') +
      button('archive', 'Архив дел', 'quiet', 'folder') +
      '</div>',
  );
}
async function copyReplay() {
  const { time, action, choice } = branch.edit;
  const url =
    location.href.split('#')[0] +
    '#replay/' +
    [stage.n + 1, action + 1, choice + 1, Math.round(time * FPS)].join('/');
  const el = $('[data-do=share]');
  try {
    await navigator.clipboard.writeText(url);
    el.textContent = 'Ссылка скопирована';
  } catch {
    el.outerHTML = '<input aria-label="Ссылка на повтор" readonly value="' + url + '">';
    modal.querySelector('input').select();
  }
}
async function replayLink() {
  const m = location.hash.match(/^#replay\/(\d{1,2})\/(\d)\/(\d)\/(\d{1,3})$/);
  if (!m) return;
  const [n, a, c, tick] = m.slice(1).map(Number);
  const s = cases[n - 1];
  if (!s?.actions[a - 1]?.choices[c - 1] || tick >= s.duration * FPS) return;
  await enter(n - 1, true);
  if (stage !== s) return;
  // The link contains no saved score or recording. Recompute the run locally.
  intervene({ action: a - 1, choice: c - 1, time: tick / FPS });
  stop();
  goto(0);
  if (!branch) return;
  show(
    '<small>Повтор · Дело ' +
      number(n) +
      '</small><h2>' +
      s.title +
      '</h2><p>Кто-то изменил прошлое в отеле. Посмотрите, к чему привёл этот ход, или попробуйте своё решение.</p><div class="stack">' +
      button('replay', 'Смотреть повтор', 'primary', 'play') +
      button('own', 'Решить самому', 'quiet') +
      '</div>',
  );
}
function ending() {
  const sum = Object.values(saved.best).reduce((a, b) => a + b.gain, 0);
  show(
    '<div class="hero"><img src="watch.svg" width="72" alt=""><h2>Смена окончена</h2><div class="saving">Отель сэкономил ' +
      money(sum) +
      '</div><p>18 дел · ' +
      awards() +
      ' из 54 звёзд</p></div>' +
      '<p>Постояльцы успели к ужину. На столе у портье осталась одна записка.</p><p>«Прошу застраховать бубенчик. Особенно от путешествий во времени». Подпись — отпечаток лапы.</p>' +
      '<div class="stack">' +
      button('archive', 'Посмотреть лучшие ходы', 'primary', 'folder') +
      button('home', 'На обложку', 'quiet', 'home') +
      '</div>',
  );
}
function nextCase() {
  for (let i = 1; i <= cases.length; i++) {
    const j = (stage.n + i) % cases.length;
    if (!saved.best[j]) {
      enter(j);
      return;
    }
  }
  ending();
}
function handle(command) {
  if (busy) return;
  const [cmd, arg] = command.split('-'),
    n = Number(arg);
  if (!['play', 'step', 'stepBack', 'watch', 'rewind', 'apply', 'result', 'end'].includes(cmd))
    sound('click', 0.33);
  switch (cmd) {
    case 'close':
      dismiss();
      break;
    case 'start':
      enter(saved.last);
      break;
    case 'case':
      enter(n);
      break;
    case 'home':
      goHome();
      break;
    case 'archive':
      archive();
      break;
    case 'settings':
      settings();
      break;
    case 'help':
      help();
      break;
    case 'set':
      saved[arg] = !saved[arg];
      save();
      theme();
      homeText();
      settings();
      break;
    case 'watch':
      watch();
      break;
    case 'incident':
      if (branch) {
        stop();
        comparing = false;
        goto(n / FPS);
        sidebar();
      } else plan(n / FPS);
      break;
    case 'share':
      copyReplay();
      break;
    case 'best':
      intervene(saved.best[stage.n].edit);
      break;
    case 'plan':
      plan();
      break;
    case 'speed':
      speed = { 1: 0.5, 0.5: 0.25, 0.25: 2, 2: 1 }[speed];
      $('#speed').textContent = String(speed).replace('.', ',') + '×';
      break;
    case 'play':
    case 'stepBack':
    case 'rewind':
    case 'step':
    case 'end':
      transport(cmd);
      break;
    case 'pins':
      if (mode === 'intake') plan();
      else {
        pins = !pins;
        ribbon();
      }
      break;
    case 'pick':
      pick(n);
      break;
    case 'option':
      stop();
      option = n;
      sidebar();
      break;
    case 'apply':
      apply();
      break;
    case 'cancel':
      selected = option = hover = -1;
      sidebar();
      break;
    case 'hint':
      show(
        '<small>Из записной книжки</small><h2>' +
          stage.title +
          '</h2><p>' +
          stage.hint +
          '</p><div class="stack">' +
          button('close', 'Вернуться к делу', 'primary') +
          '</div>',
      );
      break;
    case 'report':
      stop();
      selected = option = hover = -1;
      pins = false;
      mode = 'intake';
      goto(original.seconds);
      sidebar();
      break;
    case 'compare':
      stop();
      overlay = false;
      comparing = !comparing;
      sidebar();
      break;
    case 'overlay':
      overlay = !overlay;
      comparing = false;
      sidebar();
      break;
    case 'retry':
      retry();
      break;
    case 'own':
      dismiss(false);
      plan();
      break;
    case 'result':
      result();
      break;
    case 'replay':
      dismiss(false);
      comparing = false;
      overlay = false;
      t = 0;
      sidebar();
      start();
      break;
    case 'next':
      nextCase();
      break;
    case 'final':
      ending();
      break;
    case 'zoomFit':
      camera = { z: 1, x: 0, y: 0 };
      break;
    case 'zoomOut':
      zoom(camera.z / 1.48);
      break;
    case 'zoomIn':
      zoom(camera.z * 1.48);
      break;
  }
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-do]');
  if (button && !button.disabled) handle(button.dataset.do);
});
window.addEventListener('keydown', (e) => {
  if (modal.open || !stage || busy || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key;
  if (k === 'Escape') {
    handle(selected >= 0 ? 'cancel' : 'archive');
    return;
  }
  if (e.target?.matches('button:focus-visible') && e.code === 'Space' && e.target.dataset.do !== 'play')
    return;
  if (e.code === 'Space') handle('play');
  else if (k === 'ArrowLeft' || k === 'ArrowRight') {
    if (mode === 'intake') plan(t);
    stop();
    goto(t + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.5 : 1 / FPS));
  } else if (k === 'Home' || k === 'End') handle(k === 'Home' ? 'rewind' : 'end');
  else if (/^[1-4]$/.test(k)) pick(Number(k) - 1);
  else return;
  e.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  theme();
  if (document.hidden) stop();
});
function fit() {
  camera.x = clamp(camera.x, 0, W - W / camera.z);
  camera.y = clamp(camera.y, 0, H - H / camera.z);
}
function zoom(z, p = { x: W / 2, y: H / 2 }) {
  const old = camera.z;
  camera.z = clamp(z, 1, 3.8);
  camera.x += p.x * (1 / old - 1 / camera.z);
  camera.y += p.y * (1 / old - 1 / camera.z);
  fit();
}
function coords(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}
function hit(p) {
  if (branch || busy || !stage) return -1;
  const x = p.x / camera.z + camera.x,
    y = p.y / camera.z + camera.y;
  let dist = Infinity,
    index = -1;
  for (const [i, act] of stage.actions.entries()) {
    const d = stage.items[act.item],
      b = position(current(), d.id, t);
    if (!b.visible) continue;
    const dx = x - b.x,
      dy = y - b.y,
      factor = clamp(760 / (canvas.clientWidth * camera.z), 1, 1.96);
    const score = Math.min(
      Math.hypot(
        (dx * Math.cos(b.a) + dy * Math.sin(b.a)) / (d.w * 0.52 + 17),
        (dy * Math.cos(b.a) - dx * Math.sin(b.a)) / (d.h * 0.54 + 20),
      ),
      Math.hypot(
        dx,
        y - clamp(b.y - (d.pin && d.kind === 'lever' ? 35 : d.h / 2) - 32 * factor, 28, H - 25),
      ) /
        (43 * factor),
    );
    if (score < 1.09 && score < dist) {
      index = i;
      dist = score;
    }
  }
  return index;
}
canvas.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      zoom(camera.z * Math.exp(-e.deltaY * 0.0019), coords(e));
    }
  },
  { passive: false },
);
const pointers = new Map();
let moved = false,
  origin;
const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
canvas.addEventListener('pointerdown', (e) => {
  const p = coords(e);
  pointers.set(e.pointerId, p);
  moved = pointers.size > 1;
  origin = p;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const p = coords(e),
    old = pointers.get(e.pointerId);
  if (!old) {
    hover = hit(p);
    canvas.style.cursor = hover >= 0 ? 'pointer' : camera.z > 1 ? 'grab' : 'default';
    return;
  }
  if (gap(p, origin) > 10) moved = true;
  if (pointers.size === 2) {
    const other = [...pointers.values()].find((v) => v !== old);
    zoom((camera.z * gap(p, other)) / Math.max(1, gap(old, other)), {
      x: (p.x + other.x) / 2,
      y: (p.y + other.y) / 2,
    });
  } else if (moved) {
    camera.x += (old.x - p.x) / camera.z;
    camera.y += (old.y - p.y) / camera.z;
    fit();
  }
  pointers.set(e.pointerId, p);
});
canvas.addEventListener('pointerup', (e) => {
  const p = coords(e);
  pointers.delete(e.pointerId);
  if (!moved && !pointers.size) {
    const i = hit(p);
    if (i >= 0) pick(i);
    else if (!busy) transport('play');
  }
});
canvas.addEventListener('pointercancel', (e) => {
  pointers.delete(e.pointerId);
  moved = true;
});
canvas.addEventListener('pointerleave', () => (hover = -1));

let ambient = 0,
  last = 0;
function animate(stamp) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.09, (stamp - last) / 1000);
  last = stamp;
  if (!stage || busy || document.hidden || (modal.open && ready)) return;
  if (saved.motion) ambient += dt;
  const film = current(),
    prev = t;
  if (rewinding) {
    t = Math.max(0, t - dt * 9);
    if (!t) {
      rewinding = false;
      start();
    }
  } else if (playing) {
    t = Math.min(t + dt * speed, film.seconds);
    let hit = false;
    for (const e of film.events) {
      if (e.t > t || e.t < prev || (e.t === prev && prev > 0)) continue;
      if (e.what === 'break') sound('break', 0.63);
      else if (e.what === 'edit') sound('stamp', 0.43);
      else if (e.what === 'soft' || e.what === 'spring') sound('whoosh', 0.27);
      else if (e.what === 'hit' && !hit) {
        sound('hit', Math.min(0.5, e.speed / 1150));
        hit = true;
      } else if (e.what === 'close' || e.what === 'release') sound('click', 0.23);
    }
    if (t >= film.seconds) {
      stop();
      if (branch && !comparing && !resultsShown) result();
    }
  }
  if (!playing && !rewinding && ready && stamp - ready < 1000 / 30) return;
  ready = stamp;
  updateTime();
  draw({
    stage,
    film,
    t,
    ambient,
    selected,
    option,
    hover,
    pins,
    camera,
    underlay: overlay ? original : null,
  });
}
requestAnimationFrame(animate);
window.addEventListener('hashchange', replayLink);
replayLink();
