/* MyPassport V3: real friends and passport swapping.
   Uses the same database functions as the current site:
   list_passport_connections, lookup_passport, request_passport_exchange,
   accept_passport_connection, get_shared_passport, and deletes from passport_connections. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.rpc) return;

    var COLORS = ["#5f8a74", "#8a7440", "#4f6f8a", "#8a5f5f", "#6d6a8f", "#b0735a", "#4d7a82", "#7a5a82"];
    var FR = { incoming: [], outgoing: [], accepted: [] };
    var ME = null, pollT = null, searchT = null, searchV = 0, started = false, busyAct = false;

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function colorFor(u) { return COLORS[hsh(String(u || "x")) % COLORS.length]; }
    var NAME_BY_CODE = null;
    function nameByCode(code) {
        if (!NAME_BY_CODE) { NAME_BY_CODE = {}; Object.keys(CISO).forEach(function (n) { NAME_BY_CODE[CISO[n]] = n; }); }
        return NAME_BY_CODE[String(code || "").toUpperCase()] || null;
    }

    /* ---------- load connections and each friend's passport ---------- */
    async function loadOne(f) {
        var out = { c: [], priv: true, cover: null, last: "" };
        try {
            var r = await db.rpc("get_shared_passport", { requested_username: f.username });
            var d = r && r.data;
            if (d && d.status === "available") {
                out.cover = d.cover_color || null;
                if (d.sharing && d.sharing.stamps) {
                    out.priv = false;
                    (d.stamps || []).forEach(function (s) {
                        var n = nameByCode(s.country_code);
                        if (n) out.last = n;
                        if (n && out.c.indexOf(n) < 0) out.c.push(n);
                    });
                }
            }
        } catch (e) { console.warn("friend passport unavailable", e); }
        return out;
    }

    async function refresh() {
        if (!ME) return;
        var r = await db.rpc("list_passport_connections");
        if (r.error) { console.warn("connections", r.error); return; }
        var rows = r.data || [];
        FR.accepted = rows.filter(function (x) { return x.status === "accepted"; });
        FR.incoming = rows.filter(function (x) { return x.status === "pending" && x.direction === "incoming"; });
        FR.outgoing = rows.filter(function (x) { return x.status === "pending" && x.direction === "outgoing"; });
        var det = await Promise.all(FR.accepted.map(loadOne));

        Object.keys(FD).forEach(function (k) { delete FD[k]; });
        var used = {}, friends = [];
        FR.accepted.forEach(function (f, i) {
            var nm = f.display_name || f.username;
            if (used[nm]) nm = nm + " (@" + f.username + ")";
            used[nm] = 1;
            f._name = nm;
            var d = det[i];
            friends.push([nm, d.c.length, colorFor(f.username)]);
            FD[nm] = { u: f.username, base: "", c: d.c, last: d.last, rec: [], fid: f.friend_id, cover: d.cover, priv: d.priv };
        });
        cur.friends = friends;
        try {
            var fids = FR.accepted.map(function (x) { return x.friend_id; }).filter(Boolean);
            if (fids.length) {
                var sr = await db.from("stories").select("*").in("user_id", fids).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true });
                var by = {};
                (sr.data || []).forEach(function (x) { (by[x.user_id] = by[x.user_id] || []).push(x); });
                FR.accepted.forEach(function (fr) { var d = FD[fr._name]; if (d) d.stories = by[fr.friend_id] || []; });
            }
        } catch (e) { console.warn("friend stories", e); }
        await loadHearts();
        try { if (window.V3M) await V3M.afterFriends(); } catch (e) { console.warn(e); }
        SUGG.length = 0;
        paint();
    }

    /* ---------- hearts other people gave my photos (for the bell) ---------- */
    var HN = [];
    var MN = [];  /* unread messages, one per friend */
    function hseenKey() { return "v3hseen:" + (ME && ME.id); }
    function hseen() { try { return localStorage.getItem(hseenKey()) || ""; } catch (e) { return ""; } }
    async function loadHearts() {
        try {
            var pr = await db.from("photos").select("id,caption").eq("user_id", ME.id);
            var ids = (pr.data || []).map(function (x) { return x.id; });
            if (!ids.length) ids = ["00000000-0000-0000-0000-000000000000"];
            var hr = await db.from("photo_hearts").select("photo_id,user_id,created_at").in("photo_id", ids).neq("user_id", ME.id).order("created_at", { ascending: false }).limit(30);
            if (hr.error) { console.warn("hearts", hr.error); return; }
            var by = {}; FR.accepted.forEach(function (f) { by[f.friend_id] = f; });
            var cr = await db.from("photo_comments").select("photo_id,user_id,body,created_at").in("photo_id", ids).neq("user_id", ME.id).order("created_at", { ascending: false }).limit(30);
            var sr2 = await db.from("photo_shares").select("photo_id,from_user,created_at").eq("to_user", ME.id).order("created_at", { ascending: false }).limit(20);
            HN = (hr.data || []).map(function (x) { return { k: "heart", uid: x.user_id, at: x.created_at }; })
                .concat((sr2.data || []).map(function (x) { return { k: "share", uid: x.from_user, at: x.created_at, pid: x.photo_id }; }))
                .concat((cr.data || []).map(function (x) { return { k: "comment", uid: x.user_id, at: x.created_at, body: x.body }; }))
                .sort(function (a, b) { return a.at < b.at ? 1 : -1; })
                .map(function (x) {
                    var f = by[x.uid];
                    x.name = f ? (f.display_name || f.username) : "A traveler"; x.user = f ? f.username : "";
                    return x;
                });
        } catch (e) { console.warn("hearts", e); }
    }
    function ago(iso) {
        var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
        if (s < 90) return "just now";
        if (s < 5400) return Math.round(s / 60) + " min ago";
        if (s < 129600) return Math.round(s / 3600) + " h ago";
        return Math.round(s / 86400) + " days ago";
    }
    var seenAtOpen = "";

    function paint() {
        try {
            var n = cur.friends.length;
            var fc = $id("fcount"); if (fc) fc.textContent = n + (n === 1 ? " FRIEND" : " FRIENDS");
            document.body.classList.toggle("nofriends", !n);
            updateBell(); renderFBody(); renderIdFriends(); renderFeed(); syncLive(); renderLive();
        } catch (e) { console.warn("paint failed", e); }
    }

    /* ---------- requests section on top of the friends list ---------- */
    function decorate() {
        var box = $id("fbody"), qEl = $id("fsearch");
        if (!box) return;
        var old = box.querySelector(".v3req"); if (old) old.remove();
        if (qEl && qEl.value.trim()) { injectResult(); return; }
        lastRes = null;
        if (!FR.incoming.length) return;
        var h = '<div class="sec"><span>FRIEND REQUESTS &middot; ' + FR.incoming.length + '</span></div>' +
            FR.incoming.map(function (x) {
                var nm = x.display_name || x.username;
                return '<div class="srow v3r" data-id="' + esc(x.connection_id) + '"><div class="av" style="background:' + colorFor(x.username) + '">' + esc(inis(nm)) + '</div>' +
                    '<div class="t"><b>' + esc(nm) + '</b><span>@' + esc(x.username) + ' wants to swap passports</span></div>' +
                    '<button type="button" class="addb v3acc" data-id="' + esc(x.connection_id) + '" tabindex="-1">Accept</button>' +
                    '<button type="button" class="reqd v3dec" data-id="' + esc(x.connection_id) + '" tabindex="-1" style="background:none;cursor:pointer">Decline</button></div>';
            }).join("");
        var wrap = document.createElement("div");
        wrap.className = "v3req"; wrap.innerHTML = h;
        box.insertBefore(wrap, box.firstChild);
    }
    var _rfb = renderFBody;
    renderFBody = function () { _rfb.apply(this, arguments); decorate(); };

    /* ---------- search for a traveler by username ---------- */
    var lastRes = null;
    function showResult(html) {
        lastRes = html; injectResult();
    }
    function injectResult() {
        var html = lastRes, box = $id("fbody"); if (!box || !html) return;
        var old = box.querySelector(".v3res"); if (old) old.remove();
        var d = document.createElement("div"); d.className = "v3res"; d.innerHTML = html;
        var none = box.querySelector(".fnone"); if (none) box.insertBefore(d, none); else box.appendChild(d);
        if (none && /No one found/.test(none.textContent)) none.remove();
        Array.prototype.forEach.call(box.querySelectorAll(".sec,.sect,h4,h5"), function (x) { if (/NO MATCHES/i.test(x.textContent) && !x.closest(".v3res")) x.remove(); });
    }

    async function runSearch(q, v) {
        var r = await db.rpc("lookup_passport", { requested_username: q });
        if (v !== searchV) return;
        var f = r && r.data;
        if (r.error || !f) return;
        if (f.status === "not_found") { showResult('<div class="fnone">No passport found with that username.</div>'); return; }
        if (f.is_owner) { showResult('<div class="fnone">This is your own passport.</div>'); return; }
        if (f.status === "private") { showResult('<div class="fnone">This passport is private.</div>'); return; }
        if (["available", "exchange_required"].indexOf(f.status) < 0) { showResult('<div class="fnone">This passport is unavailable.</div>'); return; }
        var nm = f.display_name || f.username, act;
        if (f.connection_status === "accepted") act = '<span class="opnl">Friends &#10003;</span>';
        else if (f.connection_status === "pending") act = '<span class="reqd">Requested &#10003;</span>';
        else act = '<button type="button" class="addb v3add" data-u="' + esc(f.username) + '" data-n="' + esc(nm) + '" tabindex="-1">Swap</button>';
        showResult('<div class="sec"><span>1 TRAVELER</span></div><div class="srow"><div class="av" style="background:' + colorFor(f.username) + '">' + esc(inis(nm)) + '</div>' +
            '<div class="t"><b>' + esc(nm) + '</b><span>@' + esc(f.username) + '</span></div>' + act + '</div>');
    }

    function onSearchInput() {
        clearTimeout(searchT);
        searchV++; lastRes = null;
        var v = searchV, q = ($id("fsearch").value || "").trim().replace(/^@/, "");
        if (!/^[A-Za-z0-9_.]{3,20}$/.test(q)) return;
        searchT = setTimeout(function () { runSearch(q, v).catch(function (e) { console.warn(e); }); }, 350);
    }
    var fs = $id("fsearch"); if (fs) fs.addEventListener("input", onSearchInput);

    /* ---------- buttons: Swap, Accept, Decline ---------- */
    async function requestSwap(u, nm) {
        var r = await db.rpc("request_passport_exchange", { requested_username: u });
        if (r.error) throw r.error;
        var s = r.data && r.data.status;
        if (s === "request_pending") toast("Swap request sent to " + nm + ".");
        else if (s === "incoming_request") toast(nm + " already asked to swap with you. Accept it below.");
        else if (s === "already_connected") toast("You are already connected with " + nm + ".");
        else throw new Error("Passport unavailable for exchange.");
        await refresh();
        var f = $id("fsearch"); if (f && f.value.trim()) { searchV++; runSearch(f.value.trim().replace(/^@/, ""), searchV).catch(function () {}); }
    }
    /* take back a swap request you sent (deletes only your own pending request) */
    async function cancelRequest(u) {
        var row = FR.outgoing.filter(function (x) { return x.username === u; })[0];
        if (!row) throw new Error("That request is no longer pending.");
        var r = await db.from("passport_connections").delete().eq("id", row.connection_id).select("id");
        if (r.error || !(r.data && r.data.length)) throw r.error || new Error("Could not cancel this request.");
        toast("Request cancelled.");
        await refresh();
    }
    async function acceptReq(id) {
        var r = await db.rpc("accept_passport_connection", { connection_id: id });
        if (r.error || !r.data) throw r.error || new Error("Unable to accept.");
        toast("Passports swapped. You are now connected.");
        await refresh();
    }
    async function declineReq(id) {
        var r = await db.from("passport_connections").delete().eq("id", id).select("id");
        if (r.error || !(r.data && r.data.length)) throw r.error || new Error("Unable to decline.");
        await refresh();
    }

    // Clicks are handled by position (like the rest of the book), and before the sample handler sees them.
    addEventListener("click", function (e) {
        var t = hitAt(e, "#fbody .v3add, #fbody .v3acc, #fbody .v3dec");
        if (!t) return;
        e.stopPropagation(); e.preventDefault();
        if (busyAct) return;
        busyAct = true;
        var p;
        if (t.classList.contains("v3add")) p = requestSwap(t.getAttribute("data-u"), t.getAttribute("data-n"));
        else if (t.classList.contains("v3acc")) p = acceptReq(t.getAttribute("data-id"));
        else p = declineReq(t.getAttribute("data-id"));
        p.catch(function (err) { toast((err && err.message) || "Something went wrong."); })
         .then(function () { busyAct = false; });
    }, true);

    /* ---------- friends' passports use their real cover colour ---------- */
    var _FCOV = FCOV;
    FCOV = function (n) {
        var d = FD[n];
        if (d && d.cover && /^#?[0-9a-f]{6}$/i.test(d.cover)) {
            try { var c = covShades(d.cover.charAt(0) === "#" ? d.cover : "#" + d.cover); if (c) return c; } catch (e) {}
        }
        return _FCOV(n);
    };

    // Live location is not connected to real data yet: ignore taps that would open it for a friend without one.
    var _openLive = openLive;
    openLive = function (n) { if (!FD[n] || !FD[n].now) return; return _openLive.apply(this, arguments); };

    /* ---------- a ring around friends who have a story right now ---------- */
    var _avEl = avEl;
    avEl = function (n, col) {
        var h = _avEl.apply(this, arguments), d = FD[n];
        if (d && d.stories && d.stories.length) {
            var seen = d.storySeen ? " seen" : "";
            if (h.indexOf('<div class="ring') === 0) h = h.replace('<div class="ring', '<div data-v3n="' + esc(n) + '" class="ring v3st');
            else h = '<div data-v3n="' + esc(n) + '" class="ring v3st' + seen + '">' + h + '</div>';
        }
        return h;
    };
    var storyBusy = false;
    addEventListener("click", async function (e) {
        var r = hitAt(e, ".ring.v3st");
        if (!r) return;
        e.stopPropagation(); e.preventDefault();
        if (storyBusy) return;
        var n = r.getAttribute("data-v3n"), d = FD[n];
        if (!d || !d.stories || !d.stories.length) return;
        storyBusy = true;
        try {
            var urls = await V3S.resolve(d.stories, { story: true });
            var list = d.stories.filter(function (x) { return urls[x.id]; }).map(function (x) { return { src: urls[x.id], cap: x.caption || "", grad: ["#cdd8cf", "#a9bdb0"] }; });
            if (!list.length) { toast("This story could not be loaded right now."); return; }
            d.storySeen = true;
            openStoryList(list, n + " \u00b7 story", false);
            paint();
        } catch (err) { toast("Could not open the story: " + ((err && err.message) || err)); }
        finally { storyBusy = false; }
    }, true);

    /* ---------- real QR code that links to this passport ---------- */
    function swapUrl() { return ME ? location.origin + location.pathname + "?swap=" + encodeURIComponent(MP.PROF.user || "") : ""; }
    var _qrSvg = qrSvg;
    qrSvg = function (px) {
        try {
            if (window.qrcode && ME && MP.PROF.user) {
                var q = window.qrcode(0, "M"); q.addData(swapUrl()); q.make();
                var svg = q.createSvgTag({ scalable: true, margin: 0 });
                return svg.replace("<svg ", '<svg width="' + px + '" height="' + px + '" role="img" aria-label="QR code to swap passports" ');
            }
        } catch (e) { console.warn("qr failed", e); }
        return _qrSvg.apply(this, arguments);
    };
    function paintQr() { var q = $id("qr"); if (q) q.innerHTML = qrSvg(58); }

    /* ---------- open a swap link (?swap=username) ---------- */
    function handleSwapParam() {
        var u = null;
        try { u = sessionStorage.getItem("v3swap"); } catch (e) {}
        if (!u) return;
        try { sessionStorage.removeItem("v3swap"); } catch (e) {}
        var f = $id("fsearch"); if (!f) return;
        setTimeout(function () {
            f.value = "@" + u;
            f.dispatchEvent(new Event("input", { bubbles: true }));
            toast("Looking up @" + u + "...");
        }, 1200);
    }


    /* ---------- notification bell: friend requests ---------- */
    (function(){
        var st=document.createElement("style");
        st.textContent=".tbbell,.mbell{position:relative}.v3dot{position:absolute;top:1px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#b3412f;color:#fff;font:700 10.5px/17px Inter,system-ui,sans-serif;text-align:center;box-sizing:border-box}"+
        "#v3pop{position:fixed;z-index:9999;width:330px;max-width:92vw;background:#faf8f1;border:1px solid #e3d9bf;border-radius:14px;box-shadow:0 14px 40px rgba(40,50,40,.25);padding:12px 14px;font-family:'Source Serif 4',Georgia,serif;color:#24402f}"+
        "#v3pop h6{margin:0 0 8px;font:600 11px Inter,system-ui,sans-serif;letter-spacing:.16em;color:#8a7440}"+
        "#v3pop .nr{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #eee5cf}#v3pop .nr:first-of-type{border-top:0}"+
        "#v3pop .nr .av{width:34px;height:34px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;font:600 12px Inter,system-ui,sans-serif;flex:none}"+
        "#v3pop .nr .t{flex:1;min-width:0}#v3pop .nr b{display:block;font-size:14.5px}#v3pop .nr span{font-size:12px;color:#6b7a6f}"+
        "#v3pop button{border:1px solid #d9cfb7;background:none;border-radius:16px;padding:5px 11px;font:600 12px Inter,system-ui,sans-serif;color:#6b5a2c;cursor:pointer}#v3pop button.go{background:#214a3a;border-color:#214a3a;color:#fff}"+
        "#v3pop .none{font-size:13.5px;color:#6b7a6f;padding:6px 0}";
        document.head.appendChild(st);
    })();
    var popEl=null;
    function closePop(){ if(popEl){popEl.remove();popEl=null;} }
    function updateBell(){
        var sn=hseen(), n=FR.incoming.length+MN.length+HN.filter(function(x){return !sn||x.at>sn;}).length;
        [].forEach.call(document.querySelectorAll("#tbbell,.mbell"),function(b){
            var d=b.querySelector(".v3dot");
            if(!n){ if(d) d.remove(); } else { if(!d){d=document.createElement("span");d.className="v3dot";b.appendChild(d);} d.textContent=n; }
        });
        if(popEl) drawPop();
    }
    function drawPop(){
        var h="<h6>NOTIFICATIONS</h6>";
        if(!FR.incoming.length&&!HN.length&&!MN.length) h+='<div class="none">No new notifications</div>';
        FR.incoming.forEach(function(x){
            var nm=x.display_name||x.username;
            h+='<div class="nr"><div class="av" style="background:'+colorFor(x.username)+'">'+esc(inis(nm))+'</div><div class="t"><b>'+esc(nm)+'</b><span>@'+esc(x.username)+' wants to swap passports</span></div>'+
               '<button type="button" class="go" data-a="acc" data-id="'+esc(x.connection_id)+'">Accept</button><button type="button" data-a="dec" data-id="'+esc(x.connection_id)+'">Decline</button></div>';
        });
        MN.forEach(function(x){
            h+='<div class="nr" data-msg="'+esc(x.name)+'" style="cursor:pointer"><div class="av" style="background:'+colorFor(x.user||x.name)+'">'+esc(inis(x.name))+'</div><div class="t"><b>'+esc(x.name)+' <i style="font-style:normal;color:#b3412f;font-size:11px">NEW</i></b><span>&#9993; '+(x.count>1?x.count+' new messages':'&ldquo;'+esc(String(x.body||"").slice(0,60))+'&rdquo;')+' &middot; '+esc(ago(x.at))+'</span></div></div>';
        });
        HN.slice(0,15).forEach(function(x){
            var isNew=!seenAtOpen||x.at>seenAtOpen;
            h+='<div class="nr"'+(x.k==="share"?' data-share="'+esc(x.pid)+'" style="cursor:pointer"':'')+'><div class="av" style="background:'+colorFor(x.user||x.name)+'">'+esc(inis(x.name))+'</div><div class="t"><b>'+esc(x.name)+(isNew?' <i style="font-style:normal;color:#b3412f;font-size:11px">NEW</i>':'')+'</b><span>'+(x.k==="comment"?"&#128172; commented: &ldquo;"+esc(String(x.body||"").slice(0,80))+"&rdquo;":x.k==="share"?"&#8599; shared a photo with you":"&#9829; hearted your photo")+' &middot; '+esc(ago(x.at))+'</span></div></div>';
        });
        popEl.innerHTML=h;
    }
    addEventListener("click",function(e){
        var bell=e.target.closest&&e.target.closest("#tbbell,.mbell");
        if(bell){
            e.stopPropagation(); e.preventDefault();
            if(popEl){closePop();return;}
            seenAtOpen=hseen(); popEl=document.createElement("div"); popEl.id="v3pop"; document.body.appendChild(popEl); drawPop();
            if(HN.length){ try{ localStorage.setItem(hseenKey(), HN[0].at); }catch(err){} updateBell(); }
            var r=bell.getBoundingClientRect(); popEl.style.top=(r.bottom+8)+"px"; popEl.style.right=Math.max(8,innerWidth-r.right-4)+"px";
            return;
        }
        if(popEl&&e.target.closest&&popEl.contains(e.target)){
            var mg=e.target.closest(".nr[data-msg]");
            if(mg){ e.stopPropagation(); e.preventDefault(); var mn=mg.getAttribute("data-msg"); closePop(); try{ msgShow(mn); }catch(err){ console.warn(err); } return; }
            var sh=e.target.closest(".nr[data-share]");
            if(sh){ e.stopPropagation(); e.preventDefault(); var spid=sh.getAttribute("data-share"); closePop(); if(window.V3S&&V3S.openShared) V3S.openShared(spid); return; }
            var btn=e.target.closest("button[data-a]"); e.stopPropagation(); e.preventDefault();
            if(!btn||busyAct) return;
            busyAct=true;
            (btn.getAttribute("data-a")==="acc"?acceptReq(btn.getAttribute("data-id")):declineReq(btn.getAttribute("data-id")))
              .catch(function(err){toast((err&&err.message)||"Something went wrong.");}).then(function(){busyAct=false;});
            return;
        }
        if(popEl) closePop();
    },true);

    /* ---------- start / stop ---------- */
    window.V3F = {
        requestSwap: function (u, nm) { return requestSwap(u, nm); },
        cancelRequest: function (u) { return cancelRequest(u); },
        outgoing: function () { return FR.outgoing.map(function (x) { return { username: x.username, name: x.display_name || x.username }; }); },
        pendingTo: function (u) { return FR.outgoing.some(function (x) { return x.username === u; }); },
        setMsgNotes: function(list){ MN = list || []; updateBell(); },
        start: async function (user) {
            ME = user;
            paintQr();
            try { await refresh(); } catch (e) { console.warn(e); }
            handleSwapParam();
            if (!started) {
                started = true;
                pollT = setInterval(function () { if (!document.hidden) refresh().catch(function () {}); }, 45000);
                document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh().catch(function () {}); });
            }
        }
    };

    } // with (MP)
})();
