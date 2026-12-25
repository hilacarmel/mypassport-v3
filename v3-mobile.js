/* V3 phone layout, matched to the "MyPassport: phone app preview" design.
   On screens 700px wide or less (and signed in) this shows the "passport." header and a bottom tab bar
   with My Passport, Explore, Stamps and Messages. It reads the same real data as the desktop book and
   reuses the same trip, Explore and Messages screens. The desktop book is left alone. */
(function () {
    var MP = window.MP; if (!MP) return;
    with (MP) {

    var mq = window.matchMedia("(max-width:700px)");
    var root = null, tab = "passport", sub = null, lastSig = "", opened = false, hooked = false;
    var $id = function (i) { return document.getElementById(i); };
    var PAL = ["#7a2f3a", "#214a3a", "#27405f", "#5a3a6a", "#8a6f2c", "#1f6a6a"];

    var ICON = {
        passport: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3"/><path d="M9 17h6"/></svg>',
        explore: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
        stamps: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="2 2"/><path d="M8 15l3-6 2 4 1-2 2 4"/></svg>',
        messages: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>'
    };
    var BELL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    var PERSON = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';
    var PASSP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7a6228" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3"/><path d="M9 17h6"/></svg>';
    var CHAT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2f6a53" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
    var PEN = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>';
    var SHR = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c2 .7 3.2 2.5 3.5 5"/></svg>';

    function gate() { return mq.matches && !document.body.classList.contains("obw") && typeof PROF !== "undefined" && PROF && typeof cur !== "undefined" && cur; }

    function build() {
        root = document.createElement("div"); root.id = "mob";
        root.innerHTML =
            '<header class="mhdr"><div class="mlogo">passport.</div><div class="mhr">' +
            '<button type="button" class="mbell" aria-label="Notifications">' + BELL + '</button>' +
            '<button type="button" class="mme" data-a="menu" aria-label="Account menu" id="mme"></button></div></header>' +
            '<section class="mscr" id="mS-passport"></section>' +
            '<section class="mscr" id="mS-stamps"></section>' +
            '<section class="mscr" id="mS-friends"></section>' +
            '<nav class="mtabs" aria-label="Main">' +
            ["passport:My Passport", "explore:Explore", "stamps:Stamps", "messages:Messages"].map(function (s) {
                var a = s.split(":"); return '<button type="button" data-t="' + a[0] + '" aria-label="' + a[1] + '">' + ICON[a[0]] + a[1] + (a[0] === "messages" ? '<i class="mdot" id="mdot"></i>' : '') + '</button>';
            }).join("") + '</nav>' +
            '<button type="button" class="mdim" data-a="menuoff" aria-label="Close menu"></button><div class="mmenu" id="mmenu"></div>';
        document.body.appendChild(root);
        root.addEventListener("click", onClick);

        /* thread back button for Messages */
        var m = $id("msg");
        if (m && !m.querySelector(".mback")) { var b = document.createElement("button"); b.type = "button"; b.className = "mback"; b.setAttribute("aria-label", "Back to messages"); b.innerHTML = "&#8249;"; b.addEventListener("click", function () { m.classList.remove("mth"); }); m.appendChild(b); }

        /* tap the name or photo in a conversation to open that friend's passport */
        if (m && !m.__mhk) {
            m.__mhk = true;
            m.addEventListener("click", function (e) {
                var h = e.target.closest(".mhead"); if (!h || e.target.closest(".mact") || e.target.closest(".mback")) return;
                var n = msgSel; if (!n || !FD[n]) return;
                e.stopPropagation(); e.preventDefault();
                fvFromMsg = true; fvBack = n; try { msgHide(); } catch (x) {} try { openFriend(n); } catch (x) { console.warn(x); }
            }, true);
        }
        if (m) m.addEventListener("click", function (e) { if (e.target.closest(".mrow")) setTimeout(function () { m.classList.add("mth"); }, 0); }, true);

        /* a friend's passport: lift it out of the book into its own layer */
        var fv = $id("fvw"), rp = $id("rpg");
        if (fv && rp && !hooked) {
            hooked = true; document.body.appendChild(fv); new MutationObserver(function () { skinFV(); }).observe(fv, { childList: true });
            var sync = function () { var on = rp.classList.contains("showf"); fv.classList.toggle("mshow", on); if (!on && fvFromMsg && fvBack) { var bn = fvBack; fvFromMsg = false; fvBack = null; setTimeout(function () { try { msgShow(bn); } catch (x) {} }, 0); } };
            new MutationObserver(sync).observe(rp, { attributes: true, attributeFilter: ["class"] }); sync();
        }

        /* Explore and Messages open directly, without the book turning pages */
        expSync = function () {};
        mkGlobe();
        var oRe = renderExp; renderExp = function () { var r = oRe.apply(this, arguments); if (document.body.classList.contains("mob")) placeGlobe(); return r; };
        expShow = function () {
            msgHide(); closeFriendSafe(); expWant = true; closeGC(); expOn = true; setStep(2);
            document.body.classList.add("exp"); renderExp(); $id("exp").classList.add("on"); updateTop(); paint();
        };
        var oMsg = msgShow;
        msgShow = function (n) {
            var m2 = $id("msg"), was = msgOn;
            if (expOn) expHide();
            closeFriendSafe();
            var r = oMsg.apply(this, arguments);
            if (m2) { if (n) m2.classList.add("mth"); else if (!was) m2.classList.remove("mth"); }
            paint(); return r;
        };
        var oMh = msgHide; msgHide = function () { var r = oMh.apply(this, arguments); paint(); return r; };
        var oEh = expHide; expHide = function () {
            var r = oEh.apply(this, arguments);
            setTimeout(function () { if (!expOn && !gcopen && !msgOn) setStep(1); }, 450);
            paint(); return r;
        };
    }


    /* ---------- the globe inside Explore ---------- */
    var gw = null, gwParent = null, gwNext = null, lg = null, lgParent = null, lgNext = null, mgl = null, moved = false;
    function mkGlobe() {
        if (mgl) return;
        gw = document.querySelector(".globewrap"); if (!gw) return;
        lg = gw.querySelector(".legend");
        mgl = document.createElement("div"); mgl.id = "mgl";
        mgl.innerHTML = '<div class="mgc"><div class="mgslot"></div><div class="mdrag">Drag to spin<br>Tap a country to explore</div></div>' +
            '<div class="mgs"><b class="mpct" id="mpct"></b><span class="mpl">of the world explored</span><hr>' +
            '<div class="mgn"><b id="mn1"></b><span>countries</span></div><div class="mgn"><b id="mn2"></b><span>destinations</span></div><div class="mgn"><b id="mn3"></b><span>continents</span></div><hr><div class="mlg"></div></div>';
    }
    function moveGlobeIn() {
        if (!mgl || moved) return;
        gwParent = gw.parentNode; gwNext = gw.nextSibling;
        lgParent = lg ? lg.parentNode : null; lgNext = lg ? lg.nextSibling : null;
        mgl.querySelector(".mgslot").appendChild(gw);
        if (lg) mgl.querySelector(".mlg").appendChild(lg);
        moved = true;
    }
    function moveGlobeOut() {
        if (!moved) return;
        if (lg && lgParent) lgParent.insertBefore(lg, lgNext && lgNext.parentNode === lgParent ? lgNext : null);
        if (gw && gwParent) gwParent.insertBefore(gw, gwNext && gwNext.parentNode === gwParent ? gwNext : null);
        if (mgl && mgl.parentNode) mgl.parentNode.removeChild(mgl);
        moved = false;
    }
    function placeGlobe() {
        var xr = $id("xR"); if (!xr || !mgl) return;
        moveGlobeIn();
        var after = xr.querySelector(".xchips") || xr.querySelector(".xsearch");
        if (after && after.parentNode) after.parentNode.insertBefore(mgl, after.nextSibling);
        drawFW(); if (mfw && mgl.parentNode) mgl.parentNode.insertBefore(mfw, mgl.nextSibling);
        globeStats();
    }
    function globeStats() {
        if (!mgl) return;
        var t = function (id) { var e = $id(id); return e ? e.textContent : ""; };
        var set = function (id, v) { var e = $id(id); if (e && e.textContent !== v) e.textContent = v; };
        set("mpct", t("pct") || "0%"); set("mn1", t("sc") || "0"); set("mn2", t("sd") || "0");
        set("mn3", (t("scn").split("/")[0] || "0").trim());
    }
    function setStep(n) { if (step !== n) { step = n; try { render(); } catch (e) {} } }


    /* ---------- "Where your friends are" under the globe ---------- */
    var mfw = null, mfwSig = "";
    function friendsWhere() {
        var rows = [], F = cur.friends;
        F.forEach(function (f) {
            var d = FD[f[0]] || {};
            if (d.now && d.now.live) rows.push({ n: f[0], c: f[2], t: "In " + d.now.city + (d.now.country && d.now.country !== d.now.city ? ", " + d.now.country : ""), s: "Live now", live: 1, k: d.now.country });
        });
        (cur.feed || []).forEach(function (x) {
            if (rows.some(function (r) { return r.n === x[0]; })) return;
            rows.push({ n: x[0], c: col(x[0]), t: "Stamped " + x[1] + (x[2] && x[2] !== x[1] ? ", " + x[2] : ""), s: x[6] || "", k: x[2] });
        });
        F.forEach(function (f) {
            if (rows.some(function (r) { return r.n === f[0]; })) return;
            var d = FD[f[0]] || {}, lc = d.last || (d.c && d.c[d.c.length - 1]); if (lc) rows.push({ n: f[0], c: f[2], t: "Last stamped " + lc, s: d.c.length + (d.c.length === 1 ? " country" : " countries"), k: lc });
        });
        return rows.slice(0, 6);
    }
    function drawFW() {
        if (!mfw) {
            mfw = document.createElement("div"); mfw.id = "mfw";
            mfw.addEventListener("click", function (e) {
                var r = e.target.closest(".mwr");
                if (r) { var k = r.getAttribute("data-k"); if (k) openFriendCountry(k); return; }
                if (e.target.closest(".mwadd")) { openTab("passport"); sub = "friends"; paint(true); }
            });
        }
        var rows = friendsWhere(), sg = JSON.stringify(rows);
        if (sg === mfwSig && mfw.firstChild) return;
        mfwSig = sg;
        var h = '<div class="mk" style="margin:18px 2px 8px">WHERE YOUR FRIENDS ARE</div>';
        if (!rows.length) h += '<div class="mwempty">' + (cur.friends.length ? "Your friends have not stamped anywhere yet." : "Add friends to see where they are in the world.") + (cur.friends.length ? "" : '<button type="button" class="mwadd">Add a friend</button>') + '</div>';
        else h += rows.map(function (r) {
            return '<button type="button" class="mwr" data-k="' + esc(r.k || "") + '"><div class="av" style="background:' + r.c + '">' + inits(r.n) + '</div><div class="t"><b>' + esc(r.n) + '</b><span>' + esc(r.t) + '</span></div>' +
                (r.live ? '<em class="lv"><u></u>Live now</em>' : '<em>' + esc(r.s) + '</em>') + '</button>';
        }).join("");
        mfw.innerHTML = h;
    }
    function openFriendCountry(label) {
        var nm = ""; try { nm = wname(label); } catch (e) { nm = label; }
        var wc = (window.WORLD || []).filter(function (w) { return w.n === nm || w.n === label; })[0];
        if (!wc) { try { showToast("That country is not on the globe yet."); } catch (e) {} return; }
        try { expHide(); } catch (e) {}
        setTimeout(function () { openGC(wc, { src: "explore" }); }, 30);
    }

    function inits(n) { return esc(inis(n)); }
    function col(n) { var f = cur.friends.filter(function (x) { return x[0] === n; })[0]; return f ? f[2] : "#5f8a74"; }
    function hashPal(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return PAL[h % PAL.length]; }
    function name() { return ((PROF.name || "My account") + "").trim() || "My account"; }
    function ini2(n) { var p = n.split(/\s+/).filter(Boolean); return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : (p[0] || "").charAt(1))).toUpperCase(); }

    /* ---------- header ---------- */
    function drawHeader() {
        var P = PROF, b = $id("mme"); if (!b) return;
        if (P.photo) { b.style.backgroundImage = "url(" + P.photo + ")"; b.textContent = ""; }
        else { b.style.backgroundImage = ""; b.textContent = ini2(name()); }
        var mn = $id("mmenu");
        if (mn) mn.innerHTML = '<div class="who"><div class="a"' + (P.photo ? ' style="background-image:url(' + esc(P.photo) + ')"' : "") + '>' + (P.photo ? "" : esc(ini2(name()))) + '</div><div><b>' + esc(name()) + '</b><span>' + (P.user ? "@" + esc(P.user) : "") + '</span></div></div>' +
            '<button type="button" data-a="me"><span>Edit profile</span><span aria-hidden="true">&#8250;</span></button>' +
            '<button type="button" class="out" data-a="logout">Log out</button>';
    }

    /* ---------- My Passport ---------- */
    function drawPassport() {
        var P = PROF, nm = name(), nx = null, live = {};
        try { nx = nextTrip(); } catch (e) {}
        cur.friends.forEach(function (f) { var d = FD[f[0]]; if (d && d.now && d.now.live) live[f[0]] = d.now; });
        var nat = ""; try { nat = P.nat ? natShow(P.nat) : ""; } catch (e) { nat = P.nat || ""; }
        var h = '<div class="mholder"><button type="button" class="medit" data-a="me" aria-label="Edit profile"><span>' + PEN + 'Edit</span></button>' +
            '<div class="mrow1"><div class="mph"' + (P.photo ? ' style="background-image:url(' + esc(P.photo) + ')"' : "") + '>' + (P.photo ? "" : PERSON) + '</div>' +
            '<div class="mid"><div class="mk">PASSPORT HOLDER</div><div class="nm">' + esc(nm) + '</div>' +
            (P.about ? '<div class="tg">' + esc(P.about) + '</div>' : "") + (P.user ? '<div class="un">@' + esc(P.user) + '</div>' : "") +
            '<div class="mmeta"><div><div class="mk">NATIONALITY</div><div>' + (nat ? esc(nat) : "Add nationality") + '</div></div>' +
            '<div><div class="mk">BASED IN</div><div>' + (P.base ? esc(P.base) : "Add city") + '</div></div></div></div></div>' +
            '<div class="mhr1"></div><div class="m2c">';
        if (nx) {
            var cn = labelOf(nx.t[1]), ix = UPT.indexOf(nx.t);
            h += '<button type="button" data-a="plan" data-i="' + ix + '"><span class="mk">NEXT TRIP</span><span class="v has">' + esc(nx.t[0]) + (nx.t[0] === cn ? "" : ", " + esc(cn)) + '</span></button>';
        } else {
            h += '<button type="button" data-a="planadd"><span class="mk">NEXT TRIP</span><span class="v">None planned yet</span></button>';
        }
        var nc = cur.visited.length;
        h += '<button type="button" data-a="gotostamps"><span class="mk">STAMPS</span><span class="v has">' + nc + (nc === 1 ? " country" : " countries") + '</span></button></div>';

        /* next milestone */
        var nxm = null, pv = 0;
        for (var i = 0; i < MILES.length; i++) { if (nc < MILES[i][0]) { nxm = MILES[i]; break; } pv = MILES[i][0]; }
        if (nxm) {
            var left = nxm[0] - nc, pc = Math.round((nc - pv) / (nxm[0] - pv) * 100);
            h += '<button type="button" class="mnextup" data-a="badges"><i style="width:' + pc + '%"></i><span><b>NEXT UP &middot; ' + esc(nxm[1]) + '</b></span><span>' + (nc ? left + (left === 1 ? " more country" : " more countries") : "add your first country") + '</span></button>';
        } else {
            h += '<button type="button" class="mnextup" data-a="badges"><i style="width:100%"></i><span><b>ALL MILESTONES</b></span><span>see badges</span></button>';
        }
        h += '</div>';

        /* friends */
        var F = cur.friends, n = F.length;
        h += '<div class="mh2"><b>Friends</b><span class="mcnt">' + n + (n === 1 ? " friend" : " friends") + '</span><button type="button" class="mpill" data-a="friends">' + (n ? "See all" : "+ Add friend") + '</button></div>';
        if (!n) h += '<div class="mnone">No friends yet. Swap passports to add one.</div>';
        else h += '<div class="mfl">' + F.slice(0, 5).map(friendRow).join("") + '</div>';

        /* swap card */
        var qr = ""; try { qr = qrSvg(48); } catch (e) {}
        h += '<div class="mswap"><div class="q" aria-hidden="true">' + qr + '</div><div class="tx"><div class="k">SWAP PASSPORTS</div><div>Meet a traveler? Add them by username.</div></div><button type="button" data-a="friends">Add</button></div>';
        $id("mS-passport").innerHTML = h;
    }

    function friendRow(f) {
        var d = FD[f[0]] || {}, w = d.now && d.now.live ? d.now : null, k = (d.c && d.c.length) || 0;
        var st = w ? '<span class="lv">In ' + esc(w.city) + ' now</span>' : '<span>' + k + (k === 1 ? " country" : " countries") + '</span>';
        return '<div class="mfr"><div class="av' + (w ? " live" : "") + '" style="background-color:' + f[2] + '">' + inits(f[0]) + '</div>' +
            '<button type="button" class="t" data-a="friend" data-n="' + esc(f[0]) + '"><b>' + esc(f[0]) + '</b>' + st + '</button>' +
            '<button type="button" class="mic a" data-a="friend" data-n="' + esc(f[0]) + '" aria-label="See passport"><span>' + PASSP + '</span></button>' +
            '<button type="button" class="mic b" data-a="msg" data-n="' + esc(f[0]) + '" aria-label="Message"><span>' + CHAT + '</span></button></div>';
    }

    /* ---------- Stamps ---------- */
    function drawStamps() {
        var U = upItems(), n = countries.length;
        var h = '<div class="mstop"><div><div class="mk">YOUR STAMPS</div><b>' + n + (n === 1 ? " country" : " countries") + '</b></div></div><div class="mgrid">';
        U.forEach(function (t) {
            var ix = UPT.indexOf(t), cn = labelOf(t[1]);
            h += '<div class="mst up" role="button" tabindex="0" data-u="' + ix + '" aria-label="Open ' + esc(t[0]) + ' trip"><div class="cc">UPCOMING</div><div class="cy">' + esc(t[0]) + '</div>' + (t[0] === cn ? "" : '<div class="co">' + esc(cn) + '</div>') + '<div class="dt">' + esc(t.range || "Dates to be decided") + '</div></div>';
        });
        countries.forEach(function (c, i) {
            var colr = hashPal(c.name), city = "";
            try { var t = c.trips[c.trips.length - 1]; city = t && t[0] ? String(t[0]) : ""; } catch (e) {}
            var big = city && city !== c.name ? city : c.name, small = big === c.name ? "" : c.name;
            var cc = (CISO[c.name] || c.name.replace(/[^A-Za-z]/g, "").slice(0, 3)).toUpperCase();
            h += '<div class="sw mst' + (anyShared(c) ? " on" : "") + '" role="button" tabindex="0" data-i="' + i + '" style="--c:' + colr + '" aria-label="Open ' + esc(c.name) + '">' +
                '<button type="button" class="v3sx mx" aria-label="Remove this stamp"><i>&times;</i></button><div class="shr" title="Shared with friends">' + SHR + '</div>' +
                '<div class="cc">' + esc(cc) + '</div><div class="cy">' + esc(big) + '</div>' + (small ? '<div class="co">' + esc(small) + '</div>' : "") + '<div class="dt">Since ' + esc(String(c.since)) + '</div></div>';
        });
        h += '</div><button type="button" class="maddb" data-a="add"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add a trip</button>';
        $id("mS-stamps").innerHTML = h;
    }

    /* ---------- Add friends ---------- */
    function drawFriends() {
        var F = cur.friends, n = F.length;
        var h = '<button type="button" class="mbk" data-a="back" aria-label="Back"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Add friends</button>';
        h += '<div class="mk" style="margin-top:2px">FIND BY USERNAME</div><div class="mfind"><input id="mfu" type="text" autocapitalize="none" autocorrect="off" autocomplete="off" placeholder="@username" aria-label="Their username"></div><div id="mfres"></div>';
        var og = (window.V3F && V3F.outgoing) ? V3F.outgoing() : [];
        if (og.length) h += '<div class="mh2"><b>Requests you sent</b><span>' + og.length + ' waiting</span></div><div class="mfl">' + og.map(function (x) { return '<div class="mrq"><div class="av" style="background:' + hashPal(x.username) + '">' + esc(inis(x.name)) + '</div><div class="t"><b>' + esc(x.name) + '</b><span>@' + esc(x.username) + ' &middot; waiting</span></div><button type="button" class="mlcancel" data-u="' + esc(x.username) + '">Cancel</button></div>'; }).join("") + '</div>';
        h += '<div class="mh2"><b>Your friends</b><span>' + n + (n === 1 ? " friend" : " friends") + '</span></div>';
        h += n ? '<div class="mfl">' + F.map(friendRow).join("") + '</div>' : '<div class="mnone">No friends yet. Send a swap request to someone you know.</div>';
        $id("mS-friends").innerHTML = h;
    }

    /* ---------- actions ---------- */
    function openTab(t) {
        closeFriendSafe(); menu(false); try { closeGC(); } catch (e) {}
        if (t === "messages") { if (!msgOn) msgShow(); }
        else if (t === "explore") { if (msgOn) msgHide(); if (!expOn) expShow(); }
        else { if (msgOn) msgHide(); if (expOn) expHide(); tab = t; sub = null; }
        paint(true);
    }

    /* ---------- a friend's passport, in the phone design ---------- */
    var fvAll = false, fvName = "", fvFromMsg = false, fvBack = null;
    function skinFV() {
        var box = $id("fvw");
        if (!box || !document.body.classList.contains("mob")) return;
        if (box.querySelector(".mfvc") || !box.querySelector(".fvid") || box.querySelector(".fvid.sm") || box.querySelector("#fvswap")) return;
        var n = fopen, d = FD[n]; if (!d) return;
        if (fvName !== n) { fvName = n; fvAll = false; }
        var cm = cmp(d.c), card = box.querySelector(".fvid"), sp = card.querySelector("span");
        if (sp) sp.textContent = "@" + d.u;
        var live = d.now && d.now.live ? "In " + d.now.city + " now" : "";
        var info = card.querySelector("div"); if (live && info) { var lv = document.createElement("em"); lv.className = "mfvlive"; lv.textContent = "\u25CF " + live; info.appendChild(lv); }
        var st = document.createElement("div"); st.className = "mfvc";
        st.innerHTML = '<div><b>' + d.c.length + '</b><small>COUNTRIES</small></div><div><b>' + cm.both.length + '</b><small>IN COMMON</small></div>';
        card.appendChild(st);
        var tabs = box.querySelector(".fvtabs");
        if (tabs && cm.both.length) {
            var bn = document.createElement("div"); bn.className = "mfvb";
            var names = cm.both.slice(0, 2).map(function (x) { return shortC(x); });
            bn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7a6228" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><div>You have both been to <b>' + esc(names.join(" and ")) + '</b>' + (cm.both.length > 2 ? ' and ' + (cm.both.length - 2) + ' more' : '') + '</div>';
            tabs.parentNode.insertBefore(bn, tabs);
        }
        var g = box.querySelector(".mgrid");
        if (g) {
            var list = d.c.slice().reverse(), show = fvAll ? list : list.slice(0, 9);
            g.innerHTML = show.map(function (x) {
                var c = hashPal(x), iso = (CISO[x] || x.slice(0, 3)).toUpperCase(), both = cm.both.indexOf(x) > -1;
                return '<div class="mst" data-c="' + esc(x) + '" style="--c:' + c + '"><small>' + esc(iso) + '</small><b>' + esc(shortC(x)) + '</b>' + (both ? '<span class="both">YOU BOTH</span>' : '') + '</div>';
            }).join("");
            var more = box.querySelector(".more");
            if (more) more.parentNode.removeChild(more);
            if (list.length > 9) {
                var mb = document.createElement("button"); mb.type = "button"; mb.className = "mfvmore";
                mb.textContent = fvAll ? "Show fewer" : "+ " + (list.length - 9) + " more countries";
                mb.addEventListener("click", function () { fvAll = !fvAll; box.innerHTML = ""; renderFV(); });
                g.parentNode.insertBefore(mb, g.nextSibling);
            }
            var lab = document.createElement("div"); lab.className = "mfvh";
            lab.innerHTML = '<b>' + esc(n.split(" ")[0]) + "'s stamps</b><span>Friends only</span>";
            g.parentNode.insertBefore(lab, g);
        }
        Array.prototype.forEach.call(box.querySelectorAll(".fvbody > .sec"), function (x) { if (!x.nextElementSibling) x.parentNode.removeChild(x); });
        var back = box.querySelector("#fvback"); if (back) back.innerHTML = "&#8249; " + (fvFromMsg ? "Messages" : "Friends");
    }

    function closeFriendSafe() { try { if (fopen) closeFriend(); } catch (e) {} fvFromMsg = false; fvBack = null; }
    function menu(on) { var m = $id("mmenu"), d = root && root.querySelector(".mdim"); if (m) m.classList.toggle("on", !!on); if (d) d.classList.toggle("on", !!on); }


    /* ---------- type a username, see who it is (same lookup the desktop search uses) ---------- */
    var mlv = 0, mlt = null;
    function lookRender(h) { var r = $id("mfres"); if (r) r.innerHTML = h || ""; }
    function onLookupInput(e) {
        var inp = e.target; clearTimeout(mlt); mlv++; var v = mlv, q = inp.value.trim().replace(/^@/, "");
        lookRender("");
        if (!/^[A-Za-z0-9_.]{3,20}$/.test(q)) return;
        lookRender('<div class="mlk">Looking...</div>');
        mlt = setTimeout(function () { lookupUser(q, v); }, 350);
    }
    async function lookupUser(q, v) {
        var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB; if (!db || !db.rpc) return lookRender("");
        var r; try { r = await db.rpc("lookup_passport", { requested_username: q }); } catch (e) { return lookRender(""); }
        if (v !== mlv) return;
        var box = $id("mfu"); if (!box || box.value.trim().replace(/^@/, "").toLowerCase() !== String(q).toLowerCase()) return lookRender("");
        var f = r && r.data; if (!f || r.error) return lookRender("");
        if (f.status === "not_found") return lookRender('<div class="mlk">No passport found with that username.</div>');
        if (f.is_owner) return lookRender('<div class="mlk">This is your own passport.</div>');
        if (f.status === "private") return lookRender('<div class="mlk">This passport is private.</div>');
        if (["available", "exchange_required"].indexOf(f.status) < 0) return lookRender('<div class="mlk">This passport is unavailable.</div>');
        var nm = f.display_name || f.username, act;
        if (f.connection_status === "accepted") act = '<em>Friends &#10003;</em>';
        else if (f.connection_status === "pending") act = '<em>Requested &#10003;</em><button type="button" class="mlcancel" data-u="' + esc(f.username) + '">Cancel</button>';
        else act = '<button type="button" class="mlswap" data-u="' + esc(f.username) + '" data-n="' + esc(nm) + '">Send request</button>';
        lookRender('<div class="mlr"><div class="av" style="background:' + hashPal(f.username) + '">' + esc(inis(nm)) + '</div><div class="t"><b>' + esc(nm) + '</b><span>@' + esc(f.username) + '</span></div>' + act + '</div>');
    }
    document.addEventListener("input", function (e) { if (e.target && e.target.id === "mfu") onLookupInput(e); });
    document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && e.target.id === "mfu") { e.preventDefault(); var b = document.querySelector("#mfres .mlswap"); if (b && !b.disabled) b.click(); } });

    function onClick(e) {
        var t = e.target.closest(".mtabs button");
        if (t) { openTab(t.getAttribute("data-t")); return; }
        if (e.target.closest(".mbell")) { menu(false); return; }   /* the notification code handles the rest */
        var sw = e.target.closest(".mgrid .mst");
        if (sw && !e.target.closest(".v3sx")) {
            if (sw.classList.contains("up")) { openUpcoming(+sw.getAttribute("data-u")); return; }
            var i = +sw.getAttribute("data-i"); if (countries[i]) openCountry(countries[i], i); return;
        }
        var cb = e.target.closest(".mlcancel");
        if (cb) {
            var cu = cb.getAttribute("data-u"); cb.disabled = true; cb.textContent = "Cancelling...";
            if (window.V3F && V3F.cancelRequest) { Promise.resolve(V3F.cancelRequest(cu)).then(function () { mlv++; lookupUser(cu, mlv); paint(true); }).catch(function (x) { cb.disabled = false; cb.textContent = "Cancel"; try { showToast((x && x.message) || "Something went wrong."); } catch (y) {} }); }
            return;
        }
        var sb = e.target.closest(".mlswap");
        if (sb) {
            var su = sb.getAttribute("data-u"), sn = sb.getAttribute("data-n"); sb.disabled = true; sb.textContent = "Sending...";
            if (window.V3F && V3F.requestSwap) { Promise.resolve(V3F.requestSwap(su, sn)).then(function () { mlv++; lookupUser(su, mlv); }).catch(function (x) { sb.disabled = false; sb.textContent = "Send request"; try { showToast((x && x.message) || "Something went wrong."); } catch (y) {} }); }
            return;
        }
        var a = e.target.closest("[data-a]"); if (!a) return;
        var act = a.getAttribute("data-a"), n = a.getAttribute("data-n");
        if (act === "menu") { menu(!$id("mmenu").classList.contains("on")); }
        else if (act === "menuoff") { menu(false); }
        else if (act === "me") { menu(false); openProfile(); }
        else if (act === "logout") {
            menu(false);
            var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
            Promise.resolve(db && db.auth && db.auth.signOut ? db.auth.signOut() : 0).catch(function () {}).then(function () { location.reload(); });
        }
        else if (act === "gotostamps") { openTab("stamps"); }
        else if (act === "friends") { sub = "friends"; tab = "passport"; paint(true); var sc = $id("mS-friends"); if (sc) sc.scrollTop = 0; }
        else if (act === "back") { sub = null; paint(true); }
        else if (act === "add") { openAdd(); }
        else if (act === "badges") { try { openBadges(); } catch (x) { console.warn(x); } }
        else if (act === "plan") { var ix = +a.getAttribute("data-i"); if (ix >= 0) openUpcoming(ix); }
        else if (act === "planadd") { openAdd(); try { addMode = "plan"; drawAdd(); } catch (x) {} }
        else if (act === "friend") { try { openFriend(n); } catch (x) { console.warn(x); } }
        else if (act === "msg") { msgShow(n); }
        else if (act === "req") {
            var inp = $id("mfu"), u = inp && inp.value.trim().replace(/^@/, "");
            if (!u) { try { showToast("Type their @username first."); } catch (x) {} return; }
            if (window.V3F && V3F.requestSwap) { Promise.resolve(V3F.requestSwap(u, u)).then(function () { if (inp) inp.value = ""; }).catch(function () {}); }
        }
    }

    function sig() {
        var P = PROF || {};
        return JSON.stringify([tab, sub, msgOn, expOn, P.name, P.user, P.base, P.photo, P.about, P.nat, cur.visited.length, cur.places.length, cur.friends.length, (window.V3F && V3F.outgoing ? V3F.outgoing().map(function (x) { return x.username; }).join(",") : ""),
            countries.map(function (c) { return c.name + c.trips.length + c.since + (anyShared(c) ? "s" : ""); }), UPT.length, UPT.map(function (t) { return t[0] + (t.range || ""); }),
            cur.friends.map(function (f) { var d = FD[f[0]]; return f[0] + (d && d.now ? d.now.city + d.now.live : "") + (d && d.c ? d.c.length : 0); })]);
    }

    function paint(force) {
        if (!root) return;
        var s = sig();
        if (force || s !== lastSig) {
            lastSig = s;
            /* do not rebuild while someone is typing in a box */
            var ae = document.activeElement;
            if (!(ae && root.contains(ae) && ae.tagName === "INPUT" && !force)) {
                var ids = ["mS-passport", "mS-stamps", "mS-friends"], keep = {};
                ids.forEach(function (id) { var el = $id(id); keep[id] = el ? el.scrollTop : 0; });
                drawHeader(); drawPassport(); drawStamps(); drawFriends();
                ids.forEach(function (id) { var el = $id(id); if (el) el.scrollTop = keep[id]; });
            }
        }
        var cso = $id("cs"), gcv = !!gcopen || !!(cso && cso.classList.contains("on"));
        var active = msgOn ? "messages" : (expOn || gcv) ? "explore" : tab;
        var show = msgOn || expOn || gcv ? null : (sub === "friends" ? "friends" : tab);
        ["passport", "stamps", "friends"].forEach(function (k) { var el = $id("mS-" + k); if (el) el.classList.toggle("on", k === show); });
        [].forEach.call(root.querySelectorAll(".mtabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-t") === active); });
        var mun = 0; try { Object.keys(MUN).forEach(function (k) { mun += MUN[k] || 0; }); } catch (e) {}
        var d = $id("mdot"); if (d) d.classList.toggle("on", mun > 0 && !msgOn);
    }

    function tick() {
        var on = !!gate();
        document.body.classList.toggle("mob", on);
        if (!on) { if (moved) { moveGlobeOut(); if (expOn) expHide(); } return; }
        if (!root) build();
        if (!opened && typeof isOpen !== "undefined" && !isOpen) { opened = true; try { setOpen(true); } catch (e) {} }
        paint(); if (expOn) { globeStats(); drawFW(); }
    }

    setInterval(tick, 600);
    if (mq.addEventListener) mq.addEventListener("change", tick); else if (mq.addListener) mq.addListener(tick);
    setTimeout(tick, 300);
    window.V3Mob = { tick: tick, tab: openTab };

    } // with
})();

/* Show / Hide on the password box of the sign-in and create-account screens (phone only; no sign-in logic is touched) */
(function () {
    var ob = document.getElementById("ob"); if (!ob) return;
    function add() {
        var pw = document.getElementById("o-pw");
        if (!pw || pw.getAttribute("data-tg")) return;
        pw.setAttribute("data-tg", "1");
        var box = document.createElement("span"); box.className = "pwbox"; box.style.display = "block";
        pw.parentNode.insertBefore(box, pw); box.appendChild(pw);
        var b = document.createElement("button"); b.type = "button"; b.className = "pwtog"; b.textContent = "Show"; b.setAttribute("aria-label", "Show or hide password");
        b.addEventListener("click", function () { var on = pw.type === "password"; pw.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; });
        box.appendChild(b);
    }
    /* "Continue with Google / Apple": shown for now, not connected yet */
    var G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
    var A = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#111" d="M16.4 12.6c0-2.4 2-3.5 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.600-1-2.700-4.100zM14 5.500c.7-.8 1.100-1.900 1-3-1 0-2.100.7-2.800 1.500-.6.700-1.200 1.800-1 2.900 1.100.1 2.100-.6 2.800-1.400z"/></svg>';
    function social() {
        var row = ob.querySelector(".obrow"), pw = document.getElementById("o-pw");
        if (!row || !pw || document.getElementById("o-name") || ob.querySelector(".obsoc")) return;
        var box = document.createElement("div"); box.className = "obsoc";
        box.innerHTML = '<button type="button" class="obsb" data-p="Google">' + G + 'Continue with Google</button>' +
            '<button type="button" class="obsb" data-p="Apple">' + A + 'Continue with Apple</button>' +
            '<div class="obor"><span>or use email</span></div>';
        box.addEventListener("click", function (e) {
            var b = e.target.closest(".obsb"); if (!b) return;
            var er = document.getElementById("o-err");
            if (er) { er.style.color = "#6b6350"; er.textContent = b.getAttribute("data-p") + " sign-in is coming soon. For now, use your email and password."; }
        });
        var first = ob.querySelector(".obcard label"); if (first) first.parentNode.insertBefore(box, first); else row.parentNode.insertBefore(box, row.nextSibling);
    }
    new MutationObserver(function () { add(); social(); }).observe(ob, { childList: true }); add(); social();
})();
