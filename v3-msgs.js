/* MyPassport V3: real Messages and live location.
   Tables: messages, user_blocks, reports, live_status (friends only; rules live in the database). */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;

    var ME = null, started = false, pollT = null, liveT = null, busyLoad = false;
    var UNR = {};      /* friend name -> ids of their unread messages */
    var SIG = {};      /* friend name -> signature of the loaded thread */

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function nameFor(uid) { return Object.keys(FD).filter(function (n) { return FD[n].fid === uid; })[0] || null; }
    function ago(iso) {
        var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
        if (s < 90) return "just now";
        if (s < 5400) return Math.round(s / 60) + "m ago";
        if (s < 129600) return Math.round(s / 3600) + "h ago";
        return Math.round(s / 86400) + "d ago";
    }

    /* no pretend conversations */
    MSEED = {};

    /* ---------- messages ---------- */
    async function loadMsgs() {
        if (!ME || busyLoad) return;
        busyLoad = true;
        try {
            var r = await db.from("messages").select("id,sender_id,recipient_id,body,created_at,read_at").order("created_at", { ascending: false }).limit(500);
            if (r.error) { console.warn("messages", r.error); return; }
            var rows = (r.data || []).slice().reverse(), by = {}, unr = {}, last = {};
            rows.forEach(function (m) {
                var mine = m.sender_id === ME.id, nm = nameFor(mine ? m.recipient_id : m.sender_id);
                if (!nm) return;
                (by[nm] = by[nm] || []).push({ me: mine ? 1 : 0, t: m.body, ts: ago(m.created_at), id: m.id });
                if (!mine && !m.read_at) { (unr[nm] = unr[nm] || []).push(m.id); last[nm] = m; }
            });
            var changedOpen = false;
            cur.friends.forEach(function (f) {
                var n = f[0], list = by[n] || [];
                var pend = (MSGS[n] || []).filter(function (x) { return x.pending; });
                var sig = list.map(function (x) { return x.id; }).join(",");
                if (SIG[n] !== sig) {
                    SIG[n] = sig;
                    MSGS[n] = list.concat(pend);
                    if (msgOn && msgSel === n) changedOpen = true;
                }
                UNR[n] = unr[n] || [];
                MUN[n] = UNR[n].length ? 1 : 0;
            });
            if (msgOn && msgSel) { MUN[msgSel] = 0; markRead(); }
            if (msgOn && changedOpen) rerender();
            else if (msgOn) { var ml = $id("mlist"); if (ml) rerender(); }
            msgBadge();
            pushNotes(last);
        } catch (e) { console.warn("messages", e); }
        finally { busyLoad = false; }
    }
    function pushNotes(last) {
        if (last) pushNotes.last = last; else last = pushNotes.last || {};
        var list = Object.keys(UNR).filter(function (n) { return UNR[n] && UNR[n].length && last[n]; }).map(function (n) {
            var f = (FD[n] || {});
            return { name: n, user: f.user || f.username || "", body: last[n].body, at: last[n].created_at, count: UNR[n].length };
        }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
        if (window.V3F && V3F.setMsgNotes) V3F.setMsgNotes(list);
    }
    function rerender() {
        var inp = $id("mi"), v = inp ? inp.value : "", had = inp && document.activeElement === inp;
        renderMsg(false);
        var n = $id("mi"); if (n) { n.value = v; if (had) n.focus(); }
    }
    async function markRead() {
        var n = msgSel, ids = n && UNR[n];
        if (!ids || !ids.length) return;
        UNR[n] = []; pushNotes();
        var r = await db.from("messages").update({ read_at: new Date().toISOString() }).in("id", ids);
        if (r.error) { UNR[n] = ids; console.warn("mark read", r.error); }
    }

    var _rm = renderMsg;
    renderMsg = function () {
        _rm.apply(this, arguments);
        var s = document.querySelector("#msg .sample"); if (s) s.remove();
        var nn = document.querySelector("#msg .mnote"); if (nn) nn.remove();
        markRead();
    };

    msgSend = function (txt) {
        var n = msgSel; txt = String(txt || "").trim();
        if (!n || !txt || !ME) return;
        var fid = (FD[n] || {}).fid; if (!fid) return;
        msgInit();
        var m = { me: 1, t: txt.slice(0, 200), ts: "now", pending: 1 };
        MSGS[n].push(m); renderMsg(true);
        db.from("messages").insert({ sender_id: ME.id, recipient_id: fid, body: m.t }).select("id").single().then(function (r) {
            if (r.error) {
                var i = MSGS[n].indexOf(m); if (i > -1) MSGS[n].splice(i, 1);
                if (msgOn && msgSel === n) renderMsg(true);
                toast("Could not send: " + errText(r.error));
                return;
            }
            m.id = r.data.id; delete m.pending; SIG[n] = null;
        });
    };

    /* block and report */
    addEventListener("click", async function (e) {
        var t = e.target;
        if (!t || t.id !== "mblk" || !msgSel) return;
        e.stopPropagation(); e.preventDefault();
        var n = msgSel, fid = (FD[n] || {}).fid; if (!fid || !ME) return;
        var r = await db.from("user_blocks").insert({ blocker_id: ME.id, blocked_id: fid });
        if (r.error && !/duplicate|23505/i.test(errText(r.error))) { toast("Could not block: " + errText(r.error)); return; }
        BLK[n] = 1; msgSel = null; renderMsg();
        toast(mFirst(n) + " blocked. They can no longer message you.");
    }, true);

    addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#repl button");
        if (!b || !ME) return;
        var h = ($id("reph") || {}).textContent || "";
        var kind = /conversation/i.test(h) ? "message" : /story/i.test(h) ? "story" : /photo/i.test(h) ? "photo" : "profile";
        var who = kind === "message" ? (FD[msgSel] || {}).fid : (FD[fopen] || {}).fid;
        db.from("reports").insert({ reporter_id: ME.id, kind: kind, target_user: who || null, reason: b.getAttribute("data-r") || null }).then(function (r) {
            if (r.error) toast("Could not send the report: " + errText(r.error));
        });
        setTimeout(function () {
            var d = $id("repd");
            if (d) d.textContent = "Thanks. We\u2019ll review this and remove it if it breaks the rules. You can also block this person.";
        }, 0);
    }, true);

    async function loadBlocks() {
        try {
            var r = await db.from("user_blocks").select("blocked_id").eq("blocker_id", ME.id);
            Object.keys(BLK).forEach(function (k) { delete BLK[k]; });
            (r.data || []).forEach(function (x) { var n = nameFor(x.blocked_id); if (n) BLK[n] = 1; });
        } catch (e) { console.warn("blocks", e); }
    }

    /* ---------- live location ---------- */
    async function loadLive() {
        try {
            var fids = Object.keys(FD).map(function (n) { return FD[n].fid; }).filter(Boolean);
            Object.keys(FD).forEach(function (n) { delete FD[n].now; });
            if (!fids.length) return;
            var r = await db.from("live_status").select("user_id,city,country,lat,lon,updated_at").in("user_id", fids);
            if (r.error) { console.warn("live", r.error); return; }
            (r.data || []).forEach(function (x) {
                var n = nameFor(x.user_id); if (!n) return;
                FD[n].now = { city: x.city, country: x.country, lon: x.lon, lat: x.lat, live: true, ago: ago(x.updated_at) };
            });
        } catch (e) { console.warn("live", e); }
    }
    async function loadOwnLive() {
        try {
            var r = await db.from("live_status").select("user_id,updated_at").eq("user_id", ME.id).maybeSingle();
            PROF.live = !!(r && r.data);
            if (PROF.live) pushOwnLive(true);
            syncLive();
        } catch (e) { console.warn("own live", e); }
    }
    async function pushOwnLive(quiet) {
        if (!ME) return;
        if (PROF.live) {
            var bi = baseInfo();
            if (!bi) {
                if (!quiet) toast("Add a Based in city from the suggestions to share your live location.");
                PROF.live = false; syncLive(); return;
            }
            var r = await db.from("live_status").upsert({ user_id: ME.id, city: bi.city, country: bi.country, lon: bi.xy[0], lat: bi.xy[1], updated_at: new Date().toISOString() });
            if (r.error) { toast("Could not share your location: " + errText(r.error)); PROF.live = false; syncLive(); }
        } else {
            var d = await db.from("live_status").delete().eq("user_id", ME.id);
            if (d.error) toast("Could not turn off live location: " + errText(d.error));
        }
    }
    (function () {
        var ps = $id("psave");
        if (ps) ps.addEventListener("click", function () { setTimeout(function () { pushOwnLive(false); }, 60); });
    })();

    /* ---------- start ---------- */
    window.V3M = {
        setLive: async function (on) {   // used by the phone Password & security screen
            PROF.live = !!on; syncLive();
            await pushOwnLive(false);
            return PROF.live;
        },
        unblock: async function (n) {
            var fid = (FD[n] || {}).fid; if (!fid || !ME) throw new Error("Could not find that person.");
            var r = await db.from("user_blocks").delete().eq("blocker_id", ME.id).eq("blocked_id", fid).select("blocked_id");
            if (r.error) throw r.error;
            if (!(r.data && r.data.length)) throw new Error("Could not unblock right now.");
            delete BLK[n]; SIG[n] = null;
            try { loadMsgs(); } catch (e) {}
        },
        start: function (user) {
            ME = user;
            if (started) return;
            started = true;
            loadOwnLive();
            pollT = setInterval(function () { if (!document.hidden) loadMsgs(); }, 12000);
            liveT = setInterval(function () { if (PROF.live) pushOwnLive(true); }, 6 * 3600 * 1000);
            document.addEventListener("visibilitychange", function () { if (!document.hidden) loadMsgs(); });
        },
        afterFriends: async function () {
            if (!ME) return;
            await Promise.all([loadLive(), loadBlocks()]);
            await loadMsgs();
        }
    };

    } // with (MP)
})();
