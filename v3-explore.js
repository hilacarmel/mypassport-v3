/* MyPassport V3: real Explore.
   Friends: from your real friends. Strangers: only people who turned on
   "Show me to other travelers" (explore_optin), through explore_travelers(). */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;
    var ME = null, XC = {}, XL = {};
    var COLORS = ["#b86f55", "#5b7fa3", "#8a6aa8", "#c0853a", "#4f8f7d", "#7a8450", "#a8566f", "#6e6a52", "#c06a8a", "#3f6e9a"];
    function colorFor(u) { var h = 7, s = String(u || "x"); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function xkey(sel) { return sel.disp + "|" + (sel.kind === "city" ? String(sel.city || "").toLowerCase() : ""); }

    function strangerCard(q) {
        TRV[q.n] = q;
        var pend = SWREQ[q.n] || (window.V3F && V3F.pendingTo && V3F.pendingTo(q.u));
        return '<div class="xt"><span class="xav" style="background:' + q.col + '">' + esc(inis(q.n)) + '</span><div class="xm"><b>' + esc(q.n) + '</b><i>@' + esc(q.u) + '</i>' +
            '<div class="xs">' + (q.when ? 'Stamped here \u00b7 ' + esc(q.when) : 'Been here') + '</div>' +
            '<div class="xc">' + q.cnt + (q.cnt === 1 ? ' country' : ' countries') + ' stamped</div></div>' +
            '<div class="xbtns">' + (pend ? '<button type="button" class="xreq done" disabled>Requested \u2713</button>' : '<button type="button" class="xreq" data-n="' + esc(q.n) + '">Request swap</button>') + '</div></div>';
    }

    var _ec = expCard;
    expCard = function (q) {
        if (!q.fr) return strangerCard(q);
        var html = _ec(q);
        /* friends are known by country only, so do not claim they were in the searched city */
        return q.cityMode ? html.replace(">Been here<", ">Stamped in " + esc(q.cdisp) + "<") : html;
    };

    var _et = expTravelers;
    expTravelers = function (sel) {
        var friends = _et(sel).filter(function (q) { return q.fr; });
        friends.forEach(function (q) { q.cityMode = sel.kind === "city"; q.cdisp = sel.disp; });
        var k = xkey(sel);
        if (!(k in XC) && !XL[k] && ME) fetchTravelers(sel, k);
        return friends.concat(XC[k] || []);
    };

    async function fetchTravelers(sel, k) {
        XL[k] = 1;
        try {
            var r = await db.rpc("explore_travelers", { p_country: sel.disp, p_city: sel.kind === "city" ? sel.city : null });
            if (r.error) throw r.error;
            XC[k] = (r.data || []).map(function (x) {
                var nm = x.display_name || x.username;
                return { n: nm, u: x.username, col: colorFor(x.username), fr: 0, nat: "", style: [], c: [], com: 0, cnt: x.countries || 0, when: x.last_visit || "" };
            });
            var friendsHere = {};
            cur.friends.forEach(function (f) { friendsHere[(FD[f[0]] || {}).u] = 1; });
            XC[k] = XC[k].filter(function (q) { return !friendsHere[q.u]; });
        } catch (e) { console.warn("explore", e); XC[k] = []; }
        finally { XL[k] = 0; }
        try { if (gcopen && gcfeat && gcfeat.n === sel.n) renderGC(gcfeat); } catch (e) {}
    }

    /* request a swap for real */
    addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#cs .xreq, #exp .xreq");
        if (!b || b.disabled) return;
        e.stopPropagation(); e.preventDefault();
        var q = TRV[b.getAttribute("data-n")]; if (!q || !window.V3F) return;
        b.disabled = true;
        V3F.requestSwap(q.u, q.n).then(function () {
            SWREQ[q.n] = 1;
            try { if (gcopen && gcfeat) renderGC(gcfeat); } catch (e2) {}
        }).catch(function (err) { b.disabled = false; toast("Could not send the request: " + errText(err)); });
    }, true);

    /* "Show me to other travelers" */
    addEventListener("change", async function (e) {
        if (!e.target || e.target.id !== "xpubcb") return;
        e.stopPropagation();
        var want = e.target.checked;
        var r = await db.from("explore_optin").upsert({ user_id: ME.id, enabled: want, updated_at: new Date().toISOString() });
        if (r.error) { toast("Could not save: " + errText(r.error)); e.target.checked = !want; return; }
        PROF.pub = want; XC = {};
        renderExp();
        toast(want ? "You now appear to travelers who share your places." : "You are hidden from Explore.");
    }, true);

    window.V3E = {
        set: async function (want) {   // used by the phone Password & security screen
            var r = await db.from("explore_optin").upsert({ user_id: ME.id, enabled: !!want, updated_at: new Date().toISOString() });
            if (r.error) throw r.error;
            PROF.pub = !!want; XC = {};
            try { renderExp(); } catch (e) {}
        },
        start: async function (u) {
            ME = u;
            try {
                var r = await db.from("explore_optin").select("enabled").eq("user_id", ME.id).maybeSingle();
                PROF.pub = !!(r.data && r.data.enabled);
            } catch (e) { console.warn("explore opt-in", e); }
        }
    };

    } // with
})();
