/* MyPassport V3: events posted by travelers (phone), on real data.
   Tables: events, event_going, event_going_counts() (SQL already run by the owner).
   - Post an event for a city: friends only, or any signed-in traveler
   - "+ Going" / "Going" and "N travelers going"
   - Events show in the existing country sheet list (ON NOW & COMING UP)
   Live events from outside services come later; nothing here is invented. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;
    var ME = null, LOADED = {}, DBK = {}, PF = { open: 0, busy: 0, err: "", f: { t: "", c: "", s: "", e: "", vis: "friends" } }, ARM = { k: "", tm: 0 };
    var MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

    function isMob() { return document.body.classList.contains("mob"); }
    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function dbName(name) { var c = ctryByName(name); return c ? c.disp : name; }
    function pd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; }
    function fmtEv(s, e) {
        var a = pd(s), b = pd(e); if (!a) return "";
        if (!b || (b.y === a.y && b.m === a.m && b.d === a.d)) return a.d + " " + MON[a.m];
        if (b.y === a.y && b.m === a.m) return a.d + "-" + b.d + " " + MON[a.m];
        return a.d + " " + MON[a.m] + " - " + b.d + " " + MON[b.m];
    }
    function evWhen(iso) { var a = pd(iso); return a ? a.d + " " + MON[a.m] + " " + a.y : ""; }
    /* itinerary: the event becomes a regular stop on the upcoming trip for that city (created if needed) */
    function tripFor(name, city) { return UPT.filter(function (x) { return String(x[0]).toLowerCase() === String(city).toLowerCase() && x[1] === name; })[0] || null; }
    function addToItin(name, city, title, startsOn) {
        if (findStop(name, city, title)) return;
        var ref = addUpPlan(name, city, evWhen(startsOn), title);
        if (ref && ref.stop) ref.stop.t = "";   // a normal stop, not a "Plan" card: the event card already shows it
        syncUpLegend();
    }
    function findStop(name, city, title) {
        var t = tripFor(name, city); if (!t) return null;
        var days = (upState(t).days || []);
        for (var i = 0; i < days.length; i++) for (var j = 0; j < days[i].stops.length; j++) {
            if (days[i].stops[j].x === title) return { trip: t, day: days[i], stop: days[i].stops[j], time: days[i].d < 9e15 ? days[i].d : null };
        }
        return null;
    }
    function removeFromItin(name, city, title) {
        var ref = findStop(name, city, title); if (!ref) return;
        delUpPlan(ref); syncUpLegend();
    }
    function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

    async function loadEvents(name, force) {
        if (!ME) return;
        var L = LOADED[name], now = Date.now();
        if (!force && L && (L.busy || now - L.t < 45000)) return;
        L = LOADED[name] = { busy: 1, t: now, sig: (L && L.sig) || "" };
        try {
            var dn = dbName(name), td = today();
            var r = await db.from("events").select("*").eq("country_name", dn).order("starts_on", { ascending: true }).limit(60);
            if (r.error) throw r.error;
            var rows = (r.data || []).filter(function (x) { return (x.ends_on || x.starts_on) >= td; });
            var ids = rows.map(function (x) { return x.id; }), going = [], counts = {};
            if (ids.length) {
                var g = await db.from("event_going").select("event_id,user_id").in("event_id", ids); going = (g && g.data) || [];
                try { var c = await db.rpc("event_going_counts", { p_ids: ids }); ((c && c.data) || []).forEach(function (x) { counts[x.event_id] = x.going; }); } catch (e2) { console.warn("counts", e2); }
            }
            var byId = {}; (cur.friends || []).forEach(function (f) { var d = FD[f[0]]; if (d && d.fid) byId[d.fid] = f[0]; });
            Object.keys(DBK).forEach(function (k) { if (k.indexOf(name + "|") === 0) { delete DBK[k]; delete GOING[k]; } });
            var seen = {};
            var list = rows.map(function (x) {
                var t = x.title; while (seen[t]) t += "\u200b"; seen[t] = 1;
                var mine = x.user_id === ME.id, names = [], iGo = mine;
                going.forEach(function (gr) { if (gr.event_id !== x.id) return; if (gr.user_id === ME.id) iGo = true; else if (byId[gr.user_id] && names.indexOf(byId[gr.user_id]) < 0) names.push(byId[gr.user_id]); });
                var poster = mine ? "Yours" : (byId[x.user_id] ? byId[x.user_id].split(" ")[0] + "\u2019s event" : "Traveler event");
                var key = name + "|" + t;
                DBK[key] = { id: x.id, mine: mine, going: iGo, cnt: counts[x.id] || 0, fr: names.length, city: x.city, title: x.title, starts: x.starts_on };
                if (iGo && !mine) GOING[key] = 1;
                return [t, x.city, fmtEv(x.starts_on, x.ends_on), poster, names, mine, { evid: x.id }];
            });
            if (list.length) EV[name] = list; else delete EV[name];
            var sig = JSON.stringify(list.map(function (e) { return [e[0], e[2], e[4], e[5], DBK[name + "|" + e[0]].going, DBK[name + "|" + e[0]].cnt]; }));
            var changed = sig !== L.sig; L.sig = sig;
            L.busy = 0; L.t = Date.now();
            if (changed && !PF.open && gcopen && gcfeat && gcfeat.n === name) renderGC(gcfeat);
        } catch (e) {
            console.warn("events", e); L.busy = 0; L.t = Date.now();
        }
    }

    /* ---------- going / remove ---------- */
    var _tg = toggleGoing;
    toggleGoing = function (key) {
        var d = DBK[key];
        if (!d) return _tg.apply(this, arguments);
        var cn = key.split("|")[0];
        if (d.mine) {
            if (ARM.k !== key) {
                ARM.k = key; clearTimeout(ARM.tm); ARM.tm = setTimeout(function () { ARM.k = ""; paint(); }, 4000);
                toast("Tap Remove again to delete this event for everyone."); paint(); return;
            }
            ARM.k = ""; clearTimeout(ARM.tm);
            db.from("events").delete().eq("id", d.id).then(function (r) {
                if (r.error) { toast("Could not remove it: " + errText(r.error)); return; }
                try { removeFromItin(cn, d.city, d.title); } catch (e3) {}
                toast("Event removed"); loadEvents(cn, true);
            });
            return;
        }
        var want = !d.going; d.going = want; if (want) GOING[key] = 1; else delete GOING[key];
        d.cnt = Math.max(0, d.cnt + (want ? 1 : -1)); paint();
        var q = want ? db.from("event_going").insert({ event_id: d.id, user_id: ME.id }) : db.from("event_going").delete().eq("event_id", d.id).eq("user_id", ME.id);
        q.then(function (r) {
            if (r.error) { d.going = !want; if (d.going) GOING[key] = 1; else delete GOING[key]; d.cnt = Math.max(0, d.cnt + (want ? -1 : 1)); paint(); toast("Could not save: " + errText(r.error)); return; }
            try {
                if (want) { addToItin(cn, d.city, d.title, d.starts); toast("Added to your " + d.city + " itinerary"); }
                else { removeFromItin(cn, d.city, d.title); toast("Removed from your itinerary"); }
            } catch (e3) { console.warn("itinerary", e3); toast(want ? "You\u2019re going, but it could not be added to your itinerary." : "Removed"); }
            loadEvents(cn, true);
        });
    };
    function paint() { try { if (gcopen && gcfeat) renderGC(gcfeat); } catch (e) {} }

    /* ---------- post form ---------- */
    function formHtml(name) {
        var disp = name === "United States of America" ? "United States" : name, f = PF.f;
        return '<div class="v3pf"><div class="v3pft">Post an event in <b>' + esc(disp) + '</b></div>' +
            '<input class="v3pi" id="v3p-t" maxlength="80" autocomplete="off" placeholder="What\u2019s happening? e.g. Fado night in Alfama" value="' + esc(f.t) + '">' +
            '<input class="v3pi" id="v3p-c" maxlength="40" autocomplete="off" placeholder="City" value="' + esc(f.c || gcPlace || "") + '">' +
            '<div class="v3pfr"><label>Starts<input class="v3pi" type="date" id="v3p-s" min="' + today() + '" value="' + esc(f.s) + '"></label>' +
            '<label>Ends (optional)<input class="v3pi" type="date" id="v3p-e" min="' + today() + '" value="' + esc(f.e) + '"></label></div>' +
            '<div class="v3pvis"><button type="button" data-v3="vis" data-v="friends" class="' + (f.vis === "friends" ? "on" : "") + '">Friends only</button><button type="button" data-v3="vis" data-v="public" class="' + (f.vis === "public" ? "on" : "") + '">Any traveler</button></div>' +
            '<div class="v3pnote">' + (f.vis === "public" ? "Any signed-in traveler can see it and tap Going. Your name is not shown to strangers." : "Only your friends can see it.") + '</div>' +
            (PF.err ? '<div class="v3pferr">' + esc(PF.err) + '</div>' : '') +
            '<div class="v3pfb"><button type="button" class="v3psv" data-v3="save"' + (PF.busy ? " disabled" : "") + '>' + (PF.busy ? "Posting\u2026" : "Post event") + '</button><button type="button" class="v3pcx" data-v3="cancel">Cancel</button></div></div>';
    }

    async function savePost() {
        var f = PF.f, name = gcfeat && gcfeat.n; if (!name || PF.busy) return;
        var t = (f.t || "").trim(), c = (f.c || "").trim();
        if (!t) { PF.err = "Give the event a name."; paint(); return; }
        if (!c) { PF.err = "Add the city."; paint(); return; }
        if (!f.s) { PF.err = "Pick a start date."; paint(); return; }
        if (f.s < today()) { PF.err = "The start date can\u2019t be in the past."; paint(); return; }
        if (f.e && f.e < f.s) { PF.err = "The end date is before the start."; paint(); return; }
        PF.err = ""; PF.busy = 1; paint();
        try {
            var r = await db.from("events").insert({ user_id: ME.id, country_name: dbName(name), city: c, title: t, starts_on: f.s, ends_on: f.e || null, visibility: f.vis }).select("id").single();
            if (r.error) throw r.error;
            try { await db.from("event_going").insert({ event_id: r.data.id, user_id: ME.id }); } catch (e2) {}
            try { addToItin(name, c, t, f.s); } catch (e2) { console.warn("itinerary", e2); }
            PF = { open: 0, busy: 0, err: "", f: { t: "", c: "", s: "", e: "", vis: f.vis } };
            toast("Event posted");
            await loadEvents(name, true); paint();
        } catch (e) { PF.busy = 0; PF.err = "Could not post it: " + errText(e); paint(); }
    }

    /* ---------- draw into the country sheet ---------- */
    var _rg = renderGC;
    renderGC = function (c) {
        var out = _rg.apply(this, arguments);
        try {
            if (!isMob() || !c || !gcopen) return out;
            loadEvents(c.n);
            var L = $id("csL"); if (!L || L.querySelector(".gcform")) return out;
            var secs = L.querySelectorAll(".sec"), sec = null;
            for (var i = 0; i < secs.length; i++) if (/ON NOW/i.test(secs[i].textContent)) { sec = secs[i]; break; }
            if (sec) {
                var tmp = document.createElement("div");
                tmp.innerHTML = PF.open ? formHtml(c.n) : '<button type="button" class="v3postbtn" data-v3="post">+ Post an event for other travelers</button>';
                sec.parentNode.insertBefore(tmp.firstChild, sec.nextSibling);
            }
            var none = L.querySelector(".gcnone");
            if (none && /No listings for/i.test(none.textContent)) none.innerHTML = "No events here yet. Post one so friends and other travelers can join.";
            var gn = L.querySelector(".gcnote");
            if (gn && /Sample listings/i.test(gn.textContent)) gn.innerHTML = "Posted by friends and other travelers &middot; &#9679; = your trips";
            L.querySelectorAll(".gcev .gcgo[data-k]").forEach(function (b) {
                var k = b.getAttribute("data-k"), d = DBK[k]; if (!d) return;
                if (d.mine && ARM.k === k) { b.textContent = "Tap again"; b.classList.add("arm"); }
                else if (!d.mine) { b.classList.add("v3it"); b.innerHTML = d.going ? "&#10003; In itinerary" : "+ Add to itinerary"; }
                var shown = d.fr + (d.going ? 1 : 0), more = d.cnt - shown;
                if (d.cnt > 0 && more > 0) {
                    var box = b.parentNode.querySelector(".t"); if (!box) return;
                    var sp = document.createElement("span"); sp.className = "gtxt v3tot";
                    sp.textContent = d.cnt + (d.cnt === 1 ? " traveler going" : " travelers going"); box.appendChild(sp);
                }
            });
        } catch (e) { console.warn("v3-events", e); }
        return out;
    };

    document.addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#cs [data-v3]");
        if (!b || !isMob()) return;
        e.stopPropagation(); e.preventDefault();
        var a = b.getAttribute("data-v3");
        if (a === "post") { PF.open = 1; PF.err = ""; paint(); setTimeout(function () { var t = $id("v3p-t"); if (t) t.focus(); }, 60); }
        else if (a === "cancel") { PF.open = 0; PF.err = ""; paint(); }
        else if (a === "vis") { PF.f.vis = b.getAttribute("data-v"); paint(); }
        else if (a === "save") savePost();
    }, true);
    document.addEventListener("input", function (e) {
        var id = e.target && e.target.id; if (!id || id.indexOf("v3p-") !== 0) return;
        PF.f[id.slice(4)] = e.target.value;
        if (PF.err) { PF.err = ""; var er = document.querySelector("#cs .v3pferr"); if (er) er.remove(); }
    });

    window.V3EV = {
        start: function (u) { ME = u; LOADED = {}; DBK = {}; PF = { open: 0, busy: 0, err: "", f: { t: "", c: "", s: "", e: "", vis: "friends" } }; },
        reload: function (n) { return loadEvents(n, true); }
    };

    } // with
})();
