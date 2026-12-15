// 단어 카드놀이 (부모님과 함께): 앱의 모든 단어를 한 단어마다 화면 3장으로 보여 준다. 순서는 열 때마다 섞인다.
//   ① 그림만 크게 (영어로 읽어 준다)  ② 한글 큰 글자 (한글로 읽어 준다)  ③ 영어 글자만 (영어로 읽어 준다)
// 버튼 없이 손가락으로 밀어서 넘긴다 (왼쪽으로 밀면 다음, 오른쪽으로 밀면 앞). 살짝 누르면 소리를 다시 들려준다.
// 별·스티커는 없다. 놀이 시간 제한은 다른 화면과 똑같이 적용된다.
(function () {
  const { el } = A;
  const STEPS = 3;               // 단어 하나당 화면 수: 그림 / 한글 / 영어
  const TAP_MAX_PX = 10;         // 이보다 덜 움직이면 '누르기'
  const SWIPE_MIN_PX = 50;       // 이만큼 이상 밀어야 넘어간다
  const SWIPE_FRACTION = 0.2;    // 또는 화면 폭의 이 비율
  const FLICK_MIN_PX = 24;       // 짧게 휙 쓸어도 넘어간다: 이 거리 이상이고
  const FLICK_PX_PER_MS = 0.45;  // 이 속도 이상일 때
  const RUBBER = 0.3;            // 맨 앞·맨 끝에서 더 밀 때 화면이 따라오는 비율
  const GAP_PX = 16;             // 넘어가는 두 장 사이 틈
  const SLIDE_MS = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
  const MAX_TEXT_VW = 0.3;       // 큰 글자 크기: 화면 폭의 30% (최대 150px, 최소 28px)
  const MAX_TEXT_PX = 150;
  const MIN_TEXT_PX = 28;
  const TEXT_FIT = 0.97;         // 딱 맞으면 반올림으로 넘칠 수 있어서 3% 여유를 둔다
  const FIT_PAD_PX = 48;         // 카드 안쪽 좌우 여백
  const HINT_TEXT = '👈 손으로 밀어서 넘겨요';
  const KO = 'ko-KR';

  // 섞은 새 목록을 돌려준다 (원본은 그대로)
  const shuffled = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  A.cardPlay = function () {
    A.target = null; A.targetText = null;
    const items = shuffled(A.THEMES.filter(t => !t.soon).flatMap(t => t.words.map(w => ({ w, t }))));
    // 열 때마다 순서가 달라진다 (뒤쪽 카드도 골고루 만나도록)
    const total = items.length * STEPS;   // 마지막(total 번째) 화면은 '다 봤어요!'
    let pos = 0, busy = false, hintSeen = false, drag = null, cur = null, themeId = '';

    const page = el('div', 'page playpage cardplay');
    const bar = el('div', 'progress', '<i></i>');
    const stage = el('div', 'cp-stage');
    page.append(A.topbar('👨‍👩‍👧 단어 카드놀이<small>Word Cards</small>', A.home, false), bar, stage);

    const itemAt = (idx) => items[Math.floor(idx / STEPS)];

    // 지금 화면에서 들려줄 말: 그림·영어 글자는 영어로, 한글 화면은 한글로
    const say = (idx) => {
      if (idx >= total) { A.speak('Great job!'); return; }
      const { w } = itemAt(idx);
      A.speak(idx % STEPS === 1 ? { text: w.ko, lang: KO } : w.say);
    };

    const progress = () => {
      bar.firstChild.style.width = `${Math.min(pos, total) / total * 100}%`;
      const t = pos < total ? itemAt(pos).t : null;
      if (t && t.id !== themeId) { themeId = t.id; A.setBg(t.id); }
    };

    // 큰 글자: 칸을 넘치면 그 글자만 줄인다
    const fit = (slide) => {
      const text = slide.querySelector('.cp-big');
      if (!text) return;
      let size = Math.min(window.innerWidth * MAX_TEXT_VW, MAX_TEXT_PX);
      text.style.fontSize = `${size}px`;
      const room = slide.clientWidth - FIT_PAD_PX;
      if (text.offsetWidth > room && room > 0) size = Math.max(MIN_TEXT_PX, size * room / text.offsetWidth * TEXT_FIT);
      text.style.fontSize = `${size}px`;
    };

    const doneSlide = () => {
      const s = el('div', 'cp-slide cp-done',
        '<div class="cp-trophy">🎉</div><div class="cp-title">다 봤어요!</div><div class="cp-sub">Great job!</div>');
      const again = el('button', 'btn big primary', '🔁 처음부터');
      const home = el('button', 'btn big', '🏠 홈으로');
      again.onclick = () => { A.stopSpeech(); A.cardPlay(); };
      home.onclick = () => { A.stopSpeech(); A.home(); };
      s.append(el('div', 'cp-btns'));
      s.lastChild.append(again, home);
      return s;
    };

    const slideOf = (idx) => {
      if (idx >= total) return doneSlide();
      const { w, t } = itemAt(idx);
      const step = idx % STEPS;
      const body = step === 0 ? A.img(w, 'cp-img') : `<div class="cp-big">${step === 1 ? w.ko : w.en}</div>`;
      const dots = [0, 1, 2].map(i => `<i${i === step ? ' class="on"' : ''}></i>`).join('');
      const meta = `${t.icon} ${t.ko} · ${Math.floor(idx / STEPS) + 1}/${items.length}`;
      const hint = idx === 0 && !hintSeen ? `<div class="cp-hint">${HINT_TEXT}</div>` : '';
      return el('div', `cp-slide cp-s${step}`, `<div class="cp-meta">${meta}</div>${body}${hint}<div class="cp-dots">${dots}</div>`);
    };

    // idx 번째 화면을 만들어 stage 에 올린다. 가로 위치 offsetX 에서 시작한다
    const mount = (idx, offsetX) => {
      const slide = slideOf(idx);
      slide.style.transition = 'none';
      slide.style.transform = `translateX(${offsetX}px)`;
      stage.append(slide);
      fit(slide);
      return slide;
    };

    const ease = () => `transform ${SLIDE_MS}ms ease-out`;
    const finishLater = (fn) => setTimeout(() => { fn(); busy = false; }, SLIDE_MS + 20);

    // dir: +1 다음 / -1 앞. fresh 는 이미 stage 에 올려 둔 새 화면
    const commit = (dir, fresh) => {
      busy = true;
      const old = cur;
      const shift = stage.clientWidth + GAP_PX;
      void fresh.offsetWidth;   // 시작 위치를 먼저 적용한 뒤 움직인다
      old.style.transition = ease();
      old.style.transform = `translateX(${-dir * shift}px)`;
      fresh.style.transition = ease();
      fresh.style.transform = 'translateX(0)';
      pos += dir; cur = fresh; hintSeen = true;
      progress(); say(pos);
      finishLater(() => old.remove());
    };

    const snapBack = (peek, dir) => {
      busy = true;
      cur.style.transition = ease();
      cur.style.transform = 'translateX(0)';
      if (peek) {
        peek.style.transition = ease();
        peek.style.transform = `translateX(${dir * (stage.clientWidth + GAP_PX)}px)`;
      }
      finishLater(() => peek && peek.remove());
    };

    const canGo = (dir) => pos + dir >= 0 && pos + dir <= total;
    const stepBy = (dir) => {   // 키보드(컴퓨터)용
      if (busy || drag || !canGo(dir)) return;
      commit(dir, mount(pos + dir, dir * (stage.clientWidth + GAP_PX)));
    };

    /* ---------- 손가락으로 밀기: 손가락을 그대로 따라오고, 놓으면 넘어가거나 제자리로 ---------- */
    const clearPeek = () => {
      if (drag.peek) drag.peek.remove();
      drag.peek = null; drag.dir = 0;
    };
    const setPeek = (dir) => {
      clearPeek();
      if (!canGo(dir)) return;
      drag.dir = dir;
      drag.peek = mount(pos + dir, dir * (stage.clientWidth + GAP_PX));
    };
    stage.addEventListener('pointerdown', (e) => {
      if (busy || drag || e.target.closest('button')) return;
      drag = { x0: e.clientX, t0: performance.now(), dx: 0, moved: false, peek: null, dir: 0 };
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 못 잡아도 놀이는 계속 */ }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x0;
      if (!drag.moved && Math.abs(drag.dx) < TAP_MAX_PX) return;
      drag.moved = true;
      const dir = drag.dx < 0 ? 1 : -1;
      if (drag.dir !== dir) setPeek(dir);
      cur.style.transition = 'none';
      cur.style.transform = `translateX(${drag.peek ? drag.dx : drag.dx * RUBBER}px)`;
      if (drag.peek) drag.peek.style.transform = `translateX(${dir * (stage.clientWidth + GAP_PX) + drag.dx}px)`;
    });
    const release = (e, cancelled) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* 이미 풀림 */ }
      if (!d.moved) { if (!cancelled) say(pos); return; }   // 살짝 눌렀다 뗐다: 소리 다시
      const dist = Math.abs(d.dx);
      const flick = dist > FLICK_MIN_PX && dist / Math.max(performance.now() - d.t0, 1) > FLICK_PX_PER_MS;
      const far = dist > Math.max(SWIPE_MIN_PX, stage.clientWidth * SWIPE_FRACTION);
      if (!cancelled && d.peek && (flick || far)) commit(d.dir, d.peek);
      else snapBack(d.peek, d.dir);
    };
    stage.addEventListener('pointerup', (e) => release(e, false));
    stage.addEventListener('pointercancel', (e) => release(e, true));

    // 화면이 돌거나 크기가 바뀌면 글자 크기를 다시 맞춘다. 화면을 떠나면 이 듣기 장치들도 걷는다
    const onResize = () => cur && fit(cur);
    const onKey = (e) => {
      if (!page.isConnected) {
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        return;
      }
      if (e.key === 'ArrowRight') stepBy(1);
      else if (e.key === 'ArrowLeft') stepBy(-1);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    if (document.fonts) document.fonts.ready.then(onResize);   // 글꼴이 늦게 와도 다시 맞춘다

    A.show(page);
    cur = mount(0, 0);
    progress();
    say(0);   // 첫 그림이 나오면 영어로 바로 읽어 준다
  };
})();
