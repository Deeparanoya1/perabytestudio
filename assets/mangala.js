/* PeraByte Studio: browser Mangala / Kalah. Same rules as our Android game.
   Slots: 0-5 player 1, 6 store 1, 7-12 player 2, 13 store 2. Pit i faces pit 12-i. */
(function () {
  'use strict';
  function newBoard(rules) {
    var s = []; for (var i = 0; i < 14; i++) s.push(i === 6 || i === 13 ? 0 : 4);
    return { s: s, turn: 0, over: false, rules: rules };
  }
  function clone(b) { return { s: b.s.slice(), turn: b.turn, over: b.over, rules: b.rules }; }
  function store(p) { return p === 0 ? 6 : 13; }
  function first(p) { return p === 0 ? 0 : 7; }
  function owner(i) { return i <= 6 ? 0 : 1; }
  function isPit(i) { return i !== 6 && i !== 13; }
  function side(b, p) { var n = 0; for (var i = first(p); i < first(p) + 6; i++) n += b.s[i]; return n; }
  function legal(b, i) { return !b.over && isPit(i) && owner(i) === b.turn && b.s[i] > 0; }
  function play(b, pit) {
    var m = { drops: [], from: [], to: -1, extra: false, over: false, left: 0, even: false };
    var s = b.s, p = b.turn, n = s[pit], pos = pit, skip = store(1 - p);
    if (b.rules === 'mangala' && n > 1) { s[pit] = 1; n--; m.left = 1; } else s[pit] = 0;
    while (n > 0) { pos = (pos + 1) % 14; if (pos === skip) continue; s[pos]++; n--; m.drops.push(pos); }
    if (pos === store(p)) m.extra = true;
    else {
      var opp = 12 - pos;
      if (b.rules === 'mangala' && owner(pos) !== p && s[pos] % 2 === 0) {
        s[store(p)] += s[pos]; s[pos] = 0; m.to = store(p); m.from = [pos]; m.even = true;
      } else if (owner(pos) === p && s[pos] === 1 && s[opp] > 0) {
        s[store(p)] += s[opp] + 1; s[opp] = 0; s[pos] = 0; m.to = store(p); m.from = [opp, pos];
      }
    }
    var e = side(b, 0) === 0 ? 0 : side(b, 1) === 0 ? 1 : -1;
    if (e >= 0) {
      var to = b.rules === 'mangala' ? store(e) : store(1 - e);
      for (var i = first(1 - e); i < first(1 - e) + 6; i++) { s[to] += s[i]; s[i] = 0; }
      b.over = m.over = true; m.extra = false;
    } else if (!m.extra) b.turn = 1 - p;
    return m;
  }
  function evaluate(b, me) {
    var d = b.s[store(me)] - b.s[store(1 - me)];
    if (b.over) return d > 0 ? 1000 + d : d < 0 ? -1000 + d : 0;
    return d * 4 + (side(b, me) - side(b, 1 - me)) * (b.rules === 'kalah' ? 0.6 : -0.2);
  }
  var nodes = 0;
  function search(b, depth, al, be, me) {
    if (b.over || depth <= 0 || ++nodes > 60000) return evaluate(b, me);
    var max = b.turn === me, best = max ? -1e9 : 1e9, f = first(b.turn);
    for (var i = f + 5; i >= f; i--) {
      if (!b.s[i]) continue;
      var c = clone(b), inf = play(c, i), v = search(c, inf.extra ? depth : depth - 1, al, be, me);
      if (max) { if (v > best) best = v; if (best > al) al = best; } else { if (v < best) best = v; if (best < be) be = best; }
      if (be <= al) break;
    }
    return best;
  }
  function choose(b, level) {
    var L = []; for (var i = first(b.turn); i < first(b.turn) + 6; i++) if (legal(b, i)) L.push(i);
    if (L.length < 2) return L.length ? L[0] : -1;
    if (Math.random() < [0.45, 0.25, 0.05][level]) return L[Math.floor(Math.random() * L.length)];
    var depth = [1, 3, 6][level], best = L[0], bv = -1e9; nodes = 0;
    L.forEach(function (mv) {
      var c = clone(b), inf = play(c, mv), v = search(c, inf.extra ? depth : depth - 1, -1e9, 1e9, b.turn) + Math.random() * 0.5;
      if (v > bv) { bv = v; best = mv; }
    });
    return best;
  }
  var api = { newBoard: newBoard, play: play, choose: choose, legal: legal };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var root = document.getElementById('mangala-game'); if (!root) return;
  var T = JSON.parse(document.getElementById('mangala-text').textContent);
  var board, busy = false, run = 0, view, cells = [];
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (q) { return root.querySelector(q); };
  var msg = $('.mg-msg'), grid = $('.mg-board'), selMode = $('[name=mode]'), selRule = $('[name=rule]');
  function pct(seed) { var x = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  for (var i = 0; i < 14; i++) {
    var pit = isPit(i), el = document.createElement(pit ? 'button' : 'div');
    if (pit) el.type = 'button';
    el.className = (pit ? 'mg-pit' : 'mg-store') + ' s' + i;
    el.innerHTML = '<span class="mg-stones"></span><b></b>';
    if (pit) (function (k) { el.addEventListener('click', function () { tap(k); }); })(i);
    cells.push(el); grid.appendChild(el);
  }
  function draw(hot) {
    for (var i = 0; i < 14; i++) {
      var el = cells[i], n = view[i], box = el.firstChild, show = Math.min(n, isPit(i) ? 12 : 30);
      while (box.childNodes.length > show) box.removeChild(box.lastChild);
      while (box.childNodes.length < show) {
        var k = box.childNodes.length, d = document.createElement('i'), a = k * 2.4 + i, r = isPit(i) ? (k ? 13 + pct(i * 31 + k) * 15 : 4) : 0;
        d.className = 'c' + Math.floor(pct(i * 17 + k * 7) * 5);
        d.style.left = (isPit(i) ? 50 + Math.cos(a) * r : 14 + pct(i * 13 + k) * 72) + '%';
        d.style.top = (isPit(i) ? 46 + Math.sin(a) * r : 14 + pct(i * 19 + k * 3) * 66) + '%';
        box.appendChild(d);
      }
      el.lastChild.textContent = n;
      el.classList.toggle('hot', hot === i);
      if (isPit(i)) {
        var mine = !busy && legal(board, i) && (selMode.value === '2p' || board.turn === 0);
        el.classList.toggle('can', mine); el.disabled = !mine;
        el.setAttribute('aria-label', (owner(i) === 0 ? T.pit1 : T.pit2) + ' ' + (owner(i) === 0 ? i + 1 : i - 6) + ': ' + n);
      } else el.setAttribute('aria-label', (i === 6 ? T.store1 : T.store2) + ': ' + n);
    }
  }
  function names() { return selMode.value === '2p' ? [T.p1, T.p2] : [T.you, T.cpu]; }
  function turnText() { return selMode.value === '2p' ? (board.turn ? T.turn2 : T.turn1) : (board.turn ? T.turnCpu : T.turnYou); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, calm ? Math.min(ms, 60) : ms); }); }
  function start() {
    run++; busy = false; board = newBoard(selRule.value); view = board.s.slice();
    $('.mg-n1').textContent = names()[0]; $('.mg-n2').textContent = names()[1];
    draw(); msg.textContent = turnText();
  }
  function tap(i) { if (!busy && legal(board, i) && (selMode.value === '2p' || board.turn === 0)) move(i); }
  async function move(i) {
    var id = run, p = board.turn, n = board.s[i]; busy = true;
    var m = play(board, i);
    view[i] = m.left; draw(i); await wait(200); if (id !== run) return;
    for (var k = 0; k < m.drops.length; k++) { view[m.drops[k]]++; draw(m.drops[k]); await wait(170); if (id !== run) return; }
    var note = '';
    if (m.to >= 0) { note = m.even ? T.even : T.capture; msg.textContent = note; await wait(500); if (id !== run) return; }
    view = board.s.slice(); busy = false;
    if (m.over) {
      var a = view[6], b = view[13];
      busy = true; draw(); busy = false;
      msg.textContent = (a === b ? T.draw : selMode.value === '2p' ? (a > b ? T.win1 : T.win2) : (a > b ? T.winYou : T.winCpu)) + ' ' + a + ' - ' + b;
      return;
    }
    var cpu = selMode.value !== '2p' && board.turn === 1;
    busy = cpu; draw(m.to >= 0 ? m.to : undefined);
    msg.textContent = (m.extra ? T.again + ' ' : note ? note + ' ' : '') + turnText();
    if (cpu) { await wait(750); if (id !== run) return; move(choose(board, +selMode.value)); }
  }
  selMode.addEventListener('change', start); selRule.addEventListener('change', start); $('.mg-new').addEventListener('click', start);
  start();
})();
