/* =========================================================
   오늘의 특가픽 — data/deals.json 기반 렌더링
   ========================================================= */
(function () {
  'use strict';

  var DATA_URL = 'data/deals.json';
  var state = { data: null, cat: 'all' };

  var el = {
    disclosure: document.getElementById('partnerDisclosure'),
    updatedAt: document.getElementById('updatedAt'),
    weeklyNote: document.getElementById('weeklyNote'),
    filters: document.getElementById('filters'),
    notice: document.getElementById('notice'),
    noticeText: document.getElementById('noticeText'),
    listTitle: document.getElementById('listTitle'),
    count: document.getElementById('count'),
    list: document.getElementById('dealList'),
    skeleton: document.getElementById('skeleton'),
    empty: document.getElementById('emptyState'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptySub: document.getElementById('emptySub'),
    retry: document.getElementById('retryBtn'),
    toast: document.getElementById('toast'),
    filterBar: document.querySelector('.filter-bar')
  };

  var ARROW = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- helpers ---------- */
  function won(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    return n.toLocaleString('ko-KR');
  }

  function hashCats(cats) {
    return (cats || []).map(function (c) { return c.id; });
  }

  function catLabel(id) {
    var cats = (state.data && state.data.categories) || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i].label;
    return id;
  }

  function discountOf(deal) {
    if (typeof deal.discount_rate === 'number') return Math.round(deal.discount_rate);
    if (deal.original_price > 0 && deal.price > 0) {
      return Math.round(((deal.original_price - deal.price) / deal.original_price) * 100);
    }
    return null;
  }

  function dealsFor(cat) {
    var all = (state.data && state.data.deals) || [];
    if (!cat || cat === 'all') return all.slice();
    return all.filter(function (d) { return d.category === cat; });
  }

  var toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  function isCoupangLink(url) {
    if (typeof url !== 'string' || !url) return false;
    try {
      var u = new URL(url, location.href);
      if (u.protocol !== 'https:') return false;
      return /(^|\.)coupang\.com$/.test(u.hostname) || /(^|\.)link\.coupang\.com$/.test(u.hostname);
    } catch (e) {
      return false;
    }
  }

  /* ---------- filter bar ---------- */
  function renderFilters() {
    var cats = (state.data && state.data.categories) || [];
    var all = (state.data && state.data.deals) || [];
    el.filters.textContent = '';

    cats.forEach(function (c) {
      var n = c.id === 'all' ? all.length : all.filter(function (d) { return d.category === c.id; }).length;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('role', 'tab');
      b.dataset.cat = c.id;
      b.textContent = c.label;
      var num = document.createElement('span');
      num.className = 'chip-n';
      num.textContent = n;
      b.appendChild(num);
      b.setAttribute('aria-selected', c.id === state.cat ? 'true' : 'false');
      b.addEventListener('click', function () { selectCat(c.id, true); });
      el.filters.appendChild(b);
    });
  }

  function selectCat(id, pushHash) {
    state.cat = id;
    var chips = el.filters.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].setAttribute('aria-selected', chips[i].dataset.cat === id ? 'true' : 'false');
    }
    if (pushHash) {
      var url = location.pathname + location.search + (id === 'all' ? '' : '#' + id);
      try { history.replaceState(null, '', url); } catch (e) {}
    }
    renderList();
  }

  /* ---------- cards ---------- */
  function card(deal, idx) {
    var art = document.createElement('article');
    art.className = 'deal';

    var top = document.createElement('div');
    top.className = 'deal-top';

    var rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = String(idx + 1).padStart(2, '0');
    top.appendChild(rank);

    var cat = document.createElement('span');
    cat.className = 'cat';
    cat.textContent = catLabel(deal.category);
    top.appendChild(cat);

    if (deal.sample) {
      var tag = document.createElement('span');
      tag.className = 'sample-tag';
      tag.textContent = '샘플';
      top.appendChild(tag);
    }
    art.appendChild(top);

    var rate = discountOf(deal);
    if (rate && rate > 0) {
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = rate + '%';
      badge.setAttribute('aria-label', '할인 ' + rate + '퍼센트');
      art.appendChild(badge);
    }

    var h3 = document.createElement('h3');
    h3.className = 'deal-title';
    h3.textContent = deal.title || '상품명';
    art.appendChild(h3);

    var points = Array.isArray(deal.summary) ? deal.summary : [];
    if (points.length) {
      var ul = document.createElement('ul');
      ul.className = 'points';
      points.slice(0, 3).forEach(function (p) {
        var li = document.createElement('li');
        li.textContent = p;
        ul.appendChild(li);
      });
      art.appendChild(ul);
    }

    if (deal.price) {
      var row = document.createElement('div');
      row.className = 'price-row';
      if (deal.original_price && deal.original_price > deal.price) {
        var orig = document.createElement('span');
        orig.className = 'orig';
        orig.textContent = won(deal.original_price) + '원';
        row.appendChild(orig);
      }
      var price = document.createElement('span');
      price.className = 'price';
      price.textContent = won(deal.price);
      var unit = document.createElement('span');
      unit.className = 'unit';
      unit.textContent = '원';
      price.appendChild(unit);
      row.appendChild(price);

      var note = document.createElement('span');
      note.className = 'price-note';
      note.textContent = '쿠팡 판매가';
      row.appendChild(note);
      art.appendChild(row);
    }

    var link = isCoupangLink(deal.link) ? deal.link : null;
    if (link) {
      var a = document.createElement('a');
      a.className = 'buy';
      a.href = link;
      a.target = '_blank';
      a.rel = 'nofollow sponsored noopener noreferrer';
      a.innerHTML = '쿠팡 특가 보러가기 ' + ARROW;
      a.setAttribute('aria-label', (deal.title || '상품') + ' 쿠팡 특가 페이지 열기');
      art.appendChild(a);
    } else {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy is-disabled';
      btn.disabled = true;
      btn.innerHTML = '쿠팡 특가 보러가기 ' + ARROW;
      art.appendChild(btn);

      var bnote = document.createElement('p');
      bnote.className = 'buy-note';
      bnote.textContent = '상품 링크 준비 중입니다';
      art.appendChild(bnote);
    }

    art.style.animationDelay = Math.min(idx * 40, 240) + 'ms';
    return art;
  }

  function renderList() {
    var deals = dealsFor(state.cat);
    el.list.textContent = '';
    el.empty.hidden = true;
    el.retry.hidden = true;

    var label = state.cat === 'all' ? '전체 특가' : catLabel(state.cat) + ' 특가';
    el.listTitle.textContent = label;
    el.count.textContent = deals.length ? deals.length + '개' : '';

    if (!deals.length) {
      el.empty.hidden = false;
      el.emptyTitle.textContent = state.cat === 'all'
        ? '아직 담긴 특가가 없습니다'
        : '이 카테고리에 담긴 특가가 아직 없습니다';
      el.emptySub.textContent = state.cat === 'all'
        ? '곧 첫 특가를 채워 넣겠습니다. 내일 아침 다시 들러 주세요.'
        : '다른 카테고리를 눌러 보시거나, 내일 아침 다시 들러 주세요.';
      return;
    }

    var frag = document.createDocumentFragment();
    deals.forEach(function (d, i) { frag.appendChild(card(d, i)); });
    el.list.appendChild(frag);
  }

  /* ---------- load ---------- */
  function showError(msg) {
    el.skeleton.hidden = true;
    el.list.hidden = true;
    el.empty.hidden = false;
    el.emptyTitle.textContent = '특가 목록을 불러오지 못했습니다';
    el.emptySub.textContent = msg || '잠시 뒤 다시 시도해 주세요.';
    el.retry.hidden = false;
    el.count.textContent = '';
  }

  function render() {
    var d = state.data;
    el.skeleton.hidden = true;
    el.list.hidden = false;

    // 업데이트 시각
    if (d.updated_at) {
      var t = new Date(d.updated_at);
      if (!isNaN(t.getTime())) {
        el.updatedAt.textContent = '업데이트 ' + t.toLocaleDateString('ko-KR', {
          month: 'long', day: 'numeric'
        }) + ' ' + t.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      }
    }
    if (d.update_note) el.weeklyNote.textContent = d.update_note;

    // 대가성 문구는 데이터에 있어도 되고 없어도 된다 (HTML에 이미 고정)
    if (d.partner_disclosure) el.disclosure.textContent = d.partner_disclosure;

    // 샘플 / 안내 배너
    if (d.is_sample) {
      el.notice.hidden = false;
      el.noticeText.textContent = '지금은 샘플 레이아웃입니다. 실제 상품·가격·링크는 준비 중이며, 쿠팡 파트너스 링크가 채워지면 상품 정보와 버튼이 자동으로 활성화됩니다.';
    } else if (d.notice) {
      el.notice.hidden = false;
      el.noticeText.textContent = d.notice;
    } else {
      el.notice.hidden = true;
    }

    renderFilters();

    var fromHash = (location.hash || '').replace('#', '');
    var valid = hashCats(d.categories).concat(['all']);
    if (fromHash && valid.indexOf(fromHash) !== -1) state.cat = fromHash;

    selectCat(state.cat, false);
  }

  function load() {
    el.retry.disabled = true;
    fetch(DATA_URL, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (json) {
        if (!json || !Array.isArray(json.deals)) throw new Error('deals 배열이 없습니다');
        state.data = json;
        render();
      })
      .catch(function (err) {
        showError(err && err.message ? '(' + err.message + ') 잠시 뒤 다시 시도해 주세요.' : null);
      })
      .then(function () { el.retry.disabled = false; });
  }

  el.retry.addEventListener('click', function () {
    el.skeleton.hidden = false;
    el.empty.hidden = true;
    load();
  });

  window.addEventListener('hashchange', function () {
    var id = (location.hash || '').replace('#', '') || 'all';
    var valid = hashCats((state.data && state.data.categories) || []).concat(['all']);
    if (valid.indexOf(id) !== -1) selectCat(id, false);
  });

  // 대가성 문구 높이를 필터바 sticky 위치에 반영
  function syncOffsets() {
    var h = el.disclosure ? Math.round(el.disclosure.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--disc-h', h + 'px');
  }

  window.addEventListener('resize', syncOffsets);
  window.addEventListener('scroll', function () {
    if (!el.filterBar) return;
    var top = el.disclosure ? el.disclosure.getBoundingClientRect().height : 0;
    el.filterBar.classList.toggle('is-stuck', el.filterBar.getBoundingClientRect().top <= top + 1);
  }, { passive: true });

  syncOffsets();
  load();
})();
