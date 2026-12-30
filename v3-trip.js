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
