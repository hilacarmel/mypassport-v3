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
        return '<div class="xt" data-n="' + esc(q.n) + '"><span class="xav" style="background:' + q.col + '">' + esc(inis(q.n)) + '</span><div class="xm"><b>' + esc(q.n) + '</b><i>@' + esc(q.u) + '</i>' +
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


    /* ---------- a stranger's passport (phone): real, from lookup_passport and get_shared_passport ---------- */
    var SPS = {}, SPL = {}, SPALL = {};
    function dedupe(a) { var o = [], seen = {}; a.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; o.push(x); } }); return o; }
    async function loadStranger(q) {
        SPL[q.u] = 1;
        try {
            var r = await db.rpc("lookup_passport", { requested_username: q.u });
            if (r.error) throw r.error;
            var st = r.data && r.data.status;
            if (st === "available") {
                var g = await db.rpc("get_shared_passport", { requested_username: q.u });
                if (g.error) throw g.error;
                var d = g.data || {}, hidden = d.status !== "available" || (d.sharing && d.sharing.stamps === false);
                SPS[q.u] = hidden ? { priv: true } : { priv: false, c: dedupe((d.stamps || []).map(function (x) { return x.country_name; })), cover: d.cover_color || null };
            } else if (st === "private" || st === "exchange_required") SPS[q.u] = { priv: true };
            else SPS[q.u] = { err: "That passport could not be found." };
        } catch (e) { console.warn("stranger", e); SPS[q.u] = { err: "Could not load this passport right now." }; }
        SPL[q.u] = 0;
        try { if (fstr && fstr.u === q.u && fopen === q.n) renderFV(); } catch (e) {}
    }
    function pendingTo(q) { return !!(SWREQ[q.n] || (window.V3F && V3F.pendingTo && V3F.pendingTo(q.u))); }
    function cntTxt(q, S) { var n = q.cnt || (S && S.c ? S.c.length : 0); return n ? n + (n === 1 ? " country" : " countries") : (S && S.priv ? "Private passport" : ""); }
    function drawStranger() {
        var q = fstr, S = SPS[q.u], pre = q.n.split(" ")[0], both = [], h;
        if (!S && !SPL[q.u]) loadStranger(q);
        var pend = pendingTo(q);
        var sw = '<button type="button" class="sxsw' + (pend ? " done" : "") + '" data-a="xsw"' + (pend || !S || S.err ? " disabled" : "") + '>' + (pend ? "Requested \u2713" : "Swap passports") + '</button>';
        var cover = "#2d5f4a"; try { if (S && S.cover) cover = covShades(S.cover.charAt(0) === "#" ? S.cover : "#" + S.cover)[2] || cover; } catch (e) {}
        var isPriv = !!(S && S.priv);
        h = '<div class="fvh"><button class="fvback" id="fvback" tabindex="-1">&#8249; ' + (window.__xback === "friends" ? "Add friends" : "Explore") + '</button>' + (isPriv ? "" : sw) + '</div>';
        if (!isPriv) h += '<div class="sxid" style="background:' + cover + '"><div class="av" style="background:' + q.col + '">' + esc(inis(q.n)) + '</div><div><b>' + esc(q.n) + '</b><span>@' + esc(q.u) + ' &middot; ' + cntTxt(q, S) + '</span></div></div>';
        if (!S) h += '<div class="sxmsg">Loading&hellip;</div>';
        else if (S.err) h += '<div class="sxmsg">' + esc(S.err) + '</div>';
        else if (S.priv) h += '<div class="sxcov"><div class="sxbk"><i></i><small>PASSPORT</small><span class="sxem"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#d1a444" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span><b>' + esc(q.n) + '</b><em>@' + esc(q.u) + '</em></div></div>' +
            '<div class="sxpriv"><b>' + esc(pre) + '&rsquo;s passport is private</b><p>Swap passports to see their stamps. They&rsquo;ll see yours too, once they accept.</p>' +
            '<button type="button" class="sxbig' + (pend ? " done" : "") + '" data-a="xsw"' + (pend ? " disabled" : "") + '>' + (pend ? "Requested \u2713" : "Swap passports") + '</button></div>';
        else {
            try { both = cmp(S.c).both; } catch (e) {}
            var list = window.V3FS ? V3FS.sort(S.c, V3FS.ix()) : S.c.slice(), show = SPALL[q.u] ? list : list.slice(0, 9);
            h += '<div class="sxban"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7a6228" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><div>' + (both.length ? 'You have <b>' + both.length + (both.length === 1 ? ' country' : ' countries') + '</b> in common' : 'No countries in common yet') + '</div></div>';
            h += '<div class="mfvh"><b>' + esc(pre) + '&rsquo;s stamps</b><span>Public</span></div>';
            if (!list.length) h += '<div class="sxmsg">' + esc(pre) + ' has no stamps yet.</div>';
            else {
                h += '<div class="msortr"><button type="button" class="msort" data-a="fsort" aria-label="Change sort order"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/></svg>' + (window.V3FS ? V3FS.label() : "A\u2013Z") + '</button><span>Tap to change</span></div>';
                h += '<div class="mgrid">' + show.map(function (x) {
                    var iso = (CISO[x] || x.slice(0, 3)).toUpperCase();
                    return '<div class="mst" style="--c:' + (window.V3MobPal ? V3MobPal(x) : "#214a3a") + '"><small>' + esc(iso) + '</small><b>' + esc(shortC(x)) + '</b>' + (both.indexOf(x) > -1 ? '<span class="both">YOU BOTH</span>' : "") + '</div>';
                }).join("") + '</div>';
                if (list.length > 9) h += '<button type="button" class="mfvmore" data-a="xmore">' + (SPALL[q.u] ? "Show fewer" : "+ " + (list.length - 9) + " more countries") + '</button>';
            }
        }
        $id2("fvw").innerHTML = h; $id2("rpg").classList.add("showf");
    }
    function $id2(i) { return document.getElementById(i); }
    var _rfv = renderFV;
    renderFV = function () {
        if (fstr && fstr.n === fopen && document.body.classList.contains("mob")) { drawStranger(); return; }
        return _rfv.apply(this, arguments);
    };
    function openStranger(n, qq, from) {
        var q = qq || TRV[n]; if (!q || q.fr) return;
        try { closeGC(); } catch (e) {} try { expHide(); } catch (e) {}
        q.cnt = q.cnt || 0; if (!q.c) q.c = []; if (!q.style) q.style = [];
        window.__xback = from || true; fstr = q; fopen = q.n; fcountry = null; ftrip = null; renderFV();
    }
    window.V3X = { open: function (q, from) { if (q) openStranger(q.n, q, from || "friends"); } };
    addEventListener("click", function (e) {
        if (!document.body.classList.contains("mob")) return;
        var t = e.target; if (!t || !t.closest) return;
        var sw = t.closest("#fvw [data-a=xsw]");
        if (sw && fstr) {
            e.stopPropagation(); e.preventDefault();
            if (sw.disabled || !window.V3F) return;
            var q = fstr; sw.disabled = true;
            V3F.requestSwap(q.u, q.n).then(function () { SWREQ[q.n] = 1; if (fstr === q) renderFV(); }).catch(function (err) { sw.disabled = false; toast("Could not send the request: " + errText(err)); });
            return;
        }
        var fs = t.closest("#fvw [data-a=fsort]");
        if (fs && fstr) { e.stopPropagation(); e.preventDefault(); V3FS.toggle(); renderFV(); return; }
        var mo = t.closest("#fvw [data-a=xmore]");
        if (mo && fstr) { e.stopPropagation(); e.preventDefault(); SPALL[fstr.u] = !SPALL[fstr.u]; renderFV(); return; }
        var xt = t.closest(".xt");
        if (xt && !t.closest("button")) { var nm = xt.getAttribute("data-n"); if (nm && TRV[nm] && !TRV[nm].fr) { e.stopPropagation(); e.preventDefault(); openStranger(nm); } }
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
