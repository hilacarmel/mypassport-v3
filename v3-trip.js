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
  function open() {
    var up = isUp();
    menu.innerHTML = '<button type="button" data-a="edit">' + (up ? "Edit plan" : "Edit trip") + '</button><button type="button" data-a="del" class="d">' + (up ? "Delete plan" : "Delete trip") + "</button>";
    menu.hidden = false;
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !document.body.classList.contains("mob")) return;
    if (t.closest("#v3editpill")) { e.stopPropagation(); e.preventDefault(); if (menu.hidden) open(); else close(); return; }
    var b = t.closest("#v3editmenu button");
    if (b) {
      e.stopPropagation(); e.preventDefault(); close();
      if (b.getAttribute("data-a") === "edit") {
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
  new MutationObserver(close).observe(tc.querySelector("#dstamp") || tc, { childList: true });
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
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !document.body.classList.contains("mob") || cc.hidden) return;
    if (t.closest("#v3cback")) { e.stopPropagation(); e.preventDefault(); var x = document.getElementById("cx"); if (x) x.click(); return; }
    if (t.closest("#v3ceditpill")) {
      e.stopPropagation(); e.preventDefault();
      if (menu.hidden) { menu.innerHTML = '<button type="button" data-a="rm" class="d">Remove stamp</button>'; menu.hidden = false; } else close();
      return;
    }
    var b = t.closest("#v3ceditmenu button");
    if (b) {
      e.stopPropagation(); e.preventDefault(); close();
      { try { var c = MP.curCountry; if (c && window.V3M) V3M.askRemove(c); } catch (x) { console.warn(x); } }
      return;
    }
    if (!menu.hidden) close();
  }, true);
  new MutationObserver(function () { if (cc.hidden) close(); }).observe(cc, { attributes: true, attributeFilter: ["hidden"] });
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
