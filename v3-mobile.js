/* V3 phone layout. On screens 700px wide or less (and signed in) this shows a bottom tab bar with
   Passport, Stamps, Explore and Messages. It reads the same real data as the desktop book and
   reuses the same trip, Explore and Messages screens. The desktop book is left alone. */
(function () {
    var MP = window.MP; if (!MP) return;
    with (MP) {

    var mq = window.matchMedia("(max-width:700px)");
    var root = null, tab = "passport", sub = null, lastSig = "", opened = false, hooked = false;
    var $id = function (i) { return document.getElementById(i); };

    var ICON = {
        passport: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16.5h6"/></svg>',
        stamps: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/></svg>',
        explore: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
        messages: '<svg viewBox="0 0 24 24"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V17h-.5A2.5 2.5 0 0 1 4 14.5z"/></svg>',
        bell: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>'
    };

    function gate() { return mq.matches && !document.body.classList.contains("obw") && typeof PROF !== "undefined" && PROF && typeof cur !== "undefined" && cur; }

    function build() {
        root = document.createElement("div"); root.id = "mob";
        root.innerHTML =
            '<section class="mscr" id="mS-passport"></section>' +
            '<section class="mscr" id="mS-stamps"></section>' +
            '<section class="mscr" id="mS-friends"></section>' +
            '<nav class="mtabs" aria-label="Main">' +
            ["passport:Passport", "stamps:Stamps", "explore:Explore", "messages:Messages"].map(function (s) {
                var a = s.split(":"); return '<button type="button" data-t="' + a[0] + '" aria-label="' + a[1] + '">' + ICON[a[0]] + '<span>' + a[1] + '</span>' + (a[0] === "messages" ? '<i class="mdot" id="mdot"></i>' : '') + '</button>';
            }).join("") + '</nav>';
        document.body.appendChild(root);
        root.addEventListener("click", onClick);

        /* thread back button for Messages */
        var m = $id("msg");
        if (m && !m.querySelector(".mback")) { var b = document.createElement("button"); b.type = "button"; b.className = "mback"; b.setAttribute("aria-label", "Back to messages"); b.innerHTML = "&#8249;"; b.addEventListener("click", function () { m.classList.remove("mth"); }); m.appendChild(b); }
        if (m) m.addEventListener("click", function (e) { if (e.target.closest(".mrow")) setTimeout(function () { m.classList.add("mth"); }, 0); }, true);

        /* a friend's passport: lift it out of the book into its own layer */
        var fv = $id("fvw"), rp = $id("rpg");
        if (fv && rp && !hooked) {
            hooked = true; document.body.appendChild(fv);
            var sync = function () { fv.classList.toggle("mshow", rp.classList.contains("showf")); };
            new MutationObserver(sync).observe(rp, { attributes: true, attributeFilter: ["class"] }); sync();
        }

        /* Explore and Messages open directly, without the book turning pages */
        expSync = function () {};
        expShow = function () {
            msgHide(); closeFriendSafe(); expWant = true; closeGC(); expOn = true;
            document.body.classList.add("exp"); renderExp(); $id("exp").classList.add("on"); updateTop(); paint();
        };
        var oMsg = msgShow;
        msgShow = function (n) {
            var m2 = $id("msg");
            if (m2) { if (n) m2.classList.add("mth"); else if (!msgOn) m2.classList.remove("mth"); }
            if (expOn) expHide();
            closeFriendSafe();
            var r = oMsg.apply(this, arguments); paint(); return r;
        };
        var oMh = msgHide; msgHide = function () { var r = oMh.apply(this, arguments); paint(); return r; };
        var oEh = expHide; expHide = function () { var r = oEh.apply(this, arguments); paint(); return r; };
    }

    function inits(n) { return esc(inis(n)); }
    function col(n) { var f = cur.friends.filter(function (x) { return x[0] === n; })[0]; return f ? f[2] : "#5f8a74"; }
    function avatar(n, c) { return '<div class="av" style="background:' + (c || col(n)) + '">' + inits(n) + '</div>'; }

    /* ---------- Passport ---------- */
    function drawPassport() {
        var P = PROF, nm = (P.name || "My account").trim() || "My account";
        var live = []; try { live = liveList(); } catch (e) {}
        var nx = null; try { nx = nextTrip(); } catch (e) {}
        var base = P.base ? " &middot; Based in " + esc(P.base) : "";
        var h = '<div class="mtop"><h1>MyPassport</h1><button type="button" class="mbell" aria-label="Notifications">' + ICON.bell + '</button>' +
            '<button type="button" class="mme" data-a="me" aria-label="My profile"' + (P.photo ? ' style="background-image:url(' + esc(P.photo) + ')"' : '') + '>' + (P.photo ? '' : esc(nm.charAt(0).toUpperCase())) + '</button></div>';
        h += '<div class="mcard"><div class="mk">PASSPORT</div><div class="mhold"><div class="mav"' + (P.photo ? ' style="background-image:url(' + esc(P.photo) + ')"' : '') + '>' + (P.photo ? '' : esc(nm.charAt(0).toUpperCase())) + '</div>' +
            '<div><b>' + esc(nm) + '</b><span>' + (P.user ? "@" + esc(P.user) : "") + base + '</span></div></div>' +
            '<div class="mstats"><button type="button" data-a="stamps"><b>' + cur.visited.length + '</b><span>COUNTRIES</span></button>' +
            '<button type="button" data-a="stamps"><b>' + cur.places.length + '</b><span>TRIPS</span></button>' +
            '<button type="button" data-a="friends"><b>' + cur.friends.length + '</b><span>FRIENDS</span></button></div>' +
            '<div class="mmrz" aria-hidden="true">' + (function () { try { return esc(mrzLine()); } catch (e) { return ""; } })() + '</div></div>';

        if (live.length) {
            h += '<div class="mlbl">LIVE NOW<span>Friends who share location</span></div><div class="mlive">' + live.slice(0, 8).map(function (f) {
                var w = FD[f[0]].now; return '<button type="button" class="mlv" data-a="live" data-n="' + esc(f[0]) + '">' + avatar(f[0], f[2]) + '<div><b>' + esc(f[0].split(" ")[0]) + '</b><small>' + esc(w.city) + (w.country && w.country !== w.city ? ", " + esc(w.country) : "") + '</small></div></button>';
            }).join("") + '</div>';
        }

        if (nx) {
            var d = nx.ts ? new Date(nx.ts) : null, cn = labelOf(nx.t[1]), ix = UPT.indexOf(nx.t);
            var stops = 0; try { (nx.t.days || []).forEach(function (dd) { stops += (dd.stops || dd.items || []).length; }); } catch (e) {}
            h += '<button type="button" class="mnext" data-a="plan" data-i="' + ix + '"><div class="mdate"><small>' + (d ? ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][d.getMonth()] : "TBD") + '</small><b>' + (d ? d.getDate() : "&middot;&middot;") + '</b></div>' +
                '<div class="mt"><small>NEXT UP' + (nx.ts ? " &middot; " + esc(inDays(nx.days)).toUpperCase() : "") + '</small><b>' + esc(nx.t[0]) + (nx.t[0] === cn ? "" : ", " + esc(cn)) + '</b><span>' + (nx.t.range ? esc(nx.t.range) : "Dates to be decided") + '</span></div><span aria-hidden="true">&#8250;</span></button>';
        } else {
            h += '<button type="button" class="mnext none" data-a="add"><div class="mt"><small>NEXT TRIP</small><b>None planned yet</b><span>+ Plan one</span></div></button>';
        }

        var feed = (cur.feed || []).slice(0, 4);
        h += '<div class="mlbl">FRIEND ACTIVITY</div>';
        if (!feed.length) h += '<div class="mempty">' + (cur.friends.length ? "When friends add a stamp, you will see it here." : "No friends yet. Swap passports to add one.") + '</div>';
        else h += '<div class="mfeed">' + feed.map(function (f) {
            return '<button type="button" class="mrowf" data-a="friend" data-n="' + esc(f[0]) + '">' + avatar(f[0]) + '<div class="t"><b>' + esc(f[0]) + ' stamped ' + esc(f[1]) + '</b><span>' + esc(f[2]) + (f[6] ? " &middot; " + esc(f[6]) : "") + '</span></div></button>';
        }).join("") + '</div>';
        $id("mS-passport").innerHTML = h;
    }

    /* ---------- Stamps ---------- */
    function drawStamps() {
        var U = upItems(), nU = U.length, n = countries.length;
        var h = '<div class="mtop"><h1>Stamps</h1><button type="button" class="mpill" data-a="globe">View on globe</button></div>';
        h += '<div class="mlbl">STAMPS &amp; VISAS<span>' + n + (n === 1 ? " country" : " countries") + '</span></div><div class="mgrid">';
        countries.forEach(function (c, i) { h += wrap(c, i); });
        h += '<button type="button" class="madd" data-a="add"><b>+</b>ADD A TRIP</button></div>';
        if (nU) {
            h += '<div class="mlbl">COMING UP</div><div class="mfeed">' + U.map(function (t) {
                var ix = UPT.indexOf(t); return '<button type="button" class="mrowf" data-a="plan" data-i="' + ix + '"><div class="av" style="background:#fff;border:1.5px dashed #c9a24a;color:#6f5b2a">' + esc(String(t[0]).slice(0, 2).toUpperCase()) + '</div><div class="t"><b>' + esc(t[0]) + '</b><span>' + esc(t.range || "Dates to be decided") + '</span></div><span aria-hidden="true" style="color:#6f5b2a;font:600 13px Inter,sans-serif">Open</span></button>';
            }).join("") + '</div>';
        }
        $id("mS-stamps").innerHTML = h;
    }

    /* ---------- Friends ---------- */
    function drawFriends() {
        var F = cur.friends;
        var h = '<div class="mtop"><button type="button" class="mback2" data-a="back" aria-label="Back">&#8249; Passport</button><h1 style="text-align:right;font-size:20px">Friends</h1></div>';
        h += '<div class="mlbl" style="margin-top:6px">ADD A FRIEND</div><div class="mfind"><input id="mfu" type="text" inputmode="text" autocapitalize="none" autocorrect="off" placeholder="Their @username" aria-label="Their username"><button type="button" data-a="req">Send request</button></div>';
        h += '<div class="mlbl">YOUR TRAVEL CIRCLE<span>' + F.length + (F.length === 1 ? " friend" : " friends") + '</span></div>';
        if (!F.length) h += '<div class="mempty">No friends yet. Send a swap request to someone you know.</div>';
        else h += '<div class="mfeed">' + F.map(function (f) {
            var d = FD[f[0]] || {}, k = (d.c && d.c.length) || 0, w = d.now;
            return '<button type="button" class="mrowf" data-a="friend" data-n="' + esc(f[0]) + '">' + avatar(f[0], f[2]) + '<div class="t"><b>' + esc(f[0]) + '</b><span>' + (w ? "In " + esc(w.city) + " now" : k + (k === 1 ? " country" : " countries")) + '</span></div></button>';
        }).join("") + '</div>';
        $id("mS-friends").innerHTML = h;
    }

    /* ---------- actions ---------- */
    function openTab(t) {
        closeFriendSafe();
        if (t === "messages") { if (!msgOn) msgShow(); }
        else if (t === "explore") { if (msgOn) msgHide(); if (!expOn) expShow(); }
        else { if (msgOn) msgHide(); if (expOn) expHide(); closeFriendSafe(); tab = t; sub = null; }
        paint(true);
    }
    function closeFriendSafe() { try { if (fopen) closeFriend(); } catch (e) {} }

    function onClick(e) {
        var t = e.target.closest(".mtabs button");
        if (t) { openTab(t.getAttribute("data-t")); return; }
        if (e.target.closest(".mbell")) return;            /* handled by the notification code */
        var sw = e.target.closest(".mgrid .sw");
        if (sw && !e.target.closest(".v3sx")) {
            if (sw.classList.contains("up")) { openUpcoming(+sw.getAttribute("data-u")); return; }
            var i = +sw.getAttribute("data-i"); if (countries[i]) openCountry(countries[i], i); return;
        }
        var a = e.target.closest("[data-a]"); if (!a) return;
        var act = a.getAttribute("data-a"), n = a.getAttribute("data-n");
        if (act === "me") { openProfile(); }
        else if (act === "stamps") { openTab("stamps"); }
        else if (act === "friends") { sub = "friends"; tab = "passport"; paint(true); }
        else if (act === "back") { sub = null; paint(true); }
        else if (act === "add") { openAdd(); }
        else if (act === "plan") { var ix = +a.getAttribute("data-i"); if (ix >= 0) openUpcoming(ix); }
        else if (act === "friend") { try { openFriend(n); } catch (x) { console.warn(x); } }
        else if (act === "live") { try { openLive(n); } catch (x) { console.warn(x); } }
        else if (act === "globe") { try { showToast("The globe is on the big-screen version for now."); } catch (x) {} }
        else if (act === "req") {
            var inp = $id("mfu"), u = inp && inp.value.trim().replace(/^@/, "");
            if (!u) { try { showToast("Type their @username first."); } catch (x) {} return; }
            if (window.V3F && V3F.requestSwap) { Promise.resolve(V3F.requestSwap(u, u)).then(function () { if (inp) inp.value = ""; }).catch(function () {}); }
        }
    }

    function sig() {
        var P = PROF || {};
        return JSON.stringify([tab, sub, msgOn, expOn, P.name, P.user, P.base, P.photo, cur.visited.length, cur.places.length, cur.friends.length,
            countries.map(function (c) { return c.name + c.trips.length + (anyShared(c) ? "s" : ""); }), UPT.length, UPT.map(function (t) { return t[0] + (t.range || ""); }),
            (cur.feed || []).slice(0, 4).map(function (f) { return f[0] + f[1]; }),
            cur.friends.map(function (f) { var d = FD[f[0]]; return f[0] + (d && d.now ? d.now.city : "") + (d && d.c ? d.c.length : 0); })]);
    }

    function paint(force) {
        if (!root) return;
        var s = sig();
        if (force || s !== lastSig) {
            lastSig = s;
            /* do not rebuild while someone is typing in a box */
            var ae = document.activeElement;
            if (!(ae && root.contains(ae) && ae.tagName === "INPUT" && !force)) {
                var keep = {}; ["mS-passport", "mS-stamps", "mS-friends"].forEach(function (id) { var el = $id(id); keep[id] = el ? el.scrollTop : 0; });
                drawPassport(); drawStamps(); drawFriends();
                ["mS-passport", "mS-stamps", "mS-friends"].forEach(function (id) { var el = $id(id); if (el) el.scrollTop = keep[id]; });
            }
        }
        var active = msgOn ? "messages" : expOn ? "explore" : tab;
        var show = msgOn || expOn ? null : (sub === "friends" ? "friends" : tab);
        ["passport", "stamps", "friends"].forEach(function (k) { var el = $id("mS-" + k); if (el) el.classList.toggle("on", k === show); });
        [].forEach.call(root.querySelectorAll(".mtabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-t") === active); });
        var mun = 0; try { Object.keys(MUN).forEach(function (k) { mun += MUN[k] || 0; }); } catch (e) {}
        var d = $id("mdot"); if (d) { d.textContent = mun > 9 ? "9+" : mun; d.classList.toggle("on", mun > 0 && !msgOn); }
    }

    function tick() {
        var on = !!gate();
        document.body.classList.toggle("mob", on);
        if (!on) return;
        if (!root) build();
        if (!opened && typeof isOpen !== "undefined" && !isOpen) { opened = true; try { setOpen(true); } catch (e) {} }
        paint();
    }

    setInterval(tick, 600);
    if (mq.addEventListener) mq.addEventListener("change", tick); else if (mq.addListener) mq.addListener(tick);
    setTimeout(tick, 300);
    window.V3Mob = { tick: tick, tab: openTab };

    } // with
})();
