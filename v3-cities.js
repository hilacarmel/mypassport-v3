/* MyPassport V3: Explore on the phone, country sheet "Cities to explore" and city sheet "Travelers here now".
   Real data only:
   - cities come from the trips your friends chose to share (get_shared_travel_journal, which respects their privacy),
     from your own stamps and from friends who are live right now
   - nothing is invented; with no data the section says so
   Phone layout only (body.mob). No database changes. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.rpc) return;
    var CT = {};   // country name -> { loading, done, cities: { key: { city, friends: {name:1} } } }

    function isMob() { return document.body.classList.contains("mob"); }
    function $id(i) { return document.getElementById(i); }
    function low(s) { return String(s || "").trim().toLowerCase(); }
    function firstCity(t) { return String(t || "").split(/[,;\/\n]/)[0].trim(); }

    async function loadCities(name) {
        var S = CT[name]; if (S) return; S = CT[name] = { loading: 1, done: 0, cities: {} };
        var c = ctryByName(name), dbName = c ? c.disp : name;
        var who = (cur.friends || []).filter(function (f) {
            var d = FD[f[0]]; if (!d || !d.u || !d.c) return false;
            return d.c.some(function (x) { return x === name || wname(x) === name; });
        });
        await Promise.all(who.map(async function (f) {
            try {
                var r = await db.rpc("get_shared_travel_journal", { requested_username: FD[f[0]].u, requested_country: dbName });
                var j = r && r.data;
                if (r.error || !j || j.status !== "available") return;
                (j.trips || []).forEach(function (t) {
                    var ct = firstCity(t.cities); if (!ct) return;
                    var k = low(ct), e = S.cities[k] || (S.cities[k] = { city: ct, friends: {} });
                    e.friends[f[0]] = 1;
                });
            } catch (e) { console.warn("cities", e); }
        }));
        S.loading = 0; S.done = 1;
        try { if (gcopen && gcfeat && gcfeat.n === name) renderGC(gcfeat); } catch (e) {}
    }

    /* every city we know about for this country, with who is connected to it */
    function cityRows(name) {
        var S = CT[name], map = {};
        function add(city, who, kind) {
            var k = low(city); if (!k) return;
            var e = map[k] || (map[k] = { city: city, friends: {}, me: 0, live: {} });
            if (kind === "me") e.me = 1; else if (kind === "live") { e.live[who] = 1; e.friends[who] = 1; } else e.friends[who] = 1;
        }
        if (S) Object.keys(S.cities).forEach(function (k) { Object.keys(S.cities[k].friends).forEach(function (w) { add(S.cities[k].city, w, "f"); }); });
        (cur.places || []).forEach(function (p) { if (wname(p[1]) === name && p[0] && p[0] !== p[1] && wname(p[0]) !== name) add(p[0], "", "me"); });
        (cur.friends || []).forEach(function (f) {
            var d = FD[f[0]], n = d && d.now;
            if (n && n.live && (n.country === name || wname(n.country) === name) && n.city && wname(n.city) !== name) add(n.city, f[0], "live");
        });
        return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
            var la = Object.keys(a.live).length, lb = Object.keys(b.live).length;
            return (lb - la) || (Object.keys(b.friends).length - Object.keys(a.friends).length) || a.city.localeCompare(b.city);
        });
    }

    function citiesHtml(name) {
        var rows = cityRows(name), S = CT[name], h = '<div class="sec" style="margin-top:12px"><span>CITIES TO EXPLORE</span></div>';
        if (!rows.length) {
            return h + '<div class="gcnone">' + (S && S.loading ? "Looking for cities your friends have been to&hellip;" : "No cities yet. They show up when friends share a trip here, or when you stamp one.") + "</div>";
        }
        return h + '<div class="v3cities">' + rows.slice(0, 8).map(function (r) {
            var fr = Object.keys(r.friends), nl = Object.keys(r.live).length, bits = [];
            if (nl) bits.push(nl + (nl === 1 ? " friend is here now" : " friends are here now"));
            else if (fr.length) bits.push(fr.length + (fr.length === 1 ? " friend has" : " friends have") + " been");
            if (r.me) bits.push("you\u2019ve been");
            return '<button type="button" class="v3city" data-city="' + esc(r.city) + '"><div class="t"><b>' + esc(r.city) + '</b><span>' + esc(bits.join(" \u00b7 ")) + '</span></div>' +
                (nl ? '<em class="lv"><u></u>Live</em>' : '') + '<i aria-hidden="true">&#8250;</i></button>';
        }).join("") + '</div>' + (rows.length > 8 ? '<div class="gcmore">+' + (rows.length - 8) + " more cities</div>" : "");
    }

    /* who is in this city right now, and your own plans there */
    function hereHtml(name, city) {
        var live = [], plans = [];
        (cur.friends || []).forEach(function (f) {
            var d = FD[f[0]], n = d && d.now;
            if (n && n.live && low(n.city) === low(city) && (n.country === name || wname(n.country) === name)) live.push(f);
        });
        (USEREV[name] || []).forEach(function (e) { if (low(e[1]) === low(city)) plans.push(e); });
        if (!live.length && !plans.length) return "";
        var h = '<div class="sec" style="margin-top:14px"><span>HERE NOW &amp; COMING UP</span></div><div class="v3here">';
        live.forEach(function (f) {
            h += '<div class="xt v3lv" data-n="' + esc(f[0]) + '"><span class="xav" style="background:' + f[2] + '">' + esc(inis(f[0])) + '</span><div class="xm"><b>' + esc(f[0]) + '</b>' +
                '<div class="xs"><span class="v3lvd"></span>Live in ' + esc(city) + ' now</div></div><div class="xbtns"><button type="button" class="xsee" data-n="' + esc(f[0]) + '">See passport</button></div></div>';
        });
        plans.forEach(function (e) {
            h += '<div class="gctr">' + esc(e[0]) + '<span>' + esc(e[2] || "") + ' &middot; YOUR PLAN</span></div>';
        });
        return h + '</div>';
    }

    var _rg = renderGC;
    renderGC = function (c) {
        var out = _rg.apply(this, arguments);
        try {
            if (!isMob() || !c || !gcopen) return out;
            var L = $id("csL"), R = $id("csR"), name = c.n;
            if (!CT[name]) loadCities(name);
            if (L) {
                var secs = L.querySelectorAll(".sec"), anchor = null;
                for (var i = 0; i < secs.length; i++) if (/ON NOW/i.test(secs[i].textContent)) { anchor = secs[i]; break; }
                var tmp = document.createElement("div"); tmp.innerHTML = citiesHtml(name);
                var frag = document.createDocumentFragment(); while (tmp.firstChild) frag.appendChild(tmp.firstChild);
                if (anchor) anchor.parentNode.insertBefore(frag, anchor); else L.appendChild(frag);
                /* the "Near me / Near you" chips mean nothing until there are listings */
                var ch = L.querySelector(".gcchips"); if (ch && !L.querySelector(".evc, .gcev, [class*='evcard']")) ch.style.display = "none";
            }
            if (R && gcPlace) {
                var xl = R.querySelector(".xl3");
                if (xl) { var t2 = document.createElement("div"); t2.innerHTML = hereHtml(name, gcPlace); while (t2.firstChild) xl.parentNode.insertBefore(t2.firstChild, xl); }
            }
            if (R) {
                var nt = R.querySelector(".xnote");
                if (nt && !PROF.pub) nt.innerHTML = "You&rsquo;re hidden from other travelers. Turn on &ldquo;Show me to other travelers&rdquo; on the Explore page to appear here. Only travelers who chose to appear are listed, with past visits at city level.";
            }
        } catch (e) { console.warn("v3-cities", e); }
        return out;
    };

    /* tap a city: show that city's travelers */
    document.addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#cs .v3city");
        if (!b || !gcfeat) return;
        e.stopPropagation(); e.preventDefault();
        gcPlace = b.getAttribute("data-city");
        var tab = document.querySelector("#cs .xseg button[data-t=trav]");
        if (tab && !tab.classList.contains("on")) tab.click(); else renderGC(gcfeat);
        try { var r = $id("csR"); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e2) {}
    }, true);

    /* sign-out or account switch: forget what we loaded */
    window.V3C = { reset: function () { CT = {}; } };

    } // with
})();
