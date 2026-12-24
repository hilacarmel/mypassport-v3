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

    /* ---------- load ---------- */
    async function load(places) {
        if (!ME) return;
        var ids = places.map(function (p) { return p.tid; }).filter(Boolean);
        if (!ids.length) return;
        var dr = await db.from("itinerary_days").select("id,trip_id,day_number,city").in("trip_id", ids).order("day_number", { ascending: true });
        if (dr.error) { console.warn("itinerary days", dr.error); return; }
        var days = dr.data || [];
        if (!days.length) return;
        var ar = await db.from("itinerary_activities").select("id,day_id,title,activity_time,location,sort_order").in("day_id", days.map(function (d) { return d.id; })).order("sort_order", { ascending: true });
        if (ar.error) { console.warn("itinerary activities", ar.error); return; }
        var acts = {};
        (ar.data || []).forEach(function (a) { (acts[a.day_id] = acts[a.day_id] || []).push(a); });
        places.forEach(function (pl) {
            if (!pl.tid) return;
            var mine = days.filter(function (d) { return d.trip_id === pl.tid; });
            if (!mine.length) return;
            var st = ST[key(pl)]; if (!st) return;
            st.days = mine.map(function (d, i) {
                var city = String(d.city || "").trim();
                return {
                    id: d.id, label: "DAY " + (d.day_number || i + 1) + (city ? " \u00b7 " + city.toUpperCase() : ""),
                    stops: (acts[d.id] || []).map(function (a) {
                        var loc = String(a.location || "").trim();
                        return { id: a.id, t: hhmm(a.activity_time), x: String(a.title || "") + (loc ? " \u00b7 " + loc : "") };
                    })
                };
            });
        });
        try { if (!$id("detail").hidden) drawDetail(); } catch (e) {}
    }

    /* ---------- save (days and stops that have no id yet) ---------- */
    async function saveItin(pl) {
        var st = ST[key(pl)];
        if (!st || !ME || pl.up || !pl.did) return;
        var days = st.days || [];
        var need = days.some(function (d, i) { return (!d.id && (d.stops.length || i > 0 || days.length > 1)) || d.stops.some(function (s) { return !s.id; }); });
        if (!need) return;
        var tid = await V3S.ensureTrip(pl);
        for (var i = 0; i < days.length; i++) {
            var d = days[i];
            if (!d.id) {
                if (!(d.stops.length || i > 0 || days.length > 1)) continue;
                var r = await db.from("itinerary_days").insert({ trip_id: tid, day_number: i + 1, city: "" }).select("id").single();
                if (r.error) throw r.error;
                d.id = r.data.id;
            }
            for (var j = 0; j < d.stops.length; j++) {
                var s = d.stops[j];
                if (s.id) continue;
                var row = { day_id: d.id, title: s.x, sort_order: j };
                if (/^\d{1,2}:\d{2}$/.test(s.t || "")) row.activity_time = s.t;
                var a = await db.from("itinerary_activities").insert(row).select("id").single();
                if (a.error) throw a.error;
                s.id = a.data.id;
            }
        }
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

    window.V3I = { start: function (u) { ME = u; }, load: function (p) { return load(p).catch(function (e) { console.warn("itinerary load failed", e); }); } };

    } // with
})();
