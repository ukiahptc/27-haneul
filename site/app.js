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

  // ───────────── 통독표: 날짜마다 장 번호(0~1188) 목록으로 풀기
  const DAYS = window.TONGDOK_PLAN.map(([date, range], i) => {
    const parts = range.split(';').map(p => {
      const m = /^(\D+?)(?:(\d+)(?:-(\d+))?[장편])?$/.exec(p);
      const b = BOOK[m[1]], from = +(m[2] || 1), to = +(m[3] || m[2] || b.n);
      const chs = [];
      for (let c = from; c <= to; c++) chs.push({ id: b.start + c - 1, c });
      return { book: b.name, chs };
    });
    return { no: i + 1, date, parts, ids: parts.flatMap(p => p.chs.map(c => c.id)),
      label: range.replace(/;/g, ', ').replace(/([가-힣])(\d)/g, '$1 $2') };
  });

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

  // ───────────── 날짜
  const DOW = '일월화수목금토';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  const ko = s => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; };
  let today = ymd(new Date());

  // ───────────── 화면 도구
  const ICON = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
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
  let tab = 'home', month = null, more = 5, just = null, askReset = false;
  const opened = new Set();  // 펼친 날
  const cleared = new Set(); // 이번에 지운 밀린 날 (줄 그어진 채로 잠시 남겨 둠)

  function chapterBtn(book, ch, rowStyle) {
    const on = read.has(ch.id);
    const cls = [on && 'on', just === ch.id && 'just'].filter(Boolean).join(' ');
    const name = `${book} ${ch.c}${unit(book)}`;
    return `<button type="button" role="checkbox" aria-checked="${on}" aria-label="${name}" class="${cls}" data-ch="${ch.id}">${rowStyle ? `${BOX}<span class="strike">${name}</span>` : ch.c}</button>`;
  }

  function dayRow(d) {
    const n = count(d.ids), done = n === d.ids.length, open = opened.has(d.no);
    return `<div class="dayrow ${done ? 'on' : ''} ${d.date === today ? 'now' : ''} ${just === 'd' + d.no ? 'just' : ''}">
      <div class="line">
        <button type="button" class="tick ${done ? 'on' : ''}" role="checkbox" aria-checked="${done ? true : n ? 'mixed' : false}" aria-label="${d.label} 전체" data-day="${d.no}"><span class="box ${n && !done ? 'half' : ''}">${ic('tick')}</span></button>
        <button type="button" class="open" aria-expanded="${open}" data-open="${d.no}">
          <span class="what"><span class="when">${ko(d.date)} · ${d.no}일차</span><span class="strike">${d.label}</span></span>
          ${d.date === today ? '<span class="tag">오늘</span>' : ''}${n && !done ? `<span class="tag">${n}/${d.ids.length}</span>` : ''}${ic('down')}
        </button>
      </div>
      ${open ? `<div class="chs">${d.parts.map(p => `<p>${p.book}</p><div>${p.chs.map(c => chapterBtn(p.book, c)).join('')}</div>`).join('')}</div>` : ''}
    </div>`;
  }

  function todayCard() {
    const d = DAYS.find(x => x.date === today);
    if (!d) {
      const next = DAYS.find(x => x.date > today);
      const head = !next ? ['통독 일정이 끝났어요', '315일을 함께 걸었어요']
        : today < DAYS[0].date ? ['곧 통독을 시작해요', `${ko(next.date)} ${next.label}`]
        : ['주일은 통독을 쉬어요', `다음 분량은 ${next.label}`];
      return `<div class="card today"><div class="hero"><div class="txt"><div class="day">오늘 통독</div><div class="range">${head[0]}</div><div class="cnt">${head[1]}</div></div>${figFill(count(DAYS.flatMap(x => x.ids)) / TOTAL, 'f1')}</div></div>`;
    }
    const n = count(d.ids), all = d.ids.length, done = n === all, u = d.parts.every(p => p.book === '시편') ? '편' : '장';
    return `<div class="card today">
      <div class="hero"><div class="txt"><div class="day">오늘 통독 · ${d.no}일차</div><div class="range">${d.label}</div><div class="cnt">${all}${u} 중 ${n}${u} 읽음</div></div>${figFill(n / all, 'f1')}</div>
      <div class="todo ${all > 6 ? 'two' : ''}">${d.parts.map(p => p.chs.map(c => chapterBtn(p.book, c, true)).join('')).join('')}</div>
      ${done ? `<div class="done-msg">${ic('tick')}오늘 분량을 다 읽었어요</div>` : `<button type="button" class="all" data-all="${d.no}">${ic('tick')}오늘 분량 모두 체크</button>`}
    </div>`;
  }

  function renderHome() {
    const past = DAYS.filter(d => d.date < today);
    const left = past.filter(d => !isDone(d));
    const rows = past.filter(d => !isDone(d) || cleared.has(d.no));
    const show = rows.slice(0, more + rows.filter(d => cleared.has(d.no)).length);
    main.innerHTML = `
      ${canSave ? '' : '<div class="warn">이 브라우저에는 체크한 기록이 저장되지 않아요. 사파리나 크롬의 일반 창에서 열어 주세요.</div>'}
      <div class="today-line">${ic('sun')}${ko(today)}</div>
      ${todayCard()}
      ${rows.length ? `<h2>${bubble('clock', 'flesh')}밀린 분량<small>${left.length ? left.length + '일 남음' : '다 지웠어요'}</small></h2>
        <div class="card days">${show.map(dayRow).join('')}</div>
        <div class="btns">
          ${rows.length > show.length ? `<button type="button" class="btn" data-more>${ic('down')}더 보기</button>` : ''}
          ${left.length > 1 ? `<button type="button" class="btn" data-catch>${ic('tick')}어제까지 다 읽었어요</button>` : ''}
        </div>` : ''}`;
  }

  function renderPlan() {
    const ms = [...new Set(DAYS.map(d => d.date.slice(0, 7)))];
    if (!month) month = ms.includes(today.slice(0, 7)) ? today.slice(0, 7) : today < DAYS[0].date ? ms[0] : ms[ms.length - 1];
    const list = DAYS.filter(d => d.date.startsWith(month));
    const old = main.querySelector('.months'), x = old ? old.scrollLeft : null;
    main.innerHTML = `<h1>${bubble('book')}통독표</h1>
      <div class="months">${ms.map(m => { const ds = DAYS.filter(d => d.date.startsWith(m)); return `<button type="button" class="${m === month ? 'sel' : ''}" aria-pressed="${m === month}" data-month="${m}">${m.slice(2, 4)}년 ${+m.slice(5)}월<small>${ds.filter(isDone).length}/${ds.length}일</small></button>`; }).join('')}</div>
      <div class="card days">${list.map(dayRow).join('')}</div>`;
    const bar = main.querySelector('.months'), sel = bar.querySelector('.sel');
    bar.scrollLeft = x == null ? sel.offsetLeft - bar.clientWidth / 2 + sel.offsetWidth / 2 : x;
  }

  function renderMe() {
    const due = DAYS.filter(d => d.date <= today), dueIds = due.flatMap(d => d.ids);
    main.innerHTML = `<h1>${bubble('user')}내 기록</h1>
      <div class="card sum">${figFill(read.size / TOTAL, 'f2')}<div><div class="big">${(Math.floor(read.size / TOTAL * 1000) / 10)}%</div><p class="note">성경 ${TOTAL.toLocaleString()}장 중 ${read.size.toLocaleString()}장을 읽었어요</p></div></div>
      <div class="stats">
        <div class="card">${bubble('tick', 'leaf')}<b>${DAYS.filter(isDone).length}일</b><span class="l">315일 중 다 읽은 날</span></div>
        <div class="card">${bubble('calendar', 'flesh')}<b>${dueIds.length - count(dueIds)}장</b><span class="l">오늘까지 남은 분량</span></div>
      </div>
      <h2>${bubble('move', 'butter')}기록 옮기기</h2>
      <div class="card"><p class="note">체크한 기록은 이 휴대폰의 이 브라우저에만 저장돼요. 홈 화면에 추가하거나 휴대폰을 바꿀 때는 기록 코드를 복사해서 새로 연 곳에 붙여넣으세요.</p>
        <div class="btns"><button type="button" class="btn fig" data-copy>${ic('copy')}기록 코드 복사</button></div>
        <textarea id="code" aria-label="기록 코드" placeholder="복사한 기록 코드를 여기에 붙여넣기" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
        <div class="btns"><button type="button" class="btn" data-import>${ic('move')}기록 불러오기</button></div>
      </div>
      <div class="btns">${askReset ? `<button type="button" class="btn red" data-reset="yes">${ic('trash')}정말 모두 지우기</button><button type="button" class="btn" data-reset="no">그만두기</button>` : `<button type="button" class="btn" data-reset="ask">${ic('trash')}기록 모두 지우기</button>`}</div>`;
  }

  const VIEWS = { home: renderHome, plan: renderPlan, me: renderMe };
  function render() {
    // 다시 그려도 키보드 초점과 붙여넣던 글이 그대로 있게
    const a = document.activeElement, sel = a && main.contains(a) ? ['ch', 'day', 'open', 'month'].filter(k => a.dataset[k]).map(k => `[data-${k}="${a.dataset[k]}"]`)[0] : null;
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
    cleared.clear(); opened.clear(); more = 5; month = null; askReset = false;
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
      const d = DAYS.find(x => x.ids.includes(id));
      on ? read.add(id) : read.delete(id);
      if (on && isDone(d)) cleared.add(d.no);
      hideToast(); // 이 뒤에 되돌리기를 누르면 방금 체크까지 사라지므로 닫음
      save(); render();
    } else if (s.day || s.all) {
      const d = DAYS[(s.day || s.all) - 1], on = !isDone(d);
      if (on) { just = 'd' + d.no; cleared.add(d.no); }
      setMany(d.ids, on, on ? `${d.label} 체크했어요` : `${d.label} 체크를 풀었어요`);
    } else if (s.open) {
      const n = +s.open; opened.has(n) ? opened.delete(n) : opened.add(n); render();
    } else if (s.month) { month = s.month; render();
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

  window.addEventListener('hashchange', route);
  window.addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });
  document.addEventListener('visibilitychange', () => { // 앱을 켜 둔 채 날짜가 바뀌면 오늘 분량 갱신
    if (!document.hidden && today !== ymd(new Date())) { today = ymd(new Date()); route(); }
  });

  load();
  route();
})();
