/* Phone trip page: the story is a ring around the stamp. Tap the stamp to play it (or add the first photo); the + adds more. */
(function () {
  var MP = window.MP; if (!MP) return;
  function $i(x) { return document.getElementById(x); }
  var ds = $i("dstamp"), pt = $i("ptxt"); if (!ds || !pt) return;
  function isUp() { try { return !!(MP.curStamp && MP.curStamp.up); } catch (e) { return false; } }
  function sync() {
    var up = isUp();
    ds.classList.toggle("v3sr", !up);
    ds.classList.toggle("on", !up && /Play story/.test(pt.textContent));
    var pl = ds.querySelector(".v3plus");
    if (up) { if (pl) pl.remove(); return; }
    if (!pl) {
      pl = document.createElement("button"); pl.type = "button"; pl.className = "v3plus";
      pl.setAttribute("aria-label", "Add to story"); pl.textContent = "+"; ds.appendChild(pl);
    }
  }
  new MutationObserver(sync).observe(pt, { childList: true, characterData: true, subtree: true });
  new MutationObserver(sync).observe(ds, { childList: true });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !document.body.classList.contains("mob")) return;
    if (t.closest("#dstamp .v3plus")) { e.stopPropagation(); e.preventDefault(); var f = $i("sfile"); if (f) f.click(); return; }
    if (t.closest("#dstamp.v3sr")) { e.stopPropagation(); e.preventDefault(); var pc = $i("playcard"); if (pc) pc.click(); }
  }, true);
  sync();
})();

/* Phone trip page: "Edit" pill (top right, beside the X) with an Edit / Delete menu. The old delete link is hidden until Delete is chosen. */
(function () {
  var MP = window.MP; if (!MP) return;
  var tc = document.getElementById("tcard"); if (!tc) return;
  var pill = document.createElement("button"); pill.type = "button"; pill.id = "v3editpill"; pill.textContent = "Edit";
  var menu = document.createElement("div"); menu.id = "v3editmenu"; menu.hidden = true;
  tc.appendChild(pill); tc.appendChild(menu);
  function isUp() { try { return !!(MP.curStamp && MP.curStamp.up); } catch (e) { return false; } }
  function close() { menu.hidden = true; }
  function iso(pl) { var d = new Date(pl && pl[2]); if (isNaN(d)) return ""; return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function showForm() {
    var pl = MP.curStamp, left = tc.querySelector(".dleft"); if (!pl || !left) return;
    var f = document.getElementById("v3tform"); if (f) f.remove();
    f = document.createElement("div"); f.id = "v3tform";
    f.innerHTML = '<label>Trip name<input id="v3tname" maxlength="70" autocomplete="off"></label><label>Date<input id="v3tdate" type="date"></label><div class="v3terr" id="v3terr"></div>';
    var g = left.querySelector("#dglobe"); left.insertBefore(f, g);
    document.getElementById("v3tname").value = pl[0]; document.getElementById("v3tdate").value = iso(pl);
  }
  async function finish() {
    var f = document.getElementById("v3tform");
    if (f && window.V3M && V3M.saveTripEdit) {
      var res; pill.disabled = true; pill.textContent = "Saving...";
      try { res = await V3M.saveTripEdit(document.getElementById("v3tname").value, document.getElementById("v3tdate").value); } catch (x) { res = { err: (x && x.message) || String(x) }; }
      pill.disabled = false;
      if (res && res.err) { pill.textContent = "Done"; var er = document.getElementById("v3terr"); if (er) er.textContent = res.err; return; }
      if (res && res.ok) { try { MP.showToast("Trip updated."); } catch (x) {} }
    }
    reorder(false);
  }
  function reorder(on) {
    tc.classList.toggle("v3reorder", on); pill.textContent = on ? "Done" : "Edit";
    var f = document.getElementById("v3tform"); if (f && !on) f.remove();
    var bar = document.getElementById("v3pbar"); if (bar && !on) bar.remove();
    if (on) showForm();
  }
  function open() {
    var up = isUp();
    var on = tc.querySelector(".ttab.on"), tab = on ? on.getAttribute("data-t") : "story";
    var lab = tab === "story" ? "Edit trip" : "Edit name, date & photos";
    menu.innerHTML = (up ? "" : '<button type="button" data-a="edit">' + lab + "</button>") + '<button type="button" data-a="del" class="d">' + (up ? "Delete plan" : "Delete trip") + "</button>";
    menu.hidden = false;
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !document.body.classList.contains("mob")) return;
    if (t.closest("#v3editpill")) { e.stopPropagation(); e.preventDefault(); if (tc.classList.contains("v3reorder")) { finish(); return; } if (!isUp()) { close(); var ps0 = tc.querySelector('.ttab[data-t="story"]'); if (ps0 && !ps0.classList.contains("on")) ps0.click(); reorder(true); return; } if (menu.hidden) open(); else close(); return; }
    var b = t.closest("#v3editmenu button");
    if (b) {
      e.stopPropagation(); e.preventDefault(); close();
      if (b.getAttribute("data-a") === "edit" && !isUp()) {
        var ps = tc.querySelector('.ttab[data-t="story"]'); if (ps) ps.click();
        reorder(true);
        try { MP.showToast("Edit the name or date, or tap a photo, then tap where it should go. Tap Done when finished."); } catch (x) {}
      } else if (b.getAttribute("data-a") === "edit") {
        var tab = tc.querySelector('.ttab[data-t="' + (isUp() ? "itin" : "blog") + '"]') || tc.querySelector(".ttab:last-child");
        if (tab) tab.click();
        var r = tc.querySelector(".dright"); if (r) { try { r.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (x) {} }
      } else {
        var d = document.getElementById("v3dt"); if (d) d.click();
        setTimeout(function () { var p = document.getElementById("v3dmg"); if (p) { try { p.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (x) {} } }, 50);
      }
      return;
    }
    if (!menu.hidden) close();
  }, true);
  new MutationObserver(function () { close(); }).observe(tc.querySelector("#dstamp") || tc, { childList: true });
  new MutationObserver(function () { var on = tc.querySelector(".ttab.on"); if (on && on.getAttribute("data-t") !== "story") reorder(false); if (tc.hidden) reorder(false); }).observe(tc, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });
})();

/* Phone country page: back button instead of the X, plus an Edit pill (Remove stamp). */
(function () {
  var MP = window.MP; if (!MP) return;
  var cc = document.getElementById("ccard"); if (!cc) return;
  var left = cc.querySelector(".dleft"); if (!left) return;
  var back = document.createElement("button"); back.type = "button"; back.id = "v3cback"; back.className = "tback"; back.innerHTML = "&#8249; Stamps";
  left.insertBefore(back, left.firstChild);
  var pill = document.createElement("button"); pill.type = "button"; pill.id = "v3ceditpill"; pill.textContent = "Edit";
  var menu = document.createElement("div"); menu.id = "v3ceditmenu"; menu.hidden = true;
  cc.appendChild(pill); cc.appendChild(menu);
  function close() { menu.hidden = true; }
  function decorate() {
    if (!cc.classList.contains("v3cedit")) return;
    var rows = cc.querySelectorAll("#ctrips .trow");
    for (var i = 0; i < rows.length; i++) if (!rows[i].querySelector(".v3trx")) { var x = document.createElement("span"); x.className = "v3trx"; x.setAttribute("role", "button"); x.setAttribute("aria-label", "Delete this trip"); rows[i].appendChild(x); }
    var ct = document.getElementById("ctrips");
    if (ct && !document.getElementById("v3crm")) { var b = document.createElement("button"); b.type = "button"; b.id = "v3crm"; b.textContent = "Remove the whole stamp"; ct.parentNode.insertBefore(b, ct.nextSibling); }
  }
  function setEdit(on) {
    cc.classList.toggle("v3cedit", on); pill.textContent = on ? "Done" : "Edit";
    if (on) decorate(); else { var r = document.getElementById("v3crm"); if (r) r.remove(); var xs = cc.querySelectorAll(".v3trx"); for (var i = 0; i < xs.length; i++) xs[i].remove(); }
  }
  new MutationObserver(function () { if (cc.classList.contains("v3cedit")) decorate(); }).observe(document.getElementById("ctrips") || cc, { childList: true });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !document.body.classList.contains("mob") || cc.hidden) return;
    if (t.closest("#v3cback")) { e.stopPropagation(); e.preventDefault(); var x = document.getElementById("cx"); if (x) x.click(); return; }
    if (t.closest("#v3ceditpill")) { e.stopPropagation(); e.preventDefault(); setEdit(!cc.classList.contains("v3cedit")); return; }
    var rm = t.closest("#v3crm");
    if (rm) { e.stopPropagation(); e.preventDefault(); try { var c = MP.curCountry; if (c && window.V3M) V3M.askRemove(c); } catch (x) { console.warn(x); } return; }
    var tx = t.closest(".v3trx");
    if (tx) {
      e.stopPropagation(); e.preventDefault();
      var row = tx.closest(".trow"), c2 = MP.curCountry, k = row && +row.getAttribute("data-k");
      if (c2 && c2.trips[k] && window.V3M) V3M.askDeleteTrip(c2.trips[k]);
      return;
    }
    if (cc.classList.contains("v3cedit") && t.closest("#ctrips .trow")) { e.stopPropagation(); e.preventDefault(); return; }   /* in Edit, tapping a trip does not open it */
    if (!menu.hidden) close();
  }, true);
  new MutationObserver(function () { if (cc.hidden && cc.classList.contains("v3cedit")) setEdit(false); }).observe(cc, { attributes: true, attributeFilter: ["hidden"] });
})();

/* Phone trip page: the Itinerary and Blog tabs are full pages (header collapses to back + title). */
(function () {
  var tc = document.getElementById("tcard"); if (!tc) return;
  var tabs = tc.querySelector(".ttabs"); if (!tabs) return;
  function sync() {
    var on = tabs.querySelector(".ttab.on");
    tc.classList.toggle("v3blog", !!on && on.getAttribute("data-t") === "blog");
    tc.classList.toggle("v3full", !!on && (on.getAttribute("data-t") === "itin" || on.getAttribute("data-t") === "blog"));
  }
  new MutationObserver(sync).observe(tabs, { attributes: true, attributeFilter: ["class"], subtree: true });
  new MutationObserver(function () { if (tc.hidden) tc.classList.remove("v3full", "v3blog"); else sync(); }).observe(tc, { attributes: true, attributeFilter: ["hidden"] });
  sync();
})();

/* "Story" is now the stamp ring, so the tab and the share toggle for the photos say "Photos". */
(function () {
  var t = document.querySelector('#tcard .ttab[data-t="story"]'); if (t) t.textContent = "Photos";
  var s = document.querySelector("#t-photos"); if (s && s.parentNode) { var sp = s.parentNode.querySelector("span"); if (sp) sp.textContent = "Photos"; }
})();

/* phone wording: the + on the stamp adds to the story */
(function () {
  var g = document.getElementById("pgrid"); if (!g) return;
  function fix() {
    if (!document.body.classList.contains("mob")) return;
    var n = g.parentNode && g.parentNode.querySelector(".pnote,.sample.note,.note");
    var els = g.parentNode ? g.parentNode.querySelectorAll("div,p,span") : [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.children.length === 0 && /Use Add to story/.test(e.textContent)) e.textContent = "Photos here stay on your trip. Tap the + on your stamp for photos that disappear after 24 hours.";
    }
  }
  new MutationObserver(fix).observe(g.parentNode, { childList: true, subtree: true }); fix();
})();


/* Edit mode: tap a photo to pick it up, tap another spot to move it there. */
(function () {
  var tc = document.getElementById("tcard"); if (!tc) return;
  var pick = -1;
  function bar(show) {
    var b = document.getElementById("v3pbar");
    if (!show) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement("div"); b.id = "v3pbar";
    b.innerHTML = '<span>Tap another spot to move it</span><button type="button" data-a="open">Caption / delete</button><button type="button" data-a="cancel">Cancel</button>';
    var r = tc.querySelector(".dright"); if (r) r.appendChild(b);
  }
  function clear() { pick = -1; var o = tc.querySelectorAll("#pgrid .ptile.v3pick"); for (var i = 0; i < o.length; i++) o[i].classList.remove("v3pick"); bar(false); }
  window.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !tc.classList.contains("v3reorder") || tc.classList.contains("v3sel")) return;
    var pb = t.closest("#v3pbar button");
    if (pb) {
      e.stopPropagation(); e.preventDefault();
      var tl = tc.querySelector("#pgrid .ptile.v3pick");
      if (pb.getAttribute("data-a") === "open" && tl && tl.onclick) { var go = tl; clear(); go.onclick(); } else clear();
      return;
    }
    var tile = t.closest("#pgrid .ptile"); if (!tile) return;
    e.stopPropagation(); e.preventDefault();
    var i = +tile.getAttribute("data-i"); if (isNaN(i)) return;
    if (pick < 0) { pick = i; tile.classList.add("v3pick"); return; }
    if (pick === i) { clear(); return; }
    var from = pick; clear();
    try { if (window.V3M && V3M.movePhoto) V3M.movePhoto(from, i); } catch (x) { console.warn(x); }
  }, true);
  new MutationObserver(function () { if (!tc.classList.contains("v3reorder")) clear(); }).observe(tc, { attributes: true, attributeFilter: ["class"] });
})();

/* Edit mode: press a photo and drag it onto another spot to move it there. */
(function () {
  var tc = document.getElementById("tcard"); if (!tc) return;
  var st = null, ghost = null, over = null, swallow = false, timer = 0;
  function tileAt(x, y) {
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) { if (els[i].classList && els[i].classList.contains("ptile") && tc.contains(els[i])) return els[i]; }
    return null;
  }
  function begin(e) {
    st.on = true;
    var r = st.tile.getBoundingClientRect();
    ghost = st.tile.cloneNode(true); ghost.className = "ptile v3ghost";
    ghost.style.cssText += ";position:fixed;left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;pointer-events:none;z-index:2147483000;margin:0";
    st.dx = st.lx - r.left; st.dy = st.ly - r.top;
    document.body.appendChild(ghost); st.tile.classList.add("v3drag");
    var pk = tc.querySelector("#pgrid .ptile.v3pick"); if (pk) pk.classList.remove("v3pick");
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (x) {}
  }
  function end() {
    clearTimeout(timer);
    if (ghost) { ghost.remove(); ghost = null; }
    if (st && st.tile) st.tile.classList.remove("v3drag");
    if (over) { over.classList.remove("v3over"); over = null; }
    st = null;
  }
  window.addEventListener("pointerdown", function (e) {
    if (!tc.classList.contains("v3reorder") || tc.classList.contains("v3sel") || (e.pointerType === "mouse" && e.button !== 0)) return;
    var tile = e.target && e.target.closest && e.target.closest("#pgrid .ptile"); if (!tile) return;
    tile.draggable = false;  /* stop the browser's own drag so our pointer drag works */
    var grip = !!(e.target.closest && e.target.closest(".v3grip"));
    st = { tile: tile, from: +tile.getAttribute("data-i"), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, on: false, id: e.pointerId, touch: e.pointerType !== "mouse" && !grip };
    if (st.touch) { var me = st; timer = setTimeout(function () { if (st === me && !me.on) begin(); }, 180); }  /* touch: press and hold, so normal swipes still scroll */
  }, true);
  window.addEventListener("pointermove", function (e) {
    if (!st || e.pointerId !== st.id) return;
    st.lx = e.clientX; st.ly = e.clientY;
    if (!st.on) {
      if (Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) < 8) return;
      if (st.touch) { clearTimeout(timer); st = null; return; }  /* moved before the hold: it is a scroll */
      begin(e);
    }
    e.preventDefault();
    ghost.style.left = (e.clientX - st.dx) + "px"; ghost.style.top = (e.clientY - st.dy) + "px";
    var t = tileAt(e.clientX, e.clientY);
    if (t !== over) { if (over) over.classList.remove("v3over"); over = (t && t !== st.tile) ? t : null; if (over) over.classList.add("v3over"); }
  }, { capture: true, passive: false });
  function up(e) {
    if (!st) return;
    var did = st.on, from = st.from, t = e.type === "pointerup" ? tileAt(e.clientX, e.clientY) : null;
    end();
    if (did) {
      swallow = true; setTimeout(function () { swallow = false; }, 400);
      var to = t ? +t.getAttribute("data-i") : -1;
      if (to > -1 && to !== from) { try { if (window.V3M && V3M.movePhoto) V3M.movePhoto(from, to); } catch (x) { console.warn(x); } }
    }
  }
  window.addEventListener("touchmove", function (e) { if (st && st.on && tc.classList.contains("v3reorder") && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });
  /* safety net: whatever happens, a finished touch or click ends any drag so scrolling is never left blocked */
  function release() { if (st) { var was = st.on; end(); if (was) { swallow = true; setTimeout(function () { swallow = false; }, 400); } } }
  window.addEventListener("touchend", release, true);
  window.addEventListener("touchcancel", release, true);
  window.addEventListener("mouseup", release, true);
  window.addEventListener("blur", release);
  new MutationObserver(function () { if (!tc.classList.contains("v3reorder")) end(); }).observe(tc, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  window.addEventListener("click", function (e) { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
})();

/* a small grip on each photo in edit mode: drag from it right away (no hold needed) */
(function () {
  var tc = document.getElementById("tcard"), g = document.getElementById("pgrid"); if (!tc || !g) return;
  function add() {
    if (!tc.classList.contains("v3reorder")) return;
    var ts = g.querySelectorAll(".ptile");
    for (var i = 0; i < ts.length; i++) if (!ts[i].querySelector(".v3grip")) { var e = document.createElement("i"); e.className = "v3grip"; e.textContent = "\u2807"; ts[i].appendChild(e); }
  }
  new MutationObserver(add).observe(g, { childList: true });
  new MutationObserver(add).observe(tc, { attributes: true, attributeFilter: ["class"] });
  add();
})();

/* Blog tab: a friendly empty state with a "Write one now" button instead of a bare empty editor. */
(function () {
  var tc = document.getElementById("tcard"), pane = document.getElementById("tp-blog"), ta = document.getElementById("story"), ti = document.getElementById("btitle");
  if (!tc || !pane || !ta || !ti) return;
  var writing = false;
  var box = document.createElement("div"); box.id = "v3be";
  box.innerHTML = '<div class="v3be-i" aria-hidden="true">\u270D\uFE0F</div><h3>This trip has no blog yet</h3>' +
    '<p>Right now it\u2019s a novel with no pages. What did you eat twice? Who did you meet? What went hilariously wrong? Future you will want every detail, and your friends might too.</p>' +
    '<button type="button" id="v3bewrite">Write one now</button><small>No pressure. Three sentences still count as a travel diary.</small>';
  pane.insertBefore(box, ti);
  function sync() {
    var empty = !String(ta.value || "").trim();
    var show = empty && !writing;
    tc.classList.toggle("v3blogempty", show);
  }
  box.addEventListener("click", function (e) {
    if (!e.target.closest("#v3bewrite")) return;
    writing = true; sync();
    setTimeout(function () { try { ta.focus(); } catch (x) {} }, 30);
  });
  ta.addEventListener("input", sync);
  new MutationObserver(function () { writing = false; sync(); }).observe(tc.querySelector("#dstamp") || tc, { childList: true });
  new MutationObserver(function () { var on = tc.querySelector(".ttab.on"); if (!on || on.getAttribute("data-t") !== "blog") { writing = false; } sync(); }).observe(tc.querySelector(".ttabs"), { attributes: true, subtree: true, attributeFilter: ["class"] });
  setInterval(sync, 700);  /* the story box is filled in when the trip loads */
  sync();
})();

/* Itinerary stops: the "Stop" label becomes a time you can set ("+ time" until you do). Own finished trips only. */
(function () {
  var MP = window.MP; if (!MP) return;
  var box = document.getElementById("itin"); if (!box) return;
  function nice(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m) return null; var h = +m[1], ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + m[2] + " " + ap; }
  function decorate() {
    if (!document.body.classList.contains("mob")) return;
    var pl = MP.curStamp; if (!pl || pl.up) return;
    var days = box.querySelectorAll(".iday");
    for (var di = 0; di < days.length; di++) {
      var rows = days[di].querySelectorAll(".istop");
      for (var si = 0; si < rows.length; si++) {
        var em = rows[si].querySelector("em"); if (!em || em.getAttribute("data-v3")) continue;
        var st = MP.ST[MP.key(pl)], s = st && st.days[di] && st.days[di].stops[si]; if (!s) continue;
        em.setAttribute("data-v3", "1"); em.setAttribute("data-di", di); em.setAttribute("data-si", si);
        if (!rows[si].querySelector(".v3sact")) {
          var ac = document.createElement("span"); ac.className = "v3sact";
          ac.innerHTML = '<button type="button" class="v3sed" aria-label="Edit stop"></button><button type="button" class="v3sx2" aria-label="Delete stop"></button>';
          rows[si].appendChild(ac);
        }
        var n = nice(s.t);
        if (n) { em.textContent = n; }
        else if (!s.t || s.t === "Stop") { em.textContent = "+ time"; em.classList.add("v3nt"); }
      }
    }
  }
  box.addEventListener("change", function (e) {
    var inp = e.target; if (!inp || !inp.classList || !inp.classList.contains("v3ti")) return;
    var em = inp.parentNode, di = +em.getAttribute("data-di"), si = +em.getAttribute("data-si");
    var pl = MP.curStamp, st = pl && MP.ST[MP.key(pl)], s = st && st.days[di] && st.days[di].stops[si]; if (!s) return;
    s.t = inp.value || "";
    try { MP.drawDetail(); } catch (x) { console.warn(x); }
  });
  new MutationObserver(decorate).observe(box, { childList: true });
  decorate();
})();


/* Itinerary: tap the time label to open the picker; tap a stop to edit or delete it (own finished trips). */
(function () {
  var MP = window.MP; if (!MP) return;
  var box = document.getElementById("itin"); if (!box) return;
  function ctx(row) {
    var pl = MP.curStamp; if (!pl || pl.up) return null;
    var day = row.closest(".iday"), days = box.querySelectorAll(".iday"), di = Array.prototype.indexOf.call(days, day);
    var rows = day.querySelectorAll(".istop"), si = Array.prototype.indexOf.call(rows, row);
    var st = MP.ST[MP.key(pl)], arr = st && st.days[di] && st.days[di].stops;
    return arr && arr[si] ? { arr: arr, si: si, s: arr[si] } : null;
  }
  var cur = null;   /* the row being edited */
  function startEdit(row, sp) {
    var k = ctx(row); if (!k) return;
    if (cur) finish(true);
    cur = { row: row, k: k };
    row.classList.add("v3ed");
    sp.innerHTML = '<input class="v3se" maxlength="200" autocomplete="off">';
    var inp = sp.querySelector(".v3se"); inp.value = k.s.x || "";
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (x) {} }, 20);
  }
  function finish(save) {
    if (!cur) return; var c = cur; cur = null;
    var inp = c.row.querySelector(".v3se"), v = inp ? inp.value.trim() : "";
    if (save && c.k) {
      if (!v) { c.k.arr.splice(c.k.si, 1); } else { c.k.s.x = v; }
    }
    try { MP.drawDetail(); } catch (x) { console.warn(x); }
  }

  /* Our own time sheet (the browser's time picker can't be styled) */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function closeTime() { var o = document.getElementById("v3tsheet"); if (o) o.remove(); }
  function openTime(em) {
    closeTime();
    var di = +em.getAttribute("data-di"), si = +em.getAttribute("data-si");
    var pl = MP.curStamp, st = pl && MP.ST[MP.key(pl)], s = st && st.days[di] && st.days[di].stops[si]; if (!s) return;
    var h = 9, m = 0, pm = false, had = false, mm = /^(\d{1,2}):(\d{2})$/.exec(s.t || "");
    if (mm) { had = true; var H = +mm[1]; m = +mm[2]; pm = H >= 12; h = H % 12 || 12; m = Math.round(m / 5) * 5; if (m === 60) m = 55; }
    var host = document.body, dt = document.getElementById("detail"), r = dt && dt.getBoundingClientRect();
    var o = document.createElement("div"); o.id = "v3tsheet";
    if (r && r.width) { o.style.left = r.left + "px"; o.style.width = r.width + "px"; o.style.right = "auto"; }
    var hh = "", i;
    for (i = 1; i <= 12; i++) hh += '<button type="button" data-h="' + i + '">' + i + '</button>';
    var mn = "";
    for (i = 0; i < 60; i += 5) mn += '<button type="button" data-m="' + i + '">' + pad(i) + '</button>';
    o.innerHTML = '<div class="v3tb"></div><div class="v3tp"><div class="v3tgrab"></div>' +
      '<div class="v3tshow"></div>' +
      '<div class="v3tl">Hour</div><div class="v3tg v3th">' + hh + '</div>' +
      '<div class="v3tl">Minute</div><div class="v3tg v3tm">' + mn + '</div>' +
      '<div class="v3tap"><button type="button" data-p="0">AM</button><button type="button" data-p="1">PM</button></div>' +
      '<div class="v3tact">' + (had ? '<button type="button" class="v3tclr">Clear time</button>' : '<button type="button" class="v3tclr">Cancel</button>') + '<button type="button" class="v3tok">Set time</button></div></div>';
    host.appendChild(o);
    function paint() {
      o.querySelectorAll("[data-h]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-h") === h); });
      o.querySelectorAll("[data-m]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-m") === m); });
      o.querySelectorAll("[data-p]").forEach(function (b) { b.classList.toggle("on", (b.getAttribute("data-p") === "1") === pm); });
      o.querySelector(".v3tshow").textContent = h + ":" + pad(m) + " " + (pm ? "PM" : "AM");
    }
    paint();
    o.addEventListener("click", function (e) {
      e.stopPropagation();
      var b = e.target.closest && e.target.closest("button,.v3tb"); if (!b) return;
      if (b.classList.contains("v3tb")) { closeTime(); return; }
      if (b.hasAttribute("data-h")) { h = +b.getAttribute("data-h"); paint(); return; }
      if (b.hasAttribute("data-m")) { m = +b.getAttribute("data-m"); paint(); return; }
      if (b.hasAttribute("data-p")) { pm = b.getAttribute("data-p") === "1"; paint(); return; }
      if (b.classList.contains("v3tclr")) { if (had) { s.t = ""; try { MP.drawDetail(); } catch (x) { console.warn(x); } } closeTime(); return; }
      if (b.classList.contains("v3tok")) {
        var H = h % 12 + (pm ? 12 : 0); s.t = pad(H) + ":" + pad(m);
        closeTime(); try { MP.drawDetail(); } catch (x) { console.warn(x); }
      }
    });
  }
  window.addEventListener("click", function (e) {
    if (!document.body.classList.contains("mob")) return;
    var t = e.target; if (!t || !t.closest) return;
    var em = t.closest("#itin .istop em");
    if (em) {
      if (em.getAttribute("data-v3")) { e.stopPropagation(); e.preventDefault(); openTime(em); }
      return;
    }
    var go = t.closest("#itin .v3sgo");
    if (go) {
      e.stopPropagation(); e.preventDefault();
      var grow = go.closest(".istop"), gk = grow && ctx(grow);
      if (gk) gk.arr.splice(gk.si, 1);
      cur = null; try { MP.drawDetail(); } catch (x) { console.warn(x); }
      return;
    }
    var keep = t.closest("#itin .v3skeep");
    if (keep) { e.stopPropagation(); e.preventDefault(); var kc = keep.closest(".v3sconf"); if (kc) kc.remove(); return; }
    var xb = t.closest("#itin .v3sx2");
    if (xb) {
      e.stopPropagation(); e.preventDefault();
      var xr = xb.closest(".istop"); if (!xr || xr.querySelector(".v3sconf")) return;
      var c = document.createElement("div"); c.className = "v3sconf";
      c.innerHTML = '<span class="v3sq">Delete this stop?</span><button type="button" class="v3skeep">Keep</button><button type="button" class="v3sgo">Delete</button>';
      xr.appendChild(c);
      return;
    }
    var eb = t.closest("#itin .v3sed");
    if (eb) {
      e.stopPropagation(); e.preventDefault();
      var er = eb.closest(".istop");
      if (er.classList.contains("v3ed")) { finish(true); return; }
      var esp = er.querySelector(":scope > span:not(.v3sact)"); if (esp) startEdit(er, esp);
      return;
    }
    var sp = t.closest("#itin .istop > span:not(.v3sact)");
    if (sp && !sp.querySelector(".v3se")) {
      e.stopPropagation(); e.preventDefault();
      startEdit(sp.parentNode, sp);
      return;
    }
    if (cur && !t.closest("#itin .istop.v3ed")) finish(true);
  }, true);
  box.addEventListener("pointerdown", function (e) { if (e.target.closest && e.target.closest(".v3sdel,.v3skeep,.v3sgo,.v3sed,.v3sx2")) e.preventDefault(); }, true);
  box.addEventListener("mousedown", function (e) { if (e.target.closest && e.target.closest(".v3sdel,.v3skeep,.v3sgo,.v3sed,.v3sx2")) e.preventDefault(); }, true);
  box.addEventListener("keydown", function (e) {
    if (!e.target.classList || !e.target.classList.contains("v3se")) return;
    if (e.key === "Enter") { e.preventDefault(); finish(true); } else if (e.key === "Escape") { finish(false); }
  }, true);
  box.addEventListener("focusout", function (e) { if (e.target.classList && e.target.classList.contains("v3se")) setTimeout(function () { if (cur && document.activeElement !== e.target) finish(true); }, 120); }, true);
})();

/* Photo grid: load pictures as they scroll into view (48 full-size originals at once swamp the connection, so the ones you can see came last). */
(function () {
  var MP = window.MP; if (!MP) return;
  var grid = document.getElementById("pgrid"); if (!grid || !window.IntersectionObserver) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      if (!en.isIntersecting) return;
      var t = en.target; io.unobserve(t);
      var u = t.getAttribute("data-v3bg"); if (!u) return;
      t.removeAttribute("data-v3bg");
      var im = new Image();
      im.onload = function () { t.style.backgroundImage = 'url("' + u + '")'; t.classList.add("v3ld"); };
      im.onerror = function () { t.style.backgroundImage = 'url("' + u + '")'; };
      im.src = u;
    });
  }, { rootMargin: "250px 0px" });
  function scan() {
    if (!document.body.classList.contains("mob")) return;
    var tiles = grid.querySelectorAll(".ptile:not([data-v3seen])");
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i]; t.setAttribute("data-v3seen", "1");
      var m = /url\((["']?)(.+?)\1\)/.exec(t.style.backgroundImage || ""); if (!m) continue;
      t.setAttribute("data-v3bg", m[2]); t.style.backgroundImage = "";
      io.observe(t);
    }
  }
  new MutationObserver(scan).observe(grid, { childList: true });
  scan();
})();


/* Edit trip: select photos and delete several at once (also finds the ones whose picture file is gone). */
(function () {
  var MP = window.MP; if (!MP) return;
  var tc = document.getElementById("tcard"), g = document.getElementById("pgrid"); if (!tc || !g) return;
  var bar = null, sel = {}, busy = false;
  function photos() { var pl = MP.curStamp, st = pl && MP.ST[MP.key(pl)]; return (st && st.photosList) || []; }
  function count() { return Object.keys(sel).length; }
  function ensureBar() {
    if (bar && bar.parentNode) return bar;
    bar = document.createElement("div"); bar.id = "v3selbar";
    g.parentNode.insertBefore(bar, g);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      e.stopPropagation(); e.preventDefault();
      var a = b.getAttribute("data-a");
      if (a === "start") { tc.classList.add("v3sel"); sel = {}; paint(); }
      else if (a === "cancel") { exit(); }
      else if (a === "broken") { findBroken(); }
      else if (a === "all") { photos().forEach(function (p, i) { sel[i] = 1; }); paint(); }
      else if (a === "del") { confirmDel(); }
      else if (a === "yes") { runDelete(); }
      else if (a === "no") { paint(); }
    });
    return bar;
  }
  function exit() { if (tc.classList.contains("v3sel")) tc.classList.remove("v3sel"); sel = {}; busy = false; paint(); }
  function paint(msg) {
    var on = tc.classList.contains("v3reorder");
    if (!on) { if (bar && bar.innerHTML) bar.innerHTML = ""; if (tc.classList.contains("v3sel")) tc.classList.remove("v3sel"); return; }
    ensureBar();
    var n = count();
    if (!tc.classList.contains("v3sel")) { bar.innerHTML = '<button type="button" data-a="start" class="v3sb">Select photos to delete</button>'; }
    else if (msg) { bar.innerHTML = '<span class="v3sm">' + msg + '</span>'; }
    else {
      bar.innerHTML = '<span class="v3sm">' + (n ? n + " selected" : "Tap photos to select") + '</span>' +
        '<button type="button" data-a="all" class="v3sb">All</button>' +
        '<button type="button" data-a="cancel" class="v3sb">Cancel</button>' +
        (n ? '<button type="button" data-a="del" class="v3sb red">Delete ' + n + '</button>' : "");
    }
    mark();
  }
  function confirmDel() {
    var n = count(); if (!n) return;
    bar.innerHTML = '<span class="v3sm">Delete ' + n + (n === 1 ? " photo" : " photos") + ' for good?</span><button type="button" data-a="no" class="v3sb">Keep</button><button type="button" data-a="yes" class="v3sb red">Delete</button>';
  }
  function mark() {
    var ts = g.querySelectorAll(".ptile"), sl = tc.classList.contains("v3sel");
    for (var i = 0; i < ts.length; i++) {
      var i2 = +ts[i].getAttribute("data-i");
      ts[i].classList.toggle("v3chk", sl && !!sel[i2]);
    }
  }
  window.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !tc.classList.contains("v3sel")) return;
    var tile = t.closest("#pgrid .ptile"); if (!tile) return;
    e.stopPropagation(); e.preventDefault();
    var i = +tile.getAttribute("data-i"); if (sel[i]) delete sel[i]; else sel[i] = 1;
    paint();
  }, true);
  function findBroken() {
    var L = photos(), bad = [], idx = 0, active = 0, done = 0;
    paint("Checking photos...");
    function next() {
      while (active < 6 && idx < L.length) {
        (function (i) {
          active++;
          var src = L[i].src;
          if (!src) { bad.push(i); active--; done++; return; }
          var im = new Image();
          im.onload = function () { active--; done++; fin(); };
          im.onerror = function () { bad.push(i); active--; done++; fin(); };
          im.src = src;
        })(idx++);
      }
      fin();
    }
    function fin() {
      if (done < L.length) { if (idx < L.length && active < 6) next(); return; }
      if (fin.d) return; fin.d = 1;
      sel = {}; bad.forEach(function (i) { sel[i] = 1; });
      paint();
      if (!bad.length) { try { MP.showToast("No broken photos found."); } catch (e) {} }
    }
    next();
  }
  async function runDelete() {
    if (busy) return; busy = true;
    var L = photos(), idxs = Object.keys(sel).map(Number).sort(function (a, b) { return b - a; });
    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB, S = window.V3S, ok = 0, fail = 0, gone = [];
    for (var k = 0; k < idxs.length; k++) {
      var ph = L[idxs[k]]; if (!ph || !ph.rec) continue;
      paint("Deleting " + (k + 1) + " of " + idxs.length + "...");
      try {
        var pid = ph.rec.cloudinary_public_id;
        if (pid && S && !(await S.stillUsed(pid, [ph.rec.id], []))) { try { await S.cloudDelete(pid); } catch (e) { /* the file may already be gone */ } }
        var r = await db.from("photos").delete().eq("id", ph.rec.id).select("id");
        if (r.error) throw r.error;
        ok++; gone.push(ph);
      } catch (e) { fail++; console.warn("photo delete", e); }
    }
    var pl = MP.curStamp, st = pl && MP.ST[MP.key(pl)];
    if (st) st.photosList = st.photosList.filter(function (p) { return gone.indexOf(p) < 0; });
    busy = false; sel = {}; if (tc.classList.contains("v3sel")) tc.classList.remove("v3sel");
    if (fail) { try { MP.showToast(ok + " deleted, " + fail + " could not be deleted. Reload to see what is left."); } catch (e) {} }
    else { try { MP.showToast(ok + (ok === 1 ? " photo deleted." : " photos deleted.")); } catch (e) {} }
    try { MP.drawDetail(); } catch (e) {}
    setTimeout(function () { paint(); }, 50);
  }
  new MutationObserver(function () { paint(); }).observe(tc, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(function () { if (tc.classList.contains("v3sel")) mark(); }).observe(g, { childList: true });
})();

/* On the phone, the desktop book's hidden buttons must never catch taps meant for the app on top of them
   (they test where a tap landed on screen, not what was tapped). Only count a hit if the tap really was on that element. */
(function () {
  var MP = window.MP; if (!MP || !MP.hitAt || MP.hitAt.v3safe) return;
  var orig = MP.hitAt;
  var safe = function (e, sel) {
    var r = orig(e, sel);
    if (r && document.body.classList.contains("mob") && e && e.target && e.target.nodeType === 1 && !(r === e.target || r.contains(e.target))) return null;
    return r;
  };
  safe.v3safe = true;
  MP.hitAt = safe;
})();

/* Country page: same boxed stamp card as a friend's country page (no flag, no rough stamp). */
(function () {
  var MP = window.MP; if (!MP) return;
  var cc = document.getElementById("ccard"), nm = document.getElementById("cname"); if (!cc || !nm) return;
  var left = cc.querySelector(".dleft"); if (!left) return;
  var card = document.createElement("div"); card.className = "mfcard v3ccard"; left.insertBefore(card, left.firstChild);
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sync() {
    var c = null; try { c = MP.curCountry; } catch (e) {}
    if (!c || !c.name) return;
    var n = 0; try { n = c.trips.filter(function (t) { return !(typeof MP.isBare === "function" && MP.isBare(t)); }).length; } catch (e) {}
    var name = c.name === "USA" ? "United States" : c.name;
    var sub = (n ? n + (n === 1 ? " trip" : " trips") + " \u00b7 " : "") + "since " + c.since;
    card.style.setProperty("--c", window.V3MobPal ? window.V3MobPal(c.name) : "#8a6f2c");
    card.className = "mfcard v3ccard" + (name.length > 13 ? " lg" : "");
    card.innerHTML = "<b>" + esc(name) + "</b><span>" + esc(sub) + "</span>";
  }
  new MutationObserver(sync).observe(nm, { childList: true, characterData: true, subtree: true });
  new MutationObserver(function () { if (!cc.hidden) sync(); }).observe(cc, { attributes: true, attributeFilter: ["hidden"] });
  sync();
})();
