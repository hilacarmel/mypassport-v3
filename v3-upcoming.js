/* MyPassport V3: upcoming trips and plans on real data.
   upcoming_trips + itinerary_days + itinerary_activities (all owned by you).
   "I went!" turns the plan into a stamp, copies the itinerary onto it and archives the plan. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;
    var ME = null, KT = {}, chain = Promise.resolve(), timer = null, loaded = false;

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function iso(ms) { var d = new Date(ms); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function fromIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; }
    function ctryByWorld(n) { return ctryList().filter(function (c) { return c.n === n; })[0]; }
    function ctryByDb(n) { return ctryList().filter(function (c) { return c.disp === n || c.n === n || c.label === n; })[0]; }
    function setRange(t) {
        var ds = t.dates.slice().sort(function (a, b) { return a - b; });
        t.range = ds.length ? (ds.length > 1 && fmtD(new Date(ds[0])) !== fmtD(new Date(ds[ds.length - 1])) ? fmtD(new Date(ds[0])) + " - " + fmtD(new Date(ds[ds.length - 1])) : fmtD(new Date(ds[0]))) : "DATES TBD";
    }
    function sigOf(t) {
        var ds = t.dates.slice().sort(function (a, b) { return a - b; });
        return [t[0], t[1], ds.length ? iso(ds[0]) : "", ds.length ? iso(ds[ds.length - 1]) : ""].join("|");
    }

    /* ---------- load ---------- */
    async function load() {
        var r = await db.from("upcoming_trips").select("id,country_name,country_code,title,start_date,end_date,cities").eq("user_id", ME.id).is("completed_at", null).order("created_at", { ascending: true });
        if (r.error) { console.warn("upcoming", r.error); return; }
        var rows = r.data || [];
        if (!rows.length) { loaded = true; return; }
        var ids = rows.map(function (x) { return x.id; });
        var dr = await db.from("itinerary_days").select("id,trip_id,day_number,city,notes").in("trip_id", ids).order("day_number", { ascending: true });
        var days = (dr && dr.data) || [];
        var ar = days.length ? await db.from("itinerary_activities").select("id,day_id,title,notes,sort_order").in("day_id", days.map(function (d) { return d.id; })).order("sort_order", { ascending: true }) : { data: [] };
        var acts = {}; ((ar && ar.data) || []).forEach(function (a) { (acts[a.day_id] = acts[a.day_id] || []).push(a); });
        rows.forEach(function (x) {
            var c = ctryByDb(x.country_name); if (!c) return;
            var city = String(x.cities || x.title || "").trim();
            var pq = placeFor(c, city === c.disp ? "" : city, "");
            var t = [pq[0], c.n, "UPCOMING", pq[3], pq[4]];
            t.up = true; t.dates = [];
            var s = fromIso(x.start_date), e = fromIso(x.end_date);
            if (s != null) t.dates.push(s);
            if (e != null && e !== s) t.dates.push(e);
            setRange(t);
            t.utid = x.id; t._sig = sigOf(t);
            var st = upState(t); st.days = [];
            days.filter(function (d) { return d.trip_id === x.id; }).forEach(function (d, i) {
                var ms = fromIso(d.notes);
                var day = { id: d.id, label: ms != null ? fmtDay(new Date(ms)) : "DAY " + (i + 1), d: ms != null ? ms : 9e15, stops: [], _num: d.day_number, _notes: d.notes || "" };
                (acts[d.id] || []).forEach(function (a) {
                    var plan = a.notes === "Plan";
                    var stop = { id: a.id, t: plan ? "Plan" : "", x: a.title };
                    day.stops.push(stop);
                    if (plan) {
                        (USEREV[c.n] = USEREV[c.n] || []).push([a.title, t[0], ms != null ? fmtDay(new Date(ms)) : "DATE TBD", "Plan", [], true, { trip: t, day: day, stop: stop, time: ms }]);
                    }
                });
                st.days.push(day);
            });
            UPT.push(t); KT[x.id] = t;
        });
        loaded = true;
        syncUpLegend();
    }

    /* ---------- save ---------- */
    async function syncOne(t) {
        var ds = t.dates.slice().sort(function (a, b) { return a - b; });
        var row = { title: t[0], cities: t[0], start_date: ds.length ? iso(ds[0]) : null, end_date: ds.length ? iso(ds[ds.length - 1]) : null };
        if (!t.utid) {
            var c = ctryByWorld(t[1]); if (!c) throw new Error("Unknown country " + t[1]);
            row.user_id = ME.id; row.country_name = c.disp; row.country_code = CISO[c.n];
            var r = await db.from("upcoming_trips").insert(row).select("id").single();
            if (r.error) throw r.error;
            t.utid = r.data.id; KT[t.utid] = t; t._sig = sigOf(t);
        } else if (t._sig !== sigOf(t)) {
            var u = await db.from("upcoming_trips").update(row).eq("id", t.utid).eq("user_id", ME.id).select("id");
            if (u.error) throw u.error;
            t._sig = sigOf(t);
        }
        var st = upState(t), days = st.days || [];
        /* removed days and stops */
        var present = {}; days.forEach(function (d) { if (d.id) present[d.id] = d; });
        var known = t._dkmap || (t._dkmap = {});
        for (var id in known) {
            if (!present[id]) {
                var a1 = await db.from("itinerary_activities").delete().eq("day_id", id); if (a1.error) throw a1.error;
                var d1 = await db.from("itinerary_days").delete().eq("id", id); if (d1.error) throw d1.error;
                delete known[id];
            }
        }
        for (var i = 0; i < days.length; i++) {
            var d = days[i];
            var notes = d.d && d.d < 9e15 ? iso(d.d) : "";
            if (!d.id) {
                var ins = await db.from("itinerary_days").insert({ trip_id: t.utid, day_number: i + 1, city: "", notes: notes }).select("id").single();
                if (ins.error) throw ins.error;
                d.id = ins.data.id; d._num = i + 1; d._notes = notes;
            } else if (d._num !== i + 1 || (d._notes || "") !== notes) {
                var up = await db.from("itinerary_days").update({ day_number: i + 1, notes: notes }).eq("id", d.id).select("id");
                if (up.error) throw up.error;
                d._num = i + 1; d._notes = notes;
            }
            known[d.id] = 1;
            var sk = d._sk || (d._sk = {}), here = {};
            d.stops.forEach(function (s) { if (s.id) here[s.id] = 1; });
            for (var sid in sk) {
                if (!here[sid]) { var da = await db.from("itinerary_activities").delete().eq("id", sid); if (da.error) throw da.error; delete sk[sid]; }
            }
            for (var j = 0; j < d.stops.length; j++) {
                var s = d.stops[j];
                if (!s.id) {
                    var ai = await db.from("itinerary_activities").insert({ day_id: d.id, title: s.x, notes: s.t === "Plan" ? "Plan" : "", sort_order: j }).select("id").single();
                    if (ai.error) throw ai.error;
                    s.id = ai.data.id;
                }
                sk[s.id] = 1;
            }
        }
    }
    async function syncAll() {
        if (!ME || !loaded) return;
        var list = UPT.slice();
        for (var i = 0; i < list.length; i++) {
            if (list[i]._went) continue;
            await syncOne(list[i]);
        }
        /* plans that were removed */
        var ids = Object.keys(KT);
        for (var k = 0; k < ids.length; k++) {
            var t = KT[ids[k]];
            if (UPT.indexOf(t) >= 0 || t._went) continue;
            var dd = await db.from("itinerary_days").select("id").eq("trip_id", t.utid);
            var dids = ((dd && dd.data) || []).map(function (x) { return x.id; });
            if (dids.length) { var da = await db.from("itinerary_activities").delete().in("day_id", dids); if (da.error) throw da.error; }
            var dx = await db.from("itinerary_days").delete().eq("trip_id", t.utid); if (dx.error) throw dx.error;
            var tx = await db.from("upcoming_trips").delete().eq("id", t.utid).eq("user_id", ME.id); if (tx.error) throw tx.error;
            delete KT[ids[k]];
        }
    }
    function queue() {
        clearTimeout(timer);
        timer = setTimeout(function () {
            chain = chain.then(syncAll).catch(function (e) { toast("Could not save your upcoming trip: " + errText(e)); });
        }, 350);
    }

    var _sl = syncUpLegend;
    syncUpLegend = function () { var r = _sl.apply(this, arguments); queue(); return r; };
    var _dd = drawDetail;
    drawDetail = function () { var r = _dd.apply(this, arguments); try { if (curStamp && curStamp.up) queue(); } catch (e) {} return r; };

    /* ---------- "I went!" ---------- */
    var wentBusy = false;
    addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#dwent");
        if (!b || !curStamp || !curStamp.up || wentBusy) return;
        var t = curStamp, st = upState(t), days = st.days;
        t._went = 1; wentBusy = true;
        setTimeout(function () { finishWent(t, days).catch(function (err) { toast("Could not archive the plan: " + errText(err)); }).then(function () { wentBusy = false; }); }, 400);
    }, true);
    async function finishWent(t, days) {
        chain = chain.then(function () { return null; });
        await chain;
        if (!t.utid) { /* never saved, nothing to archive */ return; }
        var pl = null, tries = 0;
        while (tries++ < 60) {
            pl = cur.places.filter(function (p) { return p[0] === t[0] && p.tid; })[0];
            if (pl) break;
            await new Promise(function (r) { setTimeout(r, 250); });
        }
        if (!pl) throw new Error("the new stamp was not saved yet");
        var text = window.V3I && V3I.serialize ? V3I.serialize(days) : "";
        if (text) {
            var u1 = await db.from("trips").update({ itinerary: text }).eq("id", pl.tid).eq("user_id", ME.id).select("id");
            if (u1.error) throw u1.error;
            var s2 = ST[key(pl)]; if (s2) s2._itinSaved = text;
        }
        var u2 = await db.from("upcoming_trips").update({ completed_trip_id: pl.tid }).eq("id", t.utid).eq("user_id", ME.id).select("id");
        if (u2.error) throw u2.error;
        var r = await db.rpc("set_trip_planner_archived", { requested_trip_id: t.utid, archive_planner: true });
        if (r.error) throw r.error;
        delete KT[t.utid];
    }

    window.V3U = {
        start: function (u) { ME = u; load().catch(function (e) { loaded = true; console.warn("upcoming load failed", e); }); }
    };

    } // with
})();
