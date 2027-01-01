/* 박준원 다락방 — 순원용 통독 체크. 기록은 이 기기(localStorage)에만 저장 */
(function () {
  'use strict';

  // ───────────── 성경 66권 장 수 (기록 저장 순서이기도 하므로 바꾸지 말 것)
  const BOOKS = '창세기50 출애굽기40 레위기27 민수기36 신명기34 여호수아24 사사기21 룻기4 사무엘상31 사무엘하24 열왕기상22 열왕기하25 역대상29 역대하36 에스라10 느헤미야13 에스더10 욥기42 시편150 잠언31 전도서12 아가8 이사야66 예레미야52 예레미야애가5 에스겔48 다니엘12 호세아14 요엘3 아모스9 오바댜1 요나4 미가7 나훔3 하박국3 스바냐3 학개2 스가랴14 말라기4 마태복음28 마가복음16 누가복음24 요한복음21 사도행전28 로마서16 고린도전서16 고린도후서13 갈라디아서6 에베소서6 빌립보서4 골로새서4 데살로니가전서5 데살로니가후서3 디모데전서6 디모데후서4 디도서3 빌레몬서1 히브리서13 야고보서5 베드로전서5 베드로후서3 요한일서5 요한이서1 요한삼서1 유다서1 요한계시록22'
    .split(' ').map(s => { const m = /^(\D+)(\d+)$/.exec(s); return { name: m[1], n: +m[2] }; });
  let TOTAL = 0;
  const BOOK = {};
  BOOKS.forEach(b => { b.start = TOTAL; TOTAL += b.n; BOOK[b.name] = b; });
  const unit = name => name === '시편' ? '편' : '장';

  const ABBR = '창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계'.split(' ');
  BOOKS.forEach((b, i) => { b.abbr = ABBR[i]; });

  // ───────────── 날짜
  const DOW = '일월화수목금토';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s);
  const addDay = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const ko = s => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; };
  const short = s => { const d = parse(s); return `${d.getMonth() + 1}.${d.getDate()}`; };
  let today = ymd(new Date());

  // ───────────── 통독 분량: 관리자가 등록한 [책, 장, 기간]을 일요일을 뺀 날짜에 나눔
  const CFG = window.SITE_CONFIG || {};
  function split(from, to, start, end) { // → [[날짜, 첫 장, 끝 장], …]
    const dates = [];
    for (let d = start; d <= end && dates.length < 400; d = addDay(d, 1)) if (parse(d).getDay()) dates.push(d);
    const n = to - from + 1, D = dates.length, out = [];
    if (!D) return out;
    if (n <= D) for (let i = 0; i < n; i++) out.push([dates[i], from + i, from + i]); // 장이 적으면 하루 한 장씩, 일찍 끝남
    else for (let i = 0; i < D; i++) out.push([dates[i], from + Math.floor(i * n / D), from + Math.floor((i + 1) * n / D) - 1]);
    return out;
  }
  function part(b, from, to) {
    const chs = [];
    for (let c = from; c <= to; c++) chs.push({ id: b.start + c - 1, c });
    const r = from === to ? from : from + '-' + to;
    return { book: b.name, chs, label: `${b.name} ${r}${unit(b.name)}`, r, abbr: b.abbr };
  }
  const readingOk = r => BOOK[r['책']] && isDate(r['시작일']) && isDate(r['종료일']) && +r['시작장'] >= 1 && +r['끝장'] >= +r['시작장'] && +r['끝장'] <= BOOK[r['책']].n;
  let DAYS = [], BY = {};
  function buildDays() {
    BY = {};
    const regs = pub['순원통독'].filter(readingOk).sort((a, b) => a['시작일'].localeCompare(b['시작일']));
    const add = (date, p) => (BY[date] = BY[date] || { date, parts: [] }).parts.push(p);
    regs.forEach(r => split(+r['시작장'], +r['끝장'], r['시작일'], r['종료일']).forEach(([d, a, z]) => add(d, part(BOOK[r['책']], a, z))));
    DAYS = Object.values(BY).sort((a, b) => a.date.localeCompare(b.date));
    DAYS.forEach(d => { d.ids = [...new Set(d.parts.flatMap(p => p.chs.map(c => c.id)))]; d.label = d.parts.map(p => p.label).join(', '); });
  }

  // ───────────── 순원용 시트 (읽기는 누구나, 쓰기는 관리자)
  const PREVIEW = !CFG.API_URL || /[?&]preview=1/.test(location.search);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} } };
  const CACHE = PREVIEW ? 'dr_preview_v1' : 'dr_public_v1';
  let pub = { '순원통독': [], '순원일정': [] }, loaded = false, token = store.get('dr_admin') || '';
  function setPub(data) { pub = { '순원통독': data['순원통독'] || [], '순원일정': (data['순원일정'] || []).filter(e => isDate(e['날짜'])) }; buildDays(); }
  async function post(body) {
    if (PREVIEW) return mock(body);
    const r = await fetch(CFG.API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token }, body)) });
    return r.json();
  }
  async function refresh() {
    if (PREVIEW) { loaded = true; return; }
    try {
      const r = await (await fetch(CFG.API_URL + '?action=public', { redirect: 'follow' })).json();
      if (!r.ok) throw new Error(r.error);
      loaded = true;
      const s = JSON.stringify(r.data);
      if (s !== store.get(CACHE) || !DAYS.length) { store.set(CACHE, s); setPub(r.data); }
      render();
    } catch (_) { if (!loaded) { loaded = true; render(); toast('일정을 새로 불러오지 못했어요'); } }
  }
  // 미리보기: 예시 데이터를 이 기기에만 저장
  function sample() {
    const m = today.slice(0, 7), y = +m.slice(0, 4), mo = +m.slice(5), nx = ymd(new Date(y, mo, 1)).slice(0, 7), nn = ymd(new Date(y, mo + 1, 1));
    const R = (id, b, s, e) => ({ id, '책': b, '시작장': '1', '끝장': String(BOOK[b].n), '시작일': s, '종료일': e });
    const first = m + '-01', E = (id, d, e, t1, t2, t, p) => ({ id, '날짜': d, '종료일': e, '시작': t1, '종료': t2, '제목': t, '장소': p, '메모': '' });
    return { '순원통독': [R('r0', '빌립보서', addDay(first, -5), addDay(first, -1)), R('r1', '마가복음', first, addDay(nx + '-01', -1)), R('r2', '로마서', nx + '-01', addDay(nn, -1))],
      '순원일정': [E('e1', addDay(today, 1), '', '19:30', '21:30', '순모임 (예시)', '교회 2층'), E('e2', addDay(today, 14), addDay(today, 15), '', '', '겨울 수련회 (예시)', '수양관')] };
  }
  async function mock(b) {
    if (b.action === 'adminLogin') return { ok: true, token: 'preview' };
    const list = pub[b.sheet], i = list.findIndex(r => r.id === (b.id || b.row.id));
    if (b.action === 'delete') list.splice(i, 1);
    else if (i < 0) list.push(Object.assign(b.row, { id: 'm' + Date.now() })); else Object.assign(list[i], b.row);
    store.set(CACHE, JSON.stringify(pub)); setPub(pub);
    return { ok: true };
  }

  // ───────────── 기록: 장마다 1비트 → 짧은 글자(기록 코드). 저장과 옮기기에 같은 형식을 씀
  const KEY = 'dr_tongdok_v1';
  let read = new Set(), canSave = true;
  function encode(set) {
    const bytes = new Uint8Array(Math.ceil(TOTAL / 8) + 1);
    set.forEach(i => { bytes[i >> 3] |= 1 << (i & 7); });
    const last = bytes.length - 1;
    for (let i = 0; i < last; i++) bytes[last] = (bytes[last] * 31 + bytes[i] + 7) & 255; // 잘못 붙여넣은 코드 걸러내기
    return 'DR1-' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }
  function decode(code) {
    try {
      const s = code.replace(/\s/g, '');
      if (!s.startsWith('DR1-')) return null;
      const bin = atob(s.slice(4).replace(/-/g, '+').replace(/_/g, '/'));
      const set = new Set();
      for (let i = 0; i < TOTAL; i++) if (bin.charCodeAt(i >> 3) >> (i & 7) & 1) set.add(i);
      return encode(set) === s ? set : null;
    } catch (_) { return null; }
  }
  function load() {
    try {
      localStorage.setItem(KEY + '_test', '1'); localStorage.removeItem(KEY + '_test'); // 저장이 막힌 브라우저인지 확인
      const s = localStorage.getItem(KEY); read = (s && decode(s)) || new Set();
    } catch (_) { canSave = false; }
  }
  function save() {
    try { localStorage.setItem(KEY, encode(read)); canSave = true; } catch (_) { canSave = false; }
  }

  // ───────────── 화면 도구
  const ICON = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    pin: '<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>',
    right: '<path d="M9.5 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pen: '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z"/><path d="M12 6.5v13"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    down: '<path d="M6 9.5l6 6 6-6"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h1"/>',
    move: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const bubble = (n, tone) => `<span class="bubble ${tone || ''}">${ic(n)}</span>`;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const BOX = `<span class="box">${ic('tick')}</span>`;
  const main = document.getElementById('main');
  const count = ids => ids.reduce((n, i) => n + read.has(i), 0);
  const isDone = d => d.ids.every(i => read.has(i));

  // 읽은 만큼 차오르는 무화과 (ratio 0~1)
  function figFill(ratio, id) {
    const y = 60 - 52 * ratio;
    return `<svg class="figfill" viewBox="6 2 52 60" aria-hidden="true">
      <clipPath id="${id}"><path d="M32 8c2 6 4 8 10 12 8 6 12 14 12 22 0 12-10 18-22 18S10 54 10 42c0-8 4-16 12-22 6-4 8-6 10-12z"/></clipPath>
      <g clip-path="url(#${id})"><rect x="8" y="6" width="48" height="56" fill="#F1E3EE"/>
      <rect class="lvl" x="8" y="${y}" width="48" height="56" fill="#E39AA6"/></g>
      <path d="M32 8c2 6 4 8 10 12 8 6 12 14 12 22 0 12-10 18-22 18S10 54 10 42c0-8 4-16 12-22 6-4 8-6 10-12z" fill="none" stroke="#5E2B54" stroke-width="3"/>
      <g fill="#5E2B54"><circle cx="26" cy="35" r="1.5"/><circle cx="38" cy="35" r="1.5"/><circle cx="32" cy="41" r="1.5"/><circle cx="25" cy="46" r="1.5"/><circle cx="39" cy="46" r="1.5"/><circle cx="32" cy="30" r="1.5"/><circle cx="32" cy="51" r="1.5"/></g>
      <path d="M32 9c-3-4-8-5-12-3 3 1 5 3 7 6" fill="#8DB07E"/></svg>`;
  }

  let toastTimer, undoFn;
  const toastEl = document.getElementById('toast');
  function toast(msg, undo) {
    toastEl.firstElementChild.textContent = msg;
    undoFn = undo;
    toastEl.lastElementChild.classList.toggle('hidden', !undo);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), undo ? 6000 : 2600);
  }
  const hideToast = () => toastEl.classList.remove('show');
  toastEl.lastElementChild.onclick = () => { hideToast(); if (undoFn) undoFn(); };

  // 여러 장을 한꺼번에 바꾸고, 되돌리기 제공
  function setMany(ids, on, msg) {
    const before = new Set(read);
    ids.forEach(i => on ? read.add(i) : read.delete(i));
    save(); render();
    if (msg) toast(msg, () => { read = before; save(); render(); });
  }

  // ───────────── 화면
  let tab = 'home', month = today.slice(0, 7), picked = today, more = 5, just = null, askReset = false;
  const opened = new Set();  // 펼친 날
  const cleared = new Set(); // 이번에 지운 밀린 날 (줄 그어진 채로 잠시 남겨 둠)

  function chapterBtn(book, ch, rowStyle) {
    const on = read.has(ch.id);
    const cls = [on && 'on', just === ch.id && 'just'].filter(Boolean).join(' ');
    const name = `${book} ${ch.c}${unit(book)}`;
    return `<button type="button" role="checkbox" aria-checked="${on}" aria-label="${name}" class="${cls}" data-ch="${ch.id}">${rowStyle ? `${BOX}<span class="strike">${name}</span>` : ch.c}</button>`;
  }

  function dayRow(d) {
    const n = count(d.ids), done = n === d.ids.length, open = opened.has(d.date);
    return `<div class="dayrow ${done ? 'on' : ''} ${just === d.date ? 'just' : ''}">
      <div class="line">
        <button type="button" class="tick ${done ? 'on' : ''}" role="checkbox" aria-checked="${done ? true : n ? 'mixed' : false}" aria-label="${d.label} 전체" data-day="${d.date}"><span class="box ${n && !done ? 'half' : ''}">${ic('tick')}</span></button>
        <button type="button" class="open" aria-expanded="${open}" data-open="${d.date}">
          <span class="what"><span class="when">${ko(d.date)}</span><span class="strike">${d.label}</span></span>
          ${n && !done ? `<span class="tag">${n}/${d.ids.length}</span>` : ''}${ic('down')}
        </button>
      </div>
      ${open ? `<div class="chs">${d.parts.map(p => `<p>${p.book}</p><div>${p.chs.map(c => chapterBtn(p.book, c)).join('')}</div>`).join('')}</div>` : ''}
    </div>`;
  }

  // 하루 분량을 장별 할 일로
  function readingCard(date) {
    const d = BY[date], name = date === today ? '오늘 통독' : ko(date) + ' 통독';
    if (!d) {
      const next = DAYS.find(x => x.date > date);
      const head = !loaded && !DAYS.length ? ['불러오는 중이에요', '']
        : !parse(date).getDay() && DAYS.length ? ['주일은 통독을 쉬어요', next ? `다음 분량은 ${next.label}` : '']
        : [DAYS.length ? '읽을 분량이 없는 날이에요' : '아직 등록된 통독이 없어요', next ? `다음 분량은 ${short(next.date)} ${next.label}` : ''];
      return `<div class="card today"><div class="hero"><div class="txt"><div class="day">${name}</div><div class="range">${head[0]}</div><div class="cnt">${head[1]}</div></div>${figFill(0, 'f1')}</div></div>`;
    }
    const n = count(d.ids), all = d.ids.length, done = n === all, u = d.parts.every(p => p.book === '시편') ? '편' : '장';
    return `<div class="card today">
      <div class="hero"><div class="txt"><div class="day">${name}</div><div class="range">${d.label}</div><div class="cnt">${all}${u} 중 ${n}${u} 읽음</div></div>${figFill(n / all, 'f1')}</div>
      <div class="todo ${all > 6 ? 'two' : ''}">${d.parts.map(p => p.chs.map(c => chapterBtn(p.book, c, true)).join('')).join('')}</div>
      ${done ? `<div class="done-msg">${ic('tick')}이날 분량을 다 읽었어요</div>` : all > 1 ? `<button type="button" class="all" data-all="${date}">${ic('tick')}이날 분량 모두 체크</button>` : ''}
    </div>`;
  }

  // 일정
  const endOf = e => isDate(e['종료일']) && e['종료일'] > e['날짜'] ? e['종료일'] : e['날짜'];
  const eventsIn = (a, z) => pub['순원일정'].filter(e => e['날짜'] <= z && endOf(e) >= a).sort((x, y) => (x['날짜'] + x['시작']).localeCompare(y['날짜'] + y['시작']));
  function eventRow(e) {
    const d = parse(e['날짜']), z = endOf(e);
    const time = [e['시작'], e['종료']].filter(Boolean).join('~');
    const sub = [z > e['날짜'] ? `${short(e['날짜'])}~${short(z)}` : '', time, e['장소']].filter(Boolean).map(esc).join(' · ');
    return `<div class="event"><div class="date ${e['날짜'] <= today && today <= z ? 'now' : ''}"><b>${d.getDate()}</b>${DOW[d.getDay()]}</div>
      <div class="what"><b>${esc(e['제목'])}</b>${sub ? `<span>${sub}</span>` : ''}${e['메모'] ? `<span class="memo">${esc(e['메모'])}</span>` : ''}</div>
      ${token ? `<button type="button" class="edit" data-event="${esc(e.id)}" aria-label="${esc(e['제목'])} 수정">${ic('pen')}</button>` : ''}</div>`;
  }

  function renderHome() {
    const rows = DAYS.filter(d => d.date < today && (!isDone(d) || cleared.has(d.date)));
    const left = rows.filter(d => !isDone(d)).length;
    const show = rows.slice(0, more + rows.length - left);
    const up = eventsIn(today, addDay(today, 30)).slice(0, 5);
    main.innerHTML = `
      ${canSave ? '' : '<div class="warn">이 브라우저에는 체크한 기록이 저장되지 않아요. 사파리나 크롬의 일반 창에서 열어 주세요.</div>'}
      <div class="today-line">${ic('sun')}${ko(today)}</div>
      ${readingCard(today)}
      ${rows.length ? `<h2>${bubble('clock', 'flesh')}밀린 분량<small>${left ? left + '일 남음' : '다 지웠어요'}</small></h2>
        <div class="card days">${show.map(dayRow).join('')}</div>
        ${rows.length > show.length || left > 1 ? `<div class="btns">
          ${rows.length > show.length ? `<button type="button" class="btn" data-more>${ic('down')}더 보기</button>` : ''}
          ${left > 1 ? `<button type="button" class="btn" data-catch>${ic('tick')}어제까지 다 읽었어요</button>` : ''}
        </div>` : ''}` : ''}
      ${up.length ? `<h2>${bubble('calendar', 'butter')}다가오는 일정</h2><div class="card events">${up.map(eventRow).join('')}</div>` : ''}`;
  }

  // ───────────── 캘린더: 한 달 분량 + 일정
  const monthEnd = m => ymd(new Date(+m.slice(0, 4), +m.slice(5), 0));
  function monthBooks(m) { // 그 달에 읽는 책별 장
    const map = new Map();
    DAYS.filter(d => d.date.startsWith(m)).forEach(d => d.parts.forEach(p => { if (!map.has(p.book)) map.set(p.book, new Set()); p.chs.forEach(c => map.get(p.book).add(c.id)); }));
    return [...map].map(([book, set]) => ({ book, ids: [...set] }));
  }
  function renderCalendar() {
    const first = month + '-01', last = monthEnd(month), books = monthBooks(month), ids = books.flatMap(b => b.ids);
    const evs = eventsIn(first, last);
    let cells = '<i></i>'.repeat(parse(first).getDay());
    for (let d = first; d <= last; d = addDay(d, 1)) {
      const r = BY[d], n = r ? count(r.ids) / r.ids.length : 0, ev = evs.filter(e => e['날짜'] <= d && d <= endOf(e));
      const txt = r ? r.parts.map(p => (books.length > 1 ? p.abbr : '') + p.r + unit(p.book)).join(' ') : '';
      cells += `<button type="button" class="cell ${n === 1 ? 'done' : ''} ${d === today ? 'now' : ''} ${d === picked ? 'pick' : ''} ${parse(d).getDay() ? '' : 'sun'}" style="--p:${Math.round(n * 100)}%" data-pick="${d}" aria-pressed="${d === picked}" aria-label="${ko(d)}${r ? ', ' + r.label + (n === 1 ? ', 다 읽음' : '') : ''}${ev.length ? ', 일정 ' + ev.length + '개' : ''}">
        <span class="n">${+d.slice(8)}</span><span class="r">${txt}</span>${ev.length ? '<span class="dot"></span>' : ''}</button>`;
    }
    const dayEv = eventsIn(picked, picked), regs = pub['순원통독'].filter(r => readingOk(r) && r['시작일'] <= last && r['종료일'] >= first);
    main.innerHTML = `
      <div class="cal-head"><button type="button" data-move="-1" aria-label="이전 달">${ic('left')}</button><h1>${+month.slice(0, 4)}년 ${+month.slice(5)}월</h1><button type="button" data-move="1" aria-label="다음 달">${ic('right')}</button></div>
      <div class="card cal">
        <div class="book">${ids.length ? `${figFill(count(ids) / ids.length, 'f3')}<div><span>이 달에 읽는 말씀</span><b>${books.map(b => b.book).join(', ')}</b><div class="bar"><i style="width:${count(ids) / ids.length * 100}%"></i></div><span>${ids.length}${books.every(b => b.book === '시편') ? '편' : '장'} 중 ${count(ids)} 읽음</span></div>` : `<p class="note">${loaded ? '이 달에 읽을 말씀이 아직 등록되지 않았어요' : '불러오는 중이에요'}</p>`}</div>
        <div class="grid">${[...DOW].map(w => `<span class="dow">${w}</span>`).join('')}${cells}</div>
      </div>
      ${token ? `<div class="card admin"><h3>${bubble('pen')}관리자</h3>
        ${regs.map(r => `<button type="button" class="reg" data-reading="${esc(r.id)}"><span><b>${r['책']} ${+r['시작장']}-${+r['끝장']}${unit(r['책'])}</b>${short(r['시작일'])}~${short(r['종료일'])}</span>${ic('pen')}</button>`).join('')}
        <div class="btns"><button type="button" class="btn fig" data-reading="">${ic('book')}통독 등록</button><button type="button" class="btn fig" data-event="">${ic('plus')}일정 등록</button></div></div>` : ''}
      ${picked.startsWith(month) ? (dayEv.length ? `<h2>${bubble('calendar', 'butter')}${ko(picked)} 일정</h2><div class="card events">${dayEv.map(eventRow).join('')}</div>` : '') + readingCard(picked) : ''}
      ${evs.length ? `<h2>${bubble('calendar', 'butter')}${+month.slice(5)}월 일정</h2><div class="card events">${evs.map(eventRow).join('')}</div>` : ''}`;
  }

  function renderMe() {
    const due = DAYS.filter(d => d.date <= today).flatMap(d => d.ids);
    const shelf = [...new Set(DAYS.map(d => d.date.slice(0, 7)))].filter(m => m <= today.slice(0, 7)).reverse().flatMap(m => monthBooks(m).map(b => ({ m, ...b })));
    main.innerHTML = `<h1>${bubble('user')}내 기록</h1>
      <div class="stats">
        <div class="card">${bubble('tick', 'leaf')}<b>${read.size.toLocaleString()}장</b><span class="l">지금까지 읽은 말씀</span></div>
        <div class="card">${bubble('clock', 'flesh')}<b>${due.length - count(due)}장</b><span class="l">오늘까지 남은 분량</span></div>
      </div>
      ${shelf.length ? `<h2>${bubble('book')}달마다 읽은 말씀</h2><div class="card shelf">${shelf.map((b, i) => `<div>${figFill(count(b.ids) / b.ids.length, 'g' + i)}<span><b>${b.book}</b>${+b.m.slice(0, 4)}년 ${+b.m.slice(5)}월</span><em>${count(b.ids)}/${b.ids.length}</em></div>`).join('')}</div>` : ''}
      <h2>${bubble('move', 'butter')}기록 옮기기</h2>
      <div class="card"><p class="note">체크한 기록은 이 휴대폰의 이 브라우저에만 저장돼요. 홈 화면에 추가하거나 휴대폰을 바꿀 때는 기록 코드를 복사해서 새로 연 곳에 붙여넣으세요.</p>
        <div class="btns"><button type="button" class="btn fig" data-copy>${ic('copy')}기록 코드 복사</button></div>
        <textarea id="code" aria-label="기록 코드" placeholder="복사한 기록 코드를 여기에 붙여넣기" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
        <div class="btns"><button type="button" class="btn" data-import>${ic('move')}기록 불러오기</button></div>
      </div>
      <div class="btns">${askReset ? `<button type="button" class="btn red" data-reset="yes">${ic('trash')}정말 모두 지우기</button><button type="button" class="btn" data-reset="no">그만두기</button>` : `<button type="button" class="btn" data-reset="ask">${ic('trash')}기록 모두 지우기</button>`}
        <button type="button" class="btn" data-admin>${ic('lock')}${token ? '관리자 나가기' : '관리자 들어가기'}</button></div>`;
  }

  const VIEWS = { home: renderHome, calendar: renderCalendar, me: renderMe };
  function render() {
    // 다시 그려도 키보드 초점과 붙여넣던 글이 그대로 있게
    const a = document.activeElement, sel = a && main.contains(a) ? ['ch', 'day', 'open', 'pick', 'move'].filter(k => a.dataset[k]).map(k => `[data-${k}="${a.dataset[k]}"]`)[0] : null;
    const typed = document.getElementById('code'), text = typed ? typed.value : '';
    VIEWS[tab]();
    if (text && document.getElementById('code')) document.getElementById('code').value = text;
    const f = sel && main.querySelector(sel);
    if (f) f.focus({ preventScroll: true });
    just = null;
  }
  function route() {
    const h = location.hash.slice(1);
    tab = VIEWS[h] ? h : 'home';
    cleared.clear(); opened.clear(); more = 5; picked = today; month = today.slice(0, 7); askReset = false;
    document.querySelectorAll('nav.tabbar a').forEach(x => { const on = x.dataset.tab === tab; x.classList.toggle('on', on); on ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'); });
    hideToast(); render();
    window.scrollTo(0, 0);
  }

  // ───────────── 누르기
  main.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = b.dataset;
    if (s.ch) {
      const id = +s.ch, on = !read.has(id);
      if (on) just = id;
            on ? read.add(id) : read.delete(id);
      if (on) DAYS.filter(d => d.ids.includes(id) && isDone(d)).forEach(d => cleared.add(d.date));
      hideToast(); // 이 뒤에 되돌리기를 누르면 방금 체크까지 사라지므로 닫음
      save(); render();
    } else if (s.day || s.all) {
      const d = BY[s.day || s.all], on = !isDone(d);
      if (on) { just = d.date; cleared.add(d.date); }
      setMany(d.ids, on, on ? `${d.label} 체크했어요` : `${d.label} 체크를 풀었어요`);
    } else if (s.open) {
      const n = s.open; opened.has(n) ? opened.delete(n) : opened.add(n); render();
    } else if (s.pick) { picked = s.pick; render();
    } else if (s.move) {
      const d = parse(month + '-01'); d.setMonth(d.getMonth() + +s.move); month = ymd(d).slice(0, 7);
      picked = today.startsWith(month) ? today : month + '-01'; render();
    } else if ('reading' in s) { readingForm(pub['순원통독'].find(r => r.id === s.reading));
    } else if ('event' in s) { eventForm(pub['순원일정'].find(r => r.id === s.event));
    } else if ('admin' in s) {
      if (token) { token = ''; store.set('dr_admin', null); render(); } else adminForm();
    } else if ('more' in s) { more += 10; render();
    } else if ('catch' in s) {
      const ds = DAYS.filter(d => d.date < today && !isDone(d));
      setMany(ds.flatMap(d => d.ids), true, `밀린 ${ds.length}일을 모두 체크했어요`);
    } else if ('copy' in s) {
      const code = encode(read), box = document.getElementById('code');
      const manual = () => { box.value = code; box.focus(); box.select(); toast('아래 칸의 코드를 길게 눌러 복사해 주세요'); };
      navigator.clipboard ? navigator.clipboard.writeText(code).then(() => toast('기록 코드를 복사했어요'), manual) : manual();
    } else if ('import' in s) {
      const box = document.getElementById('code'), set = decode(box.value);
      if (!box.value.trim()) return toast('기록 코드를 먼저 붙여넣어 주세요');
      if (!set) return toast('코드가 잘렸거나 맞지 않아요. 전체를 다시 복사해 주세요');
      box.value = '';
      setMany([...set], true, `${set.size.toLocaleString()}장 기록을 불러왔어요`);
    } else if (s.reset) {
      askReset = s.reset === 'ask';
      s.reset === 'yes' ? setMany([...read], false, '기록을 모두 지웠어요') : render();
    }
  });

  // ───────────── 관리자 폼
  const sheet = document.getElementById('sheet'), form = sheet.firstElementChild;
  const F = (key, label, html) => `<label for="f-${key}">${label}</label>${html}`;
  const inp = (key, type, v, extra) => `<input id="f-${key}" name="${key}" type="${type}" value="${esc(v)}" ${extra || ''}>`;
  function openSheet(title, body, opt) {
    form.innerHTML = `<h2 id="sheet-title">${bubble(opt.icon)}${title}</h2>${body}<p class="err" role="alert"></p>
      <div class="acts"><button type="button" class="btn" data-close>취소</button><button type="submit" class="btn fig">${opt.ok || '저장'}</button></div>
      ${opt.del ? `<button type="button" class="btn red wide" data-del>${ic('trash')}삭제</button>` : ''}`;
    const err = form.querySelector('.err'), val = () => Object.fromEntries(new FormData(form));
    const run = async fn => {
      err.textContent = '';
      const bs = [...form.querySelectorAll('button')]; bs.forEach(b => { b.disabled = true; });
      try { await fn(); sheet.close(); } catch (e) { err.textContent = e.message; } finally { bs.forEach(b => { b.disabled = false; }); }
    };
    form.onsubmit = e => { e.preventDefault(); const v = val(); run(() => opt.save(v)); };
    form.querySelector('[data-close]').onclick = () => sheet.close();
    const del = form.querySelector('[data-del]');
    if (del) del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.lastChild.textContent = '한 번 더 누르면 삭제돼요'; } else run(opt.del); };
    sheet.showModal();
  }
  async function write(body, done) {
    let r;
    try { r = await post(body); } catch (_) { throw new Error('연결하지 못했어요. 잠시 후 다시 시도해 주세요'); }
    if (!r.ok) {
      if (r.error === 'unauthorized') { token = ''; store.set('dr_admin', null); render(); throw new Error('관리자로 다시 들어와 주세요'); }
      throw new Error('저장하지 못했어요. ' + (r.error || ''));
    }
    await refresh(); render(); toast(done);
  }
  function adminForm() {
    openSheet('관리자', F('pw', '관리자 비밀번호', inp('pw', 'password', '', 'autocomplete="current-password"')) + (PREVIEW ? '<p class="note">미리보기에서는 아무 글자나 넣어도 들어가져요</p>' : ''), { icon: 'lock', ok: '들어가기', save: async v => {
      if (!v.pw) throw new Error('비밀번호를 입력해 주세요');
      let r;
      try { r = await post({ action: 'adminLogin', password: v.pw }); } catch (_) { throw new Error('연결하지 못했어요. 잠시 후 다시 시도해 주세요'); }
      if (!r.ok) throw new Error(r.error && r.error !== 'unauthorized' ? r.error : '비밀번호가 맞지 않아요');
      token = r.token; store.set('dr_admin', token); location.hash = 'calendar'; toast('관리자로 들어왔어요');
    } });
  }
  function readingForm(cur) {
    const r = cur || { '책': '마가복음', '시작장': 1, '끝장': 16, '시작일': month + '-01', '종료일': monthEnd(month) };
    const opts = (a, z) => BOOKS.slice(a, z).map(b => `<option ${b.name === r['책'] ? 'selected' : ''}>${b.name}</option>`).join('');
    openSheet(cur ? '통독 수정' : '통독 등록', F('책', '성경', `<select id="f-책" name="책"><optgroup label="구약">${opts(0, 39)}</optgroup><optgroup label="신약">${opts(39)}</optgroup></select>`) +
      `<div class="two"><div>${F('시작장', '시작 장', inp('시작장', 'number', r['시작장'], 'inputmode="numeric" min="1"'))}</div><div>${F('끝장', '끝 장', inp('끝장', 'number', r['끝장'], 'inputmode="numeric" min="1"'))}</div></div>
      <div class="two"><div>${F('시작일', '시작일', inp('시작일', 'date', r['시작일']))}</div><div>${F('종료일', '종료일', inp('종료일', 'date', r['종료일']))}</div></div><p class="plan-note"></p>`, {
      icon: 'book', del: cur && (() => write({ action: 'delete', sheet: '순원통독', id: cur.id }, '통독을 삭제했어요')),
      save: v => {
        if (!readingOk(v) || v['종료일'] < v['시작일']) throw new Error('장과 날짜를 확인해 주세요');
        if (!split(+v['시작장'], +v['끝장'], v['시작일'], v['종료일']).length) throw new Error('일요일을 빼면 읽을 날이 없어요');
        if (pub['순원통독'].some(x => x.id !== (cur && cur.id) && x['책'] === v['책'] && x['시작일'] <= v['종료일'] && x['종료일'] >= v['시작일'])) throw new Error(`이 기간에 ${v['책']} 통독이 이미 등록돼 있어요`);
        return write({ action: 'save', sheet: '순원통독', row: Object.assign(cur ? { id: cur.id } : {}, v) }, '통독을 등록했어요');
      } });
    const el = form.elements, note = form.querySelector('.plan-note');
    const show = () => {
      const v = Object.fromEntries(new FormData(form)), p = readingOk(v) ? split(+v['시작장'], +v['끝장'], v['시작일'], v['종료일']) : [];
      const c = p.map(x => x[2] - x[1] + 1), lo = Math.min(...c), hi = Math.max(...c);
      note.textContent = p.length ? `일요일을 빼고 ${p.length}일 동안 하루 ${lo === hi ? lo : lo + '~' + hi}${unit(v['책'])}씩 읽고 ${ko(p[p.length - 1][0])}에 끝나요` : '장과 날짜를 확인해 주세요';
    };
    el['책'].onchange = () => { el['시작장'].value = 1; el['끝장'].value = BOOK[el['책'].value].n; show(); };
    form.oninput = show; show();
  }
  function eventForm(cur) {
    const e = cur || { '날짜': picked };
    openSheet(cur ? '일정 수정' : '일정 등록', F('제목', '제목', inp('제목', 'text', e['제목'])) +
      `<div class="two"><div>${F('날짜', '날짜', inp('날짜', 'date', e['날짜']))}</div><div>${F('종료일', '종료일 (여러 날일 때)', inp('종료일', 'date', e['종료일']))}</div></div>
      <div class="two"><div>${F('시작', '시작 시간', inp('시작', 'time', e['시작']))}</div><div>${F('종료', '끝나는 시간', inp('종료', 'time', e['종료']))}</div></div>` +
      F('장소', '장소', inp('장소', 'text', e['장소'])) + F('메모', '메모', inp('메모', 'text', e['메모'])) + '<p class="note">등록하면 사이트에 들어오는 누구나 볼 수 있어요</p>', {
      icon: 'calendar', del: cur && (() => write({ action: 'delete', sheet: '순원일정', id: cur.id }, '일정을 삭제했어요')),
      save: v => {
        if (!v['제목'].trim() || !isDate(v['날짜'])) throw new Error('제목과 날짜를 입력해 주세요');
        if (v['종료일'] && v['종료일'] < v['날짜']) throw new Error('종료일이 시작 날짜보다 빨라요');
        return write({ action: 'save', sheet: '순원일정', row: Object.assign(cur ? { id: cur.id } : {}, v) }, '일정을 등록했어요');
      } });
    form.oninput = null;
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });
  document.addEventListener('visibilitychange', () => { // 앱을 켜 둔 채 날짜가 바뀌면 오늘 분량 갱신
    if (!document.hidden && today !== ymd(new Date())) { today = ymd(new Date()); route(); refresh(); }
  });

  load();
  try { setPub(JSON.parse(store.get(CACHE)) || (PREVIEW ? sample() : {})); } catch (_) { setPub(PREVIEW ? sample() : {}); }
  if (PREVIEW) loaded = true;
  route();
  refresh();
})();
