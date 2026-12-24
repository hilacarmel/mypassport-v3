/* MyPassport V3: own Itinerary tab -> itinerary_days / itinerary_activities,
   and the Blog title -> trips.title. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;
    var ME = null, chain = Promise.resolve();

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function hhmm(t) { return t ? String(t).slice(0, 5) : ""; }

    /* The itinerary is kept as plain text in trips.itinerary:
         DAY 1 - CITY
         09:30 Beach
         Pier 39
       (the planner tables belong to upcoming trips, not finished ones). */
    function parse(text) {
        var days = [];
        String(text || "").split(/\r?\n/).forEach(function (raw) {
            var line = raw.trim(); if (!line) return;
            var m = line.match(/^DAY\s*\d+\s*(?:[\u00b7\-:]\s*(.*))?$/i);
            if (m) { days.push({ city: (m[1] || "").trim(), stops: [] }); return; }
            if (!days.length) days.push({ city: "", stops: [] });
            var t = line.match(/^(\d{1,2}:\d{2})\s+(.+)$/);
            days[days.length - 1].stops.push(t ? { t: t[1], x: t[2] } : { t: "", x: line });
        });
        days.forEach(function (d, i) { d.label = "DAY " + (i + 1) + (d.city ? " \u00b7 " + d.city.toUpperCase() : ""); });
        return days.length ? days : [{ stops: [] }];
    }
    function serialize(days) {
        var out = [];
        (days || []).forEach(function (d, i) {
            var empty = !d.stops.length && days.length === 1;
            if (empty) return;
            out.push("DAY " + (i + 1) + (d.city ? " \u00b7 " + d.city : ""));
            d.stops.forEach(function (s) { out.push((/^\d{1,2}:\d{2}$/.test(s.t || "") ? s.t + " " : "") + String(s.x || "").replace(/\s*\n\s*/g, " ")); });
        });
        return out.join("\n");
    }

    /* ---------- load ---------- */
    function load(places) {
        if (!ME) return Promise.resolve();
        places.forEach(function (pl) {
            var st = ST[key(pl)]; if (!st) return;
            var txt = pl.itin || "";
            if (txt.trim()) st.days = parse(txt);
            st._itinSaved = serialize(st.days);
        });
        try { if (!$id("detail").hidden) drawDetail(); } catch (e) {}
        return Promise.resolve();
    }

    /* ---------- save ---------- */
    async function saveItin(pl) {
        var st = ST[key(pl)];
        if (!st || !ME || pl.up || !pl.did) return;
        var txt = serialize(st.days);
        if (txt === (st._itinSaved || "")) return;
        var tid = await V3S.ensureTrip(pl);
        var r = await db.from("trips").update({ itinerary: txt }).eq("id", tid).eq("user_id", ME.id).select("id");
        if (r.error) throw r.error;
        st._itinSaved = txt;
    }
    function queueItin(pl) {
        chain = chain.then(function () { return saveItin(pl); }).catch(function (e) { toast("Could not save your itinerary: " + errText(e)); });
    }

    var _dd = drawDetail;
    drawDetail = function () {
        var r = _dd.apply(this, arguments);
        try { if (curStamp && !curStamp.up) queueItin(curStamp); } catch (e) {}
        return r;
    };

    /* A stop that was typed but not confirmed with Enter is kept when you click elsewhere. */
    document.addEventListener("keydown", function (e) {
        var i = e.target; if (!i || !i.classList || !i.classList.contains("iinp")) return;
        if (e.key === "Enter") i._done = 1; else if (e.key === "Escape") i._esc = 1;
    }, true);
    document.addEventListener("focusout", function (e) {
        var i = e.target; if (!i || !i.classList || !i.classList.contains("iinp") || i._done || i._esc) return;
        var v = i.value.trim(); if (!v || !curStamp) return;
        var box = i.parentNode, di = box ? +box.getAttribute("data-d") : -1, st = ST[key(curStamp)];
        if (!st || !st.days[di]) return;
        i._done = 1;
        st.days[di].stops.push({ t: "", x: v });
        drawDetail();
    }, true);

    /* ---------- blog title -> trips.title ---------- */
    var titleT = null, titlePl = null;
    async function flushTitle() {
        clearTimeout(titleT); titleT = null;
        var pl = titlePl; if (!pl || !ME) return; titlePl = null;
        var st = ST[key(pl)]; if (!st) return;
        try {
            var tid = await V3S.ensureTrip(pl);
            var g = await db.from("trips").select("cities").eq("id", tid).eq("user_id", ME.id).maybeSingle();
            if (g.error) throw g.error;
            var upd = { title: (st.btitle || "").trim() || pl[0] };
            /* the place name comes from cities first, so keep it fixed before the title changes */
            if (!String((g.data && g.data.cities) || "").trim()) upd.cities = pl[0];
            var r = await db.from("trips").update(upd).eq("id", tid).eq("user_id", ME.id).select("id");
            if (r.error) throw r.error;
        } catch (e) { toast("Could not save the blog title: " + errText(e)); }
    }
    var bt = $id("btitle");
    if (bt) {
        bt.addEventListener("input", function () { titlePl = curStamp; clearTimeout(titleT); titleT = setTimeout(flushTitle, 900); });
        bt.addEventListener("blur", function () { if (titlePl) flushTitle(); });
    }
    addEventListener("pagehide", function () { if (titlePl) flushTitle(); });

    window.V3I = { serialize: serialize, start: function (u) { ME = u; }, load: function (p) { return load(p).catch(function (e) { console.warn("itinerary load failed", e); }); } };

    } // with
})();
