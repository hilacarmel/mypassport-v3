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
            '<section class="mscr" id="mS-security"></section>' +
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
            hooked = true; document.body.appendChild(fv); new MutationObserver(function () { skinFV(); skinFC(); }).observe(fv, { childList: true });
            var sync = function () { var on = rp.classList.contains("showf"); fv.classList.toggle("mshow", on); if (!on && window.__xback) { var xb = window.__xback; window.__xback = false; setTimeout(function () { try { if (xb === "friends") { tab = "passport"; sub = "friends"; paint(true); } else expShow(); } catch (x) {} }, 0); } if (!on && fvFromMsg && fvBack) { var bn = fvBack; fvFromMsg = false; fvBack = null; setTimeout(function () { try { msgShow(bn); } catch (x) {} }, 0); } };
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
    function wavatar(r) {
        var d = FD[r.n] || {}, a = '<div class="av" style="background:' + r.c + '">' + inits(r.n) + '</div>';
        return d.stories && d.stories.length ? '<div class="ring v3st' + (d.storySeen ? " seen" : "") + '" data-v3n="' + esc(r.n) + '">' + a + '</div>' : a;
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
            return '<button type="button" class="mwr" data-k="' + esc(r.k || "") + '">' + wavatar(r) + '<div class="t"><b>' + esc(r.n) + '</b><span>' + esc(r.t) + '</span></div>' +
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
    window.V3MobPal = function (s) { return hashPal(s); };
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
            '<button type="button" data-a="security"><span>Password &amp; security</span><span aria-hidden="true">&#8250;</span></button>' +
            '<button type="button" class="out" data-a="logout">Log out</button>';
    }

    window.addEventListener("v3-mystories", function () { try { paint(true); } catch (e) {} });

    /* ---------- My Passport ---------- */
    function drawPassport() {
        var P = PROF, nm = name(), nx = null, live = {};
        try { nx = nextTrip(); } catch (e) {}
        cur.friends.forEach(function (f) { var d = FD[f[0]]; if (d && d.now && d.now.live) live[f[0]] = d.now; });
        var nat = ""; try { nat = P.nat ? natShow(P.nat) : ""; } catch (e) { nat = P.nat || ""; }
        var myst = !!(window.V3S && V3S.myCount && V3S.myCount());
        var h = '<div class="mholder"><button type="button" class="medit" data-a="me" aria-label="Edit profile"><span>' + PEN + 'Edit</span></button>' +
            '<div class="mrow1"><div class="mphw' + (myst ? " has" : "") + '"><div class="mph"' + (myst ? ' data-a="storyopen"' : "") + (P.photo ? ' style="background-image:url(' + esc(P.photo) + ')"' : "") + '>' + (P.photo ? "" : PERSON) + '</div><button type="button" class="mstadd" data-a="storyadd" aria-label="Add to your story">+</button></div>' +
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
        var stp = setupSteps(), sdone = stp.filter(function (x) { return x.done; }).length;
        if (sdone < stp.length) h = '<button type="button" class="msetpill" data-a="setupopen"><i></i><span>Finish setting up</span><b>' + sdone + ' of ' + stp.length + '</b><u aria-hidden="true">&#8250;</u></button>' + h;
        $id("mS-passport").innerHTML = h;
        drawSetup(stp, sdone, nxm);
    }

    /* ---------- Finish setting up ---------- */
    var CHK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
    var CHV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9a917a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    function setupKey() { return "v3setup_" + (PROF && PROF.user || name()); }
    function setupSteps() {
        var nc = cur.visited.length, up = 0; try { up = UPT.length; } catch (e) {}
        return [
            { id: "acct", done: true, t: "Create your account", s: "Done" },
            { id: "stamps", done: nc > 0, t: "Add your first stamps", s: nc > 0 ? nc + (nc === 1 ? " place added" : " places added") : "Add a country you have visited" },
            { id: "photo", done: !!(PROF && PROF.photo), t: "Add a profile photo", s: "So friends recognise you" },
            { id: "trip", done: up > 0, t: "Plan your first trip", s: "Search any country or city" },
            { id: "friend", done: cur.friends.length > 0, t: "Add your first friend", s: "Swap passports or find them by username" }
        ];
    }
    function drawSetup(stp, sdone, nxm) {
        var el = $id("msetup");
        if (!el) { el = document.createElement("div"); el.id = "msetup"; $id("mob").appendChild(el); }
        if (sdone >= stp.length) { el.innerHTML = ""; el.className = ""; return; }
        var first = ""; try { first = (name() || "").split(" ")[0]; } catch (e) {}
        var rows = stp.map(function (x) {
            return '<button type="button" class="msrow' + (x.done ? " dn" : "") + '" data-a="setupgo" data-s="' + x.id + '"' + (x.done ? " disabled" : "") + '><span class="ck">' + (x.done ? CHK : "") + '</span><span class="tx"><b>' + esc(x.t) + '</b><em>' + esc(x.s) + '</em></span>' + (x.done ? "" : CHV) + '</button>';
        }).join("");
        el.innerHTML = '<div class="msdim" data-a="setupclose"></div><div class="msdlg" role="dialog" aria-label="Finish setting up">' +
            '<div class="msh"><div><div class="mk">WELCOME' + (first ? ", " + esc(first.toUpperCase()) : "") + '</div><h2>Finish setting up</h2></div><button type="button" class="msx" data-a="setupclose" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
            '<div class="msban"><span class="st"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.4 6.6 19.4l1.2-6L3.4 9.3l6-.7z"/></svg></span><div><b>Finish all ' + stp.length + ' to complete your passport</b>' + (nxm ? '<span>Next badge: ' + esc(nxm[1]) + '</span>' : "") + '</div></div>' +
            '<div class="msbar"><div><i style="width:' + Math.round(sdone / stp.length * 100) + '%"></i></div><b>' + sdone + ' of ' + stp.length + '</b></div>' +
            '<div class="msl">' + rows + '</div><button type="button" class="mslater" data-a="setupclose">Maybe later</button></div>';
        el.className = SETUP_OPEN ? "on" : "";
    }
    var SETUP_OPEN = false, SETUP_SEEN = false;
    function setupOpen(v) {
        SETUP_OPEN = v; var el = $id("msetup"); if (el) el.className = v ? "on" : "";
        if (!v) { try { localStorage.setItem(setupKey(), "1"); } catch (e) {} }
    }
    function setupAuto() {
        if (SETUP_SEEN || tab !== "passport" || sub) return;
        if (!PROF || !(PROF.user || PROF.name)) return;
        SETUP_SEEN = true;
        var seen = false; try { seen = !!localStorage.getItem(setupKey()); } catch (e) {}
        if (!seen) setTimeout(function () { var stp = setupSteps(); if (stp.some(function (x) { return !x.done; })) setupOpen(true); }, 900);
    }

    function friendRow(f) {
        var d = FD[f[0]] || {}, w = d.now && d.now.live ? d.now : null, k = (d.c && d.c.length) || 0;
        var st = w ? '<span class="lv">In ' + esc(w.city) + ' now</span>' : '<span>' + k + (k === 1 ? " country" : " countries") + '</span>';
        var avh = '<div class="av' + (w ? " live" : "") + '" style="background-color:' + f[2] + '">' + inits(f[0]) + '</div>';
        if (d.stories && d.stories.length) avh = '<div class="ring v3st' + (d.storySeen ? " seen" : "") + '" data-v3n="' + esc(f[0]) + '">' + avh + '</div>';
        return '<div class="mfr">' + avh +
            '<button type="button" class="t" data-a="friend" data-n="' + esc(f[0]) + '"><b>' + esc(f[0]) + '</b>' + st + '</button>' +
            '<button type="button" class="mic a" data-a="friend" data-n="' + esc(f[0]) + '" aria-label="See passport"><span>' + PASSP + '</span></button>' +
            '<button type="button" class="mic b" data-a="msg" data-n="' + esc(f[0]) + '" aria-label="Message"><span>' + CHAT + '</span></button></div>';
    }

    /* ---------- Stamps ---------- */
    window.V3FS = {
        ix: function () { var v = 0; try { v = +localStorage.getItem("v3friendsort") || 0; } catch (e) {} return v === 1 ? 1 : 0; },
        label: function () { return V3FS.ix() === 1 ? "Newest" : "A\u2013Z"; },
        toggle: function () { try { localStorage.setItem("v3friendsort", String(V3FS.ix() === 1 ? 0 : 1)); } catch (e) {} },
        sort: function (list, ix) { var l = list.slice(); if (ix === 1) return l.reverse(); return l.sort(function (a, b) { return String(a).localeCompare(String(b), undefined, { sensitivity: "base" }); }); }
    };
    var SORTS = ["A\u2013Z", "Newest", "Most trips"];
    function sortIx() { var v = 0; try { v = +localStorage.getItem("v3stampsort") || 0; } catch (e) {} return v >= 0 && v < 3 ? v : 0; }
    function lastYr(c) { var m = 0; try { c.trips.forEach(function (t) { var d = Date.parse(t[2]), y = isNaN(d) ? new Date(+String(t[2]).slice(-4) || 0, 0, 1).getTime() : d; if (y > m) m = y; }); } catch (e) {} return m; }
    function realN(c) { try { return c.trips.filter(function (t) { return !(typeof isBare === "function" && isBare(t)); }).length; } catch (e) { return 0; } }
    function sortFn(ix) {
        var az = function (a, b) { return String(a[0].name).localeCompare(String(b[0].name), undefined, { sensitivity: "base" }); };
        if (ix === 1) return function (a, b) { return (lastYr(b[0]) - lastYr(a[0])) || az(a, b); };
        if (ix === 2) return function (a, b) { return (realN(b[0]) - realN(a[0])) || az(a, b); };
        return az;
    }
    function drawStamps() {
        var U = upItems(), n = countries.length;
        var h = '<div class="mstop"><div><div class="mk">YOUR STAMPS</div><b>' + n + (n === 1 ? " country" : " countries") + '</b></div><button type="button" class="maddt" data-a="add">+ Add a trip</button></div><div class="msortr"><button type="button" class="msort" data-a="sort" aria-label="Change sort order: ' + SORTS[sortIx()] + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/></svg>' + SORTS[sortIx()] + '</button><span>Tap to change</span></div><div class="mgrid">';
        U.forEach(function (t) {
            var ix = UPT.indexOf(t), cn = labelOf(t[1]);
            h += '<div class="mst up" role="button" tabindex="0" data-u="' + ix + '" aria-label="Open ' + esc(t[0]) + ' trip"><div class="cc">UPCOMING</div><div class="cy">' + esc(t[0]) + '</div>' + (t[0] === cn ? "" : '<div class="co">' + esc(cn) + '</div>') + '<div class="dt">' + esc(t.range || "Dates to be decided") + '</div></div>';
        });
        countries.map(function (c, i) { return [c, i]; }).sort(sortFn(sortIx())).forEach(function (pr) {
            var c = pr[0], i = pr[1];
            var colr = hashPal(c.name), city = "";
            var nt = 0; try { nt = c.trips.filter(function (t) { return !(typeof isBare === "function" && isBare(t)); }).length; } catch (e) {}
            var big = c.name, small = nt ? nt + (nt === 1 ? " trip" : " trips") : "";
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
        if (SC.on && ftab === "scan") { if ($id("mscv")) return; }   /* keep the camera running */
        else scStop();
        var F = cur.friends, n = F.length;
        var h = '<button type="button" class="mbk" data-a="back" aria-label="Back"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Add friends</button>';
        h += '<div class="mftabs" role="tablist"><button type="button" role="tab" class="' + (ftab === "find" ? "on" : "") + '" data-a="ftab" data-t="find">Find</button><button type="button" role="tab" class="' + (ftab === "scan" ? "on" : "") + '" data-a="ftab" data-t="scan">Scan to swap</button></div>';
        if (ftab === "scan") { $id("mS-friends").innerHTML = h + scanPanel(); return; }
        h += '<div class="mk" style="margin-top:2px">FIND BY USERNAME</div><div class="mfind"><input id="mfu" type="text" autocapitalize="none" autocorrect="off" autocomplete="off" placeholder="@username" aria-label="Their username"></div><div id="mfres"></div>';
        var og = (window.V3F && V3F.outgoing) ? V3F.outgoing() : [];
        if (og.length) h += '<div class="mh2"><b>Requests you sent</b><span>' + og.length + ' waiting</span></div><div class="mfl">' + og.map(function (x) { return '<div class="mrq"><div class="av" style="background:' + hashPal(x.username) + '">' + esc(inis(x.name)) + '</div><div class="t"><b>' + esc(x.name) + '</b><span>@' + esc(x.username) + ' &middot; waiting</span></div><button type="button" class="mlcancel" data-u="' + esc(x.username) + '">Cancel</button></div>'; }).join("") + '</div>';
        h += '<div class="mh2"><b>Your friends</b><span>' + n + (n === 1 ? " friend" : " friends") + '</span></div>';
        h += n ? '<div class="mfl">' + F.map(friendRow).join("") + '</div>' : '<div class="mnone">No friends yet. Send a swap request to someone you know.</div>';
        $id("mS-friends").innerHTML = h;
    }



    /* ---------- Scan to swap ---------- */
    var ftab = "find", SC = { on: false, stream: null, raf: 0, msg: "" };
    function scanPanel() {
        var qr = ""; try { qr = qrSvg(168); } catch (e) {}
        var P = PROF || {};
        var h = '<div class="mscan"><p class="msct">Meet someone in person? Show your code, or scan theirs. You&rsquo;ll swap passports once they accept.</p>' +
            '<div class="mqrbox" role="img" aria-label="Your QR code">' + qr + '</div>' +
            '<div class="mqrnm"><b>' + esc(name()) + '</b>' + (P.user ? '<span>@' + esc(P.user) + '</span>' : "") + '</div>';
        if (SC.on) h += '<div class="mcam"><video id="mscv" playsinline muted></video><i></i></div><button type="button" class="mscbtn alt" data-a="scanstop">Cancel</button>';
        else h += '<button type="button" class="mscbtn" data-a="scanstart">Scan their code</button>';
        if (SC.msg) h += '<div class="mscmsg">' + esc(SC.msg) + '</div>';
        return h + '</div>';
    }
    function scStop() {
        SC.on = false; if (SC.raf) cancelAnimationFrame(SC.raf); SC.raf = 0;
        if (SC.stream) { try { SC.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} SC.stream = null; }
    }
    function loadJsQR() {
        if (window.jsQR) return Promise.resolve();
        return new Promise(function (res, rej) {
            var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
            s.onload = res; s.onerror = function () { rej(new Error("scanner")); }; document.head.appendChild(s);
        });
    }
    function swapUser(txt) {
        txt = String(txt || "").trim(); var m = /[?&]swap=([^&#\s]+)/.exec(txt), u = m ? decodeURIComponent(m[1]) : txt.replace(/^@/, "");
        return /^[A-Za-z0-9_.]{3,20}$/.test(u) ? u : "";
    }
    async function scStart() {
        SC.msg = "";
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { SC.msg = "The camera isn\u2019t available here. Ask them for their @username and use Find."; paint(true); return; }
        try {
            SC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
            await loadJsQR();
        } catch (e) {
            scStop(); SC.msg = (e && e.message === "scanner") ? "The scanner couldn\u2019t load. Check your connection, or use Find." : "Camera access was blocked. Allow it in your browser settings, or use Find.";
            paint(true); return;
        }
        SC.on = true; paint(true);
        var v = $id("mscv"); if (!v) { scStop(); return; }
        v.srcObject = SC.stream; try { await v.play(); } catch (e) {}
        var cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
        (function tick() {
            if (!SC.on) return;
            if (v.readyState >= 2 && v.videoWidth) {
                var w = Math.min(640, v.videoWidth), hh = Math.round(w * v.videoHeight / v.videoWidth); cv.width = w; cv.height = hh;
                cx.drawImage(v, 0, 0, w, hh);
                var r = window.jsQR && jsQR(cx.getImageData(0, 0, w, hh).data, w, hh);
                var u = r && swapUser(r.data);
                if (u) { scFound(u); return; }
                if (r && !u) { SC.msg = "That QR code isn\u2019t a MyPassport code."; }
            }
            SC.raf = requestAnimationFrame(tick);
        })();
    }
    function scFound(u) {
        scStop(); SC.msg = ""; ftab = "find"; paint(true);
        var inp = $id("mfu"); if (inp) { inp.value = "@" + u; inp.dispatchEvent(new Event("input", { bubbles: true })); }
    }

    /* ---------- Password & security ---------- */
    var SEC = { f: { cur: "", nw: "", cf: "" }, pwOpen: false, pwErr: "", pwOk: "", oauth: "", loaded: false, uid: "", email: "", vis: "private", row: false, err: "", sent: "", busy: "" };
    var VISOPT = [["private", "Private", "Only you can view your passport."], ["connections", "Friends", "Only people you have swapped passports with."], ["public", "Public", "Discoverable by other travelers."]];
    function dbc() { return (typeof passportDB !== "undefined") ? passportDB : window.passportDB; }
    function errMsg(e) { return (e && (e.message || e.details)) || "Something went wrong."; }
    function tgl(act, on, label, sub, busy) {
        return '<button type="button" class="mtgr" data-a="' + act + '" role="switch" aria-checked="' + (on ? "true" : "false") + '"' + (busy ? " disabled" : "") + '><span><b>' + label + '</b><span>' + sub + '</span></span><i class="mtg' + (on ? " on" : "") + '"><u></u></i></button>';
    }
    function drawSecurity() {
        var el = $id("mS-security"); if (!el || sub !== "security") return;
        var chev = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
        var h = '<div class="msh"><button type="button" class="msb" data-a="secback">' + chev + 'Back</button><div class="mst2">Password &amp; security</div><i></i></div>';
        /* password */
        h += '<div class="msc"><div class="mct">Password</div>';
        if (SEC.loaded && SEC.oauth) {
            h += '<div class="mcs">You sign in with ' + esc(SEC.oauth) + ', so there is no MyPassport password to change.</div>';
        } else {
            h += '<div class="mcs">' + (SEC.email ? 'Signed in as <b>' + esc(SEC.email) + '</b>.' : 'You are signed in.') + '</div>';
            if (SEC.pwOk) h += '<div class="mspok">' + esc(SEC.pwOk) + '</div>';
            if (!SEC.pwOpen) h += '<button type="button" class="msbtn" data-a="pwopen"' + (SEC.email ? "" : " disabled") + '>Change password</button>';
            else {
                var F = SEC.f;
                var fld = function (id, lbl, ac, ph) { return '<label class="mspl" for="' + id + '">' + lbl + '</label><input class="mspi" id="' + id + '" type="password" autocomplete="' + ac + '" placeholder="' + ph + '" value="' + esc(F[id.slice(3)] || "") + '">'; };
                h += '<div class="mspf">' + fld("mspcur", "Current password", "current-password", "Your current password") + fld("mspnw", "New password", "new-password", "At least 8 characters") + fld("mspcf", "Confirm new password", "new-password", "Type it again") + '</div>' +
                    (SEC.pwErr ? '<div class="mserr">' + esc(SEC.pwErr) + '</div>' : "") +
                    '<button type="button" class="msbtn pri" data-a="pwsave"' + (SEC.busy === "pw" ? " disabled" : "") + '>' + (SEC.busy === "pw" ? "Updating..." : "Update password") + '</button>' +
                    '<button type="button" class="mslnk" data-a="pwcancel">Cancel</button>';
            }
            h += '<button type="button" class="mslnk" data-a="resetlink"' + (SEC.busy === "reset" || !SEC.email ? " disabled" : "") + '>' + (SEC.sent ? "Reset link sent \u2713 Check your email" : (SEC.busy === "reset" ? "Sending..." : "Forgot your password? Email me a reset link")) + '</button>' +
                (SEC.sentErr ? '<div class="mserr">' + esc(SEC.sentErr) + '</div>' : "");
        }
        h += '</div>';
        /* privacy */
        h += '<div class="msc"><div class="mct">Privacy</div>';
        if (!SEC.loaded) h += '<div class="mcs">Loading...</div>';
        else {
            h += '<div class="mcl">Who can see my passport</div><div class="mseg">' + VISOPT.map(function (v) { return '<button type="button" data-a="vis" data-v="' + v[0] + '" class="' + (SEC.vis === v[0] ? "on" : "") + '"' + (SEC.busy === "vis" ? " disabled" : "") + '>' + v[1] + '</button>'; }).join("") + '</div>' +
                '<div class="mcs" style="margin-top:6px">' + esc((VISOPT.filter(function (v) { return v[0] === SEC.vis; })[0] || VISOPT[0])[2]) + '</div>' +
                (SEC.err ? '<div class="mserr">' + esc(SEC.err) + '</div>' : "");
            h += tgl("tglpub", !!PROF.pub, "Show me to other travelers", "Appear in Explore for people who share your places.", SEC.busy === "pub");
            h += tgl("tgllive", !!PROF.live, "Let friends see where I am", "Friends see the city you are based in, never your exact spot.", SEC.busy === "live");
            h += '<button type="button" class="mlink" data-a="pvmore"><span>What friends can see</span><span aria-hidden="true">&#8250;</span></button>';
        }
        h += '</div>';
        /* blocked */
        var bl = Object.keys(BLK || {}).filter(function (k) { return BLK[k]; });
        h += '<div class="msc"><div class="mct">Blocked people</div>';
        if (!bl.length) h += '<div class="mcs">No one blocked. Blocked people cannot message you.</div>';
        else h += '<div class="mbl">' + bl.map(function (n) { return '<div class="mbr"><div class="av" style="background:' + hashPal(n) + '">' + inits(n) + '</div><b>' + esc(n) + '</b><button type="button" data-a="unblock" data-n="' + esc(n) + '"' + (SEC.busy === "ub:" + n ? " disabled" : "") + '>' + (SEC.busy === "ub:" + n ? "Unblocking..." : "Unblock") + '</button></div>'; }).join("") + '</div>';
        h += '</div>';
        el.innerHTML = h;
    }
    async function loadSec() {
        var db = dbc();
        try {
            var s0 = await db.auth.getSession(), u = s0 && s0.data && s0.data.session && s0.data.session.user;
            SEC.uid = (u && u.id) || ""; SEC.email = (u && u.email) || "";
            var ids = (u && u.identities) || []; SEC.oauth = "";
            if (ids.length && !ids.some(function (x) { return x.provider === "email"; })) SEC.oauth = ids[0].provider === "apple" ? "Apple" : ids[0].provider === "google" ? "Google" : ids[0].provider;
            if (!SEC.uid) throw new Error("Please sign in again.");
            var r = await db.from("passport_privacy").select("visibility").eq("user_id", SEC.uid).maybeSingle();
            if (r.error) throw r.error;
            SEC.row = !!r.data; SEC.vis = (r.data && r.data.visibility) || "private"; SEC.err = "";
        } catch (e) { SEC.err = "Could not load your privacy settings: " + errMsg(e); }
        SEC.loaded = true; paint(true);
    }
    function openSecurity() {
        closeFriendSafe(); menu(false); try { closeGC(); } catch (e) {}
        if (msgOn) msgHide(); if (expOn) expHide();
        try { if (!$id("detail").hidden) closeDetail(); } catch (e) {}
        tab = "passport"; sub = "security"; SEC.sent = ""; SEC.sentErr = ""; SEC.busy = ""; SEC.pwOpen = false; SEC.pwErr = ""; SEC.pwOk = ""; SEC.f = { cur: "", nw: "", cf: "" }; paint(true);
        var sc = $id("mS-security"); if (sc) sc.scrollTop = 0;
        loadSec();
    }
    document.addEventListener("input", function (e) {
        var t = e.target; if (!t || !t.id || t.id.indexOf("msp") !== 0) return;
        SEC.f[t.id.slice(3)] = t.value; if (SEC.pwErr) { SEC.pwErr = ""; var er = t.closest(".msc").querySelector(".mserr"); if (er) er.remove(); }
    });
    async function secAct(act, a) {
        var db = dbc();
        if (act === "resetlink") {
            if (!SEC.email || SEC.busy) return;
            SEC.busy = "reset"; SEC.sentErr = ""; paint(true);
            try {
                var r = await db.auth.resetPasswordForEmail(SEC.email, { redirectTo: location.origin + location.pathname });
                if (r && r.error) throw r.error;
                SEC.sent = "1";
            } catch (e) { SEC.sentErr = /rate|seconds|too many/i.test(errMsg(e)) ? "Please wait a minute before asking for another email." : "Could not send the email: " + errMsg(e); }
            SEC.busy = ""; paint(true);
        }
        else if (act === "pwopen") { SEC.pwOpen = true; SEC.pwErr = ""; SEC.pwOk = ""; paint(true); }
        else if (act === "pwcancel") { SEC.pwOpen = false; SEC.pwErr = ""; SEC.f = { cur: "", nw: "", cf: "" }; paint(true); }
        else if (act === "pwsave") {
            if (SEC.busy || !SEC.email) return;
            var F = SEC.f, bad = !F.cur ? "Enter your current password." : F.nw.length < 8 ? "Your new password needs at least 8 characters." : F.nw === F.cur ? "Your new password must be different from the current one." : F.nw !== F.cf ? "The new passwords do not match." : "";
            if (bad) { SEC.pwErr = bad; paint(true); return; }
            SEC.busy = "pw"; SEC.pwErr = ""; paint(true);
            try {
                var chk = await db.auth.signInWithPassword({ email: SEC.email, password: F.cur });
                if (chk && chk.error) throw Object.assign(new Error(/invalid|credentials/i.test(errMsg(chk.error)) ? "That is not your current password." : errMsg(chk.error)), { stop: 1 });
                var up = await db.auth.updateUser({ password: F.nw });
                if (up && up.error) throw up.error;
                SEC.pwOk = "Password updated \u2713"; SEC.pwOpen = false; SEC.f = { cur: "", nw: "", cf: "" };
            } catch (e) { SEC.pwErr = /rate|seconds|too many/i.test(errMsg(e)) ? "Too many tries. Please wait a minute and try again." : errMsg(e); }
            SEC.busy = ""; paint(true);
        }
        else if (act === "vis") {
            var v = a.getAttribute("data-v"); if (!v || v === SEC.vis || SEC.busy || !SEC.uid) return;
            var old = SEC.vis; SEC.vis = v; SEC.busy = "vis"; SEC.err = ""; paint(true);
            try {
                var q = SEC.row ? await db.from("passport_privacy").update({ visibility: v }).eq("user_id", SEC.uid).select("user_id")
                    : await db.from("passport_privacy").insert({ user_id: SEC.uid, visibility: v, share_stamps: true, share_statistics: false, share_journals: false, share_photos: false, share_recommendations: false, share_future_trips: false, trip_sharing_mode: "selected" }).select("user_id");
                if (q.error || !(q.data && q.data.length)) throw (q.error || new Error("nothing was changed."));
                SEC.row = true;
            } catch (e) { SEC.vis = old; SEC.err = "Could not save: " + errMsg(e); }
            SEC.busy = ""; paint(true);
        }
        else if (act === "tglpub") {
            if (SEC.busy || !window.V3E || !V3E.set) return;
            SEC.busy = "pub"; paint(true);
            try { await V3E.set(!PROF.pub); try { showToast(PROF.pub ? "You now appear to travelers who share your places." : "You are hidden from Explore."); } catch (x) {} }
            catch (e) { try { showToast("Could not save: " + errMsg(e)); } catch (x) {} }
            SEC.busy = ""; paint(true);
        }
        else if (act === "tgllive") {
            if (SEC.busy || !window.V3M || !V3M.setLive) return;
            SEC.busy = "live"; paint(true);
            try { await V3M.setLive(!PROF.live); try { showToast(PROF.live ? "Friends can now see your city." : "Live location is off."); } catch (x) {} }
            catch (e) { try { showToast("Could not save: " + errMsg(e)); } catch (x) {} }
            SEC.busy = ""; paint(true);
        }
        else if (act === "pvmore") { var pb = $id("v3priv"); if (pb) pb.click(); else { try { showToast("Privacy options are not ready yet."); } catch (x) {} } }
        else if (act === "unblock") {
            var n = a.getAttribute("data-n"); if (!n || SEC.busy || !window.V3M || !V3M.unblock) return;
            SEC.busy = "ub:" + n; paint(true);
            try { await V3M.unblock(n); try { showToast(n + " unblocked."); } catch (x) {} }
            catch (e) { try { showToast(errMsg(e)); } catch (x) {} }
            SEC.busy = ""; paint(true);
        }
    }

    /* ---------- actions ---------- */
    function openTab(t) {
        if (SC.on) { scStop(); ftab = "find"; }
        closeFriendSafe(); menu(false); try { closeGC(); } catch (e) {}
        try { if (!$id("detail").hidden) closeDetail(); } catch (e) {}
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
        try { card.style.setProperty("--cv", FCOV(n)[2]); } catch (e) {}
        if (sp) sp.textContent = "@" + d.u;
        var live = d.now && d.now.live ? "In " + d.now.city + " now" : "";
        var info = card.querySelector(":scope > div:not(.ring):not(.av):not(.mfvc)"); if (live && info) { var lv = document.createElement("em"); lv.className = "mfvlive"; lv.textContent = "\u25CF " + live; info.appendChild(lv); }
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
            var list = V3FS.sort(d.c, V3FS.ix()), show = fvAll ? list : list.slice(0, 9);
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
            var sr = document.createElement("div"); sr.innerHTML = '<div class="msortr"><button type="button" class="msort" data-a="fsort" aria-label="Change sort order"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/></svg>' + (window.V3FS ? V3FS.label() : "A\u2013Z") + '</button><span>Tap to change</span></div>'; sr = sr.firstChild;
            sr.querySelector(".msort").addEventListener("click", function () { V3FS.toggle(); box.innerHTML = ""; renderFV(); });
            g.parentNode.insertBefore(sr, g);
        }
        Array.prototype.forEach.call(box.querySelectorAll(".fvbody > .sec"), function (x) { if (!x.nextElementSibling) x.parentNode.removeChild(x); });
        var back = box.querySelector("#fvback"); if (back) back.innerHTML = "&#8249; " + (fvFromMsg ? "Messages" : "Friends");
    }


    /* a friend's country screen: coloured stamp card in place of the rough stamp, same colour as the tile on their passport */
    function skinFC() {
        var box = $id("fvw");
        if (!box || !document.body.classList.contains("mob")) return;
        var ct = box.querySelector(".fvbody > .fct"); if (!ct || !fcountry) return;
        var n = fopen, d = FD[n]; if (!d) return;
        var nm = (ct.querySelector("b") || {}).textContent || fcountry, sub = (ct.querySelector("span") || {}).textContent || "";
        var iso = (CISO[fcountry] || fcountry.replace(/[^A-Za-z]/g, "").slice(0, 3)).toUpperCase(), both = false;
        try { both = cmp(d.c).both.indexOf(fcountry) > -1; } catch (e) {}
        var card = document.createElement("div"); card.className = "mfcard" + (nm.length > 13 ? " lg" : ""); card.style.setProperty("--c", hashPal(fcountry));
        card.innerHTML = (both ? '<i class="chip">YOU BOTH</i>' : "") + '<small>' + esc(iso) + '</small><b>' + esc(nm) + '</b><span>' + esc(sub) + '</span>';
        ct.parentNode.replaceChild(card, ct);
        var av = box.querySelector(".fvid.sm .av"); if (av) { av.style.setProperty("background", col(n), "important"); av.style.setProperty("color", "#fff", "important"); }
        var vid = box.querySelector(".fvid.sm span"); if (vid && d.u) vid.textContent = "@" + d.u + " \u00b7 " + d.c.length + (d.c.length === 1 ? " country" : " countries");
    }

    function closeFriendSafe() { window.__xback = false; try { if (fopen) closeFriend(); } catch (e) {} fvFromMsg = false; fvBack = null; }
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
        lookRender('<div class="mlr" data-op="' + esc(f.username) + '" data-opn="' + esc(nm) + '" data-opf="' + (f.connection_status === "accepted" ? "1" : "") + '"><div class="av" style="background:' + hashPal(f.username) + '">' + esc(inis(nm)) + '</div><div class="t"><b>' + esc(nm) + '</b><span>@' + esc(f.username) + '</span></div>' + act + '</div>');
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
        var ml = e.target.closest(".mlr[data-op]");
        if (ml && !e.target.closest("button")) {
            var on_ = ml.getAttribute("data-opn"), ou_ = ml.getAttribute("data-op");
            if (ml.getAttribute("data-opf") && FD[on_]) { try { openFriend(on_); } catch (x) { console.warn(x); } }
            else if (window.V3X && V3X.open) V3X.open({ n: on_, u: ou_, col: hashPal(ou_) }, "friends");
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
        else if (act === "security") { openSecurity(); }
        else if (act === "secback") { sub = null; paint(true); }
        else if (/^(resetlink|pwopen|pwcancel|pwsave|vis|tglpub|tgllive|pvmore|unblock)$/.test(act)) { secAct(act, a); }
        else if (act === "logout") {
            menu(false);
            var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
            Promise.resolve(db && db.auth && db.auth.signOut ? db.auth.signOut() : 0).catch(function () {}).then(function () { location.reload(); });
        }
        else if (act === "storyadd") { var sf = $id("mstf"); if (!sf) { sf = document.createElement("input"); sf.type = "file"; sf.id = "mstf"; sf.accept = "image/*"; sf.multiple = true; sf.hidden = true; sf.addEventListener("change", function () { var fl = sf.files; if (fl && fl.length && window.V3S) V3S.postStory(fl); sf.value = ""; }); $id("mob").appendChild(sf); } sf.click(); }
        else if (act === "storyopen") { if (window.V3S) V3S.openMine(); }
        else if (act === "ftab") { var tt = a.getAttribute("data-t"); if (tt !== ftab) { ftab = tt; SC.msg = ""; paint(true); } }
        else if (act === "scanstart") { scStart(); }
        else if (act === "scanstop") { scStop(); SC.msg = ""; paint(true); }
        else if (act === "setupopen") { setupOpen(true); }
        else if (act === "setupclose") { setupOpen(false); }
        else if (act === "setupgo") {
            var si = a.getAttribute("data-s"); setupOpen(false);
            if (si === "photo") openProfile();
            else if (si === "friend") { sub = "friends"; tab = "passport"; paint(true); }
            else if (si === "trip") { openAdd(); try { addMode = "plan"; drawAdd(); } catch (x) {} }
            else openAdd();
        }
        else if (act === "gotostamps") { openTab("stamps"); }
        else if (act === "friends") { sub = "friends"; tab = "passport"; paint(true); var sc = $id("mS-friends"); if (sc) sc.scrollTop = 0; }
        else if (act === "back") { scStop(); ftab = "find"; SC.msg = ""; sub = null; paint(true); }
        else if (act === "add") { openAdd(); }
        else if (act === "sort") { try { localStorage.setItem("v3stampsort", String((sortIx() + 1) % 3)); } catch (e) {} paint(true); }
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
            countries.map(function (c) { return c.name + c.trips.length + c.since + (anyShared(c) ? "s" : ""); }), (window.V3S && V3S.myCount ? V3S.myCount() : 0), cur.friends.map(function (f) { var d = FD[f[0]]; return d && d.stories ? d.stories.length + (d.storySeen ? "s" : "") : 0; }), UPT.length, UPT.map(function (t) { return t[0] + (t.range || ""); }),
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
                var ids = ["mS-passport", "mS-stamps", "mS-friends", "mS-security"], keep = {};
                ids.forEach(function (id) { var el = $id(id); keep[id] = el ? el.scrollTop : 0; });
                drawHeader(); drawPassport(); drawStamps(); drawFriends(); drawSecurity(); setupAuto();
                ids.forEach(function (id) { var el = $id(id); if (el) el.scrollTop = keep[id]; });
            }
        }
        var cso = $id("cs"), gcv = !!gcopen || !!(cso && cso.classList.contains("on"));
        var active = msgOn ? "messages" : (expOn || gcv) ? "explore" : tab;
        var show = msgOn || expOn || gcv ? null : (sub === "friends" || sub === "security" ? sub : tab);
        ["passport", "stamps", "friends", "security"].forEach(function (k) { var el = $id("mS-" + k); if (el) el.classList.toggle("on", k === show); });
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

/* Edit profile on the phone: the same profile editor (so saving, city and nationality search all keep working),
   dressed in the app design: Cancel / Edit profile / Save on top, a photo block with Change photo and Remove,
   and every field on one screen instead of tabs. */
(function () {
    var MP = window.MP; if (!MP) return;
    var pc = document.getElementById("pcard"); if (!pc) return;
    var mq = window.matchMedia("(max-width:700px)");
    var built = false, pic = null, rem = null, chg = null, fil = null;
    var PERSON = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#214a3a" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';
    function active() { return mq.matches && document.body.classList.contains("mob") && !document.body.classList.contains("obw"); }
    function toast(m) { try { MP.showToast(m); } catch (e) {} }
    function emsg(e) { return (e && (e.message || e.details)) || "Something went wrong."; }
    function fill() {
        if (!pic) return;
        var ph = (MP.PROF && MP.PROF.photo) || "";
        pic.style.backgroundImage = ph ? "url(" + ph + ")" : "";
        pic.innerHTML = ph ? "" : PERSON;
        if (rem) rem.style.visibility = ph ? "visible" : "hidden";
    }
    function relabel() {
        var map = { "DISPLAY NAME": "NAME", "USERNAME": "HANDLE", "ABOUT ME": "TAGLINE" };
        [].forEach.call(pc.querySelectorAll("label"), function (l) {
            var n = l.firstChild; if (n && n.nodeType === 3) { var t = n.nodeValue.trim(); if (map[t]) n.nodeValue = map[t]; }
        });
    }
    function build() {
        if (built) return; built = true;
        var hd = document.createElement("div"); hd.className = "mpeh";
        hd.innerHTML = '<button type="button" class="mpec"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b6350" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Cancel</button><div class="mpet">Edit profile</div><button type="button" class="mpes">Save</button>';
        pc.insertBefore(hd, pc.firstChild);
        var ph = document.createElement("div"); ph.className = "mpeph";
        ph.innerHTML = '<div class="mpepic"></div><div class="mpebt"><button type="button" class="mpechg">Change photo</button><button type="button" class="mperem">Remove</button><div class="mpenote">A new photo saves as soon as you pick it.</div></div><input type="file" accept="image/*" class="mpef" hidden>';
        var first = pc.querySelector(".ppan"); pc.insertBefore(ph, first);
        pic = ph.querySelector(".mpepic"); rem = ph.querySelector(".mperem"); chg = ph.querySelector(".mpechg"); fil = ph.querySelector(".mpef");
        hd.querySelector(".mpec").addEventListener("click", function () { var x = document.getElementById("px"); if (x) x.click(); });
        hd.querySelector(".mpes").addEventListener("click", function () { var s = document.getElementById("psave"); if (s) s.click(); });
        chg.addEventListener("click", function () { fil.click(); });
        fil.addEventListener("change", async function () {
            var f = fil.files && fil.files[0]; fil.value = ""; if (!f) return;
            if (!window.V3D || !V3D.changeAvatar) { toast("Photos are not ready yet."); return; }
            chg.disabled = true; chg.textContent = "Uploading...";
            try { await V3D.changeAvatar(f); fill(); toast("Photo updated."); }
            catch (e) { toast("Could not update your photo: " + emsg(e)); }
            chg.disabled = false; chg.textContent = "Change photo";
        });
        rem.addEventListener("click", async function () {
            if (!window.V3D || !V3D.removeAvatar) return;
            rem.disabled = true;
            try { await V3D.removeAvatar(); fill(); toast("Photo removed."); }
            catch (e) { toast("Could not remove your photo: " + emsg(e)); }
            rem.disabled = false;
        });
        relabel();
    }
    new MutationObserver(function () { if (!pc.hidden && active()) { build(); fill(); var b = pc.querySelector(".mpeph"); pc.scrollTop = 0; } }).observe(pc, { attributes: true, attributeFilter: ["hidden"] });
})();
