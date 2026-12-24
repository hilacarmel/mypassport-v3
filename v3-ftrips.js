/* MyPassport V3: a friend's trips on real data.
   Uses get_shared_travel_journal (respects the friend's privacy settings),
   get_shared_trip_itinerary when allowed, and the friend's unexpired stories. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db) return;
    var LOCK = {};   // "friend|country" -> reason when nothing can be shown

    function $id(i) { return document.getElementById(i); }
    function esc2(x) { return esc(x == null ? "" : String(x)); }
    function paras(t) { return String(t || "").split(/\n{2,}|\r\n\r\n/).map(function (x) { return x.trim(); }).filter(Boolean); }

    async function loadTrips(friend, ctryName) {
        var d = FD[friend], k = friend + "|" + ctryName;
        FTC[k] = []; delete LOCK[k];
        var c = ctryByName(ctryName), dbName = c ? c.disp : ctryName;
        var r = await db.rpc("get_shared_travel_journal", { requested_username: d.u, requested_country: dbName });
        var j = r && r.data;
        if (r.error || !j || j.status !== "available") { LOCK[k] = (j && j.status) || "locked"; return; }
        var trips = j.trips || [];
        var ids = trips.map(function (t) { return t.id; });

        // stories that have not expired yet (database rules only let accepted friends read them)
        var stories = {}, hidden = {}, why = "";
        if (ids.length) {
            try {
                var sr = await db.from("stories").select("*").in("trip_id", ids).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true });
                var rows = (sr.data || []);
                var urls = rows.length ? await V3S.resolve(rows, { story: true }) : {};
                rows.forEach(function (x) {
                    if (urls[x.id]) (stories[x.trip_id] = stories[x.trip_id] || []).push({ src: urls[x.id], cap: x.caption || "", grad: ["#cdd8cf", "#a9bdb0"] });
                    else hidden[x.trip_id] = (hidden[x.trip_id] || 0) + 1;
                });
                if (sr.error) why = sr.error.message || "";
                else if (rows.length && !Object.keys(urls).length) why = V3S.lastError() || "photo service refused";
                console.info("[v3 friend stories]", { rows: rows.length, loaded: Object.keys(urls).length, error: sr.error && sr.error.message, photoError: V3S.lastError() });
            } catch (e) { console.warn("friend stories", e); }
        }

        FTC[k] = await Promise.all(trips.map(async function (t) {
            var city = String(t.cities || "").split(/[,;\/\n]/)[0].trim() || t.title || dbName;
            var days = [];
            try {
                var ir = await db.rpc("get_shared_trip_itinerary", { requested_trip_id: t.id });
                (ir.data || []).forEach(function (dy) {
                    days.push({ d: "DAY " + dy.day_number + (dy.city ? " \u00b7 " + String(dy.city).toUpperCase() : ""), items: (dy.activities || []).map(function (a) { return [a.activity_time || "", a.title + (a.location ? " \u00b7 " + a.location : "")]; }) });
                });
            } catch (e) {}
            if (!days.length && t.itinerary) {
                var lines = String(t.itinerary).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
                if (lines.length) days.push({ d: "ITINERARY", items: lines.map(function (x) { return ["", x]; }) });
            }
            var shared = [], pstatus = "";
            try {
                var pr = await db.rpc("get_shared_trip_photos", { requested_trip_id: t.id });
                if (pr.error) pstatus = "error: " + (pr.error.message || "");
                else if (pr.data && pr.data.status === "available") { shared = (pr.data.photos || []).map(function (p) { return { id: p.id, cap: p.caption || "" }; }); pstatus = shared.length ? "" : "none"; }
                else pstatus = (pr.data && pr.data.status) || "unavailable";
                console.info("[v3 friend photos]", t.id, pstatus, shared.length);
            } catch (e) { console.warn("shared photos", e); pstatus = "error: " + (e && e.message); }
            var ps = paras(t.memories);
            return {
                real: true, sharedPhotos: shared, photoStatus: pstatus, id: t.id, city: city, country: ctryName, date: t.dates || "", sights: [],
                photos: [], stories: stories[t.id] || [], hiddenStories: hidden[t.id] || 0, whyHidden: why,
                share: { story: 1, itin: days.length > 0, blog: ps.length > 0 },
                itin: days, blog: { title: t.title || city, paras: ps },
                extras: { restaurants: t.restaurants, hotels: t.hotels, attractions: t.attractions }
            };
        }));
    }

    var _ofc = openFCountry;
    openFCountry = function (c) {
        var n = fopen, d = FD[n];
        if (!d || !d.u || !c) return _ofc.apply(this, arguments);
        var args = arguments, self = this;
        loadTrips(n, c).catch(function (e) { console.warn("friend trips failed", e); FTC[n + "|" + c] = []; LOCK[n + "|" + c] = "error"; })
            .then(function () { if (fopen === n) _ofc.apply(self, args); });
    };

    var _fch = fCountryHtml;
    fCountryHtml = function () {
        var k = fopen + "|" + fcountry;
        if (LOCK[k]) {
            var pre = fopen.split(" ")[0];
            return '<div class="fct"><div class="fcs">' + stamp([fcountry, "", "STAMPED"], 62) + '</div><div><b>' + esc2(shortC(fcountry) === "USA" ? "United States" : fcountry) + '</b><span>' + esc2(pre) + '\'s stamp</span></div></div>' +
                '<div class="flock">' + esc2(pre) + (LOCK[k] === "error" ? " 's trips could not be loaded right now." : " hasn't shared trips for this country.") + '</div>';
        }
        var html = _fch.apply(this, arguments);
        var tr = FTC[k] || [];
        if (!tr.length) html = html.replace('<div class="fnote">', '<div class="flock">No shared trips yet.</div><div class="fnote">');
        return html;
    };

    var _fth = fTripHtml;
    fTripHtml = function () {
        var t = ftrip;
        if (!t || !t.real) return _fth.apply(this, arguments);
        var pre = fopen.split(" ")[0], h = "";
        h += '<div class="fttl"><b>' + esc2(t.city) + ', ' + esc2(shortC(t.country)) + '</b><span>' + esc2(t.date) + ' &middot; ' + esc2(pre.toUpperCase()) + "'S TRIP</span></div>";
        h += '<div class="fttabs"><div class="ftt' + (ftab === "story" ? " on" : "") + '" data-t="story">Story</div><div class="ftt' + (ftab === "itin" ? " on" : "") + '" data-t="itin">Itinerary</div><div class="ftt' + (ftab === "blog" ? " on" : "") + '" data-t="blog">Blog</div></div>';
        if (ftab === "story") {
            var n = t.stories.length;
            if (n) h += '<div class="fplay" id="fplay" style="' + gStyle(["#2f5a49", "#17382b"]) + '"><div class="pb"><svg width="14" height="14" viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="#214a3a"/></svg></div><div><b>Play story</b><small>' + n + (n === 1 ? " PHOTO" : " PHOTOS") + ' &middot; TAP TO WATCH</small></div></div>';
            else if (t.hiddenStories) h += '<div class="flock">' + esc2(pre) + " has " + t.hiddenStories + (t.hiddenStories === 1 ? " story photo" : " story photos") + " here, but the photo service would not show them to you yet. (" + esc2(t.whyHidden) + ")</div>";
            else h += '<div class="flock">' + esc2(pre) + " has no story right now. Stories last 24 hours.</div>";
            if (!t.sharedPhotos.length) {
                var why = t.photoStatus === "none" ? "No posted photos are shared for this trip."
                    : /^error/.test(t.photoStatus) ? "Posted photos could not be loaded (" + t.photoStatus + ")."
                    : "Posted photos are not shared with you (" + t.photoStatus + ").";
                h += '<div class="fnote">' + esc2(why) + '</div>';
            }
            if (t.sharedPhotos.length) {
                h += '<div class="sec" style="margin-top:14px"><span>PHOTOS</span></div><div class="fpg">' + t.sharedPhotos.map(function (p, i) {
                    return '<div class="fph v3fph" data-i="' + i + '" data-id="' + esc2(p.id) + '" style="background:#d7dfd6"><span>' + esc2(p.cap) + '</span></div>';
                }).join("") + '</div>';
            }
        } else if (ftab === "itin") {
            h += t.itin.length ? t.itin.map(function (dy) { return '<div class="fday"><div class="sec"><span>' + esc2(dy.d) + '</span></div>' + dy.items.map(function (it) { return '<div class="fstop"><span>' + esc2(it[0]) + '</span>' + esc2(it[1]) + '</div>'; }).join("") + '</div>'; }).join("") : '<div class="flock">' + esc2(pre) + " hasn't shared an itinerary for this trip.</div>";
        } else {
            h += t.blog.paras.length ? '<div class="fblog"><b>' + esc2(t.blog.title) + '</b>' + t.blog.paras.map(function (x) { return '<p>' + esc2(x) + '</p>'; }).join("") + '</div>' : '<div class="flock">' + esc2(pre) + " hasn't shared a blog post for this trip.</div>";
        }
        return h;
    };

    var _ofs = openFStory;
    openFStory = function (i) {
        var t = ftrip;
        if (!t || !t.real) return _ofs.apply(this, arguments);
        if (t.stories.length) openStoryList(t.stories, [t.city, t.date].filter(Boolean).join(" \u00b7 "), false);
    };

    /* ---------- a friend's posted photos, fetched one by one like the current site ---------- */
    var BLOBS = {}, THUMBQ = [], thumbBusy = 0;
    async function fetchPhoto(id, full) {
        var r = await db.functions.invoke("cloudinary-photos", { body: { action: "shared_preview", photoId: id, full: !!full } });
        if (r.error) throw r.error;
        var d = r.data;
        if (d instanceof Blob) return URL.createObjectURL(d);
        if (d instanceof ArrayBuffer) return URL.createObjectURL(new Blob([d], { type: "image/jpeg" }));
        throw new Error("Unexpected photo response");
    }
    function pumpThumbs() {
        while (thumbBusy < 4 && THUMBQ.length) {
            (function (el) {
                thumbBusy++;
                var id = el.getAttribute("data-id");
                fetchPhoto(id, false).then(function (u) {
                    BLOBS[id] = u;
                    if (el.isConnected) { el.style.backgroundImage = "url(" + u + ")"; el.style.backgroundSize = "cover"; el.style.backgroundPosition = "center"; }
                }).catch(function () { if (el.isConnected) el.title = "Photo unavailable"; })
                  .then(function () { thumbBusy--; pumpThumbs(); });
            })(THUMBQ.shift());
        }
    }
    function hydratePhotos() {
        Array.prototype.forEach.call(document.querySelectorAll("#fvw .v3fph"), function (el) {
            var id = el.getAttribute("data-id");
            if (BLOBS[id]) { el.style.backgroundImage = "url(" + BLOBS[id] + ")"; el.style.backgroundSize = "cover"; el.style.backgroundPosition = "center"; }
            else if (!el.getAttribute("data-q")) { el.setAttribute("data-q", "1"); THUMBQ.push(el); }
        });
        pumpThumbs();
    }
    addEventListener("click", function (e) {
        var el = hitAt(e, "#fvw .v3fph");
        if (!el || !ftrip || !ftrip.real) return;
        e.stopPropagation(); e.preventDefault();
        var list = ftrip.sharedPhotos.map(function (p) {
            return { id: p.id, owner: (FD[fopen] || {}).fid, cap: p.cap, src: BLOBS[p.id] || "", load: function () { return fetchPhoto(p.id, true); } };
        });
        V3S.lightbox(list, +el.getAttribute("data-i"), true);
    }, true);

    /* ---------- show every stamp on a friend's passport ---------- */
    var ALL = {};
    var _rfv = renderFV;
    renderFV = function () {
        _rfv.apply(this, arguments);
        try { hydratePhotos(); } catch (e) { console.warn(e); }
        try {
            var d = FD[fopen], box = $id("fvw");
            if (!d || !box || fcountry || ftrip) return;
            var more = box.querySelector(".more"), grid = box.querySelector(".mgrid");
            if (!more || !grid || d.c.length <= 6) return;
            var open = !!ALL[fopen];
            if (open) {
                grid.insertAdjacentHTML("beforeend", d.c.slice(6).map(function (x, i) {
                    return '<div class="mst" data-c="' + esc2(x) + '">' + stamp([x, "STAMPED", ""], 36 + i) + '</div>';
                }).join(""));
            }
            // the sample "SINCE year" lines are invented, so they are removed from friends' stamps
            Array.prototype.forEach.call(box.querySelectorAll(".mst text, .mst tspan, .mst textPath"), function (t) {
                if (/^\s*SINCE\s+\d{4}\s*$/.test(t.textContent) && t.children.length === 0) t.textContent = "";
            });
            more.classList.add("v3more");
            more.style.cursor = "pointer";
            more.innerHTML = open ? "Show fewer &#8250;" : "+ " + (d.c.length - 6) + " more countries &#8250;";
        } catch (e) { console.warn("stamp list", e); }
    };
    addEventListener("click", function (e) {
        var m = hitAt(e, "#fvw .v3more");
        if (!m) return;
        e.stopPropagation(); e.preventDefault();
        ALL[fopen] = !ALL[fopen]; renderFV();
    }, true);

    // Scrolling over a friend's page scrolls that page; the book's page-turn gesture must not take it.
    (function () {
        var w = $id("fvw");
        if (w) w.addEventListener("wheel", function (e) { e.stopPropagation(); }, { passive: true });
    })();
    // The book is tilted in 3D, so the browser can aim a scroll at the wrong element. Decide by position instead.
    addEventListener("wheel", function (e) {
        var rpg = $id("rpg"); if (!rpg || !rpg.classList.contains("showf")) return;
        var fb = document.querySelector("#fvw .fvbody"); if (!fb) return;
        var r = fb.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        e.preventDefault(); e.stopPropagation();
        fb.scrollTop += e.deltaY;
    }, { capture: true, passive: false });
    // Touch screens: drag to scroll the same area.
    (function () {
        var y0 = null, s0 = 0;
        addEventListener("touchstart", function (e) {
            var rpg = $id("rpg"); if (!rpg || !rpg.classList.contains("showf")) { y0 = null; return; }
            var fb = document.querySelector("#fvw .fvbody"); if (!fb || !e.touches[0]) { y0 = null; return; }
            var r = fb.getBoundingClientRect(), t = e.touches[0];
            if (t.clientX < r.left || t.clientX > r.right || t.clientY < r.top || t.clientY > r.bottom) { y0 = null; return; }
            y0 = t.clientY; s0 = fb.scrollTop;
        }, { capture: true, passive: true });
        addEventListener("touchmove", function (e) {
            if (y0 == null || !e.touches[0]) return;
            var fb = document.querySelector("#fvw .fvbody"); if (fb) fb.scrollTop = s0 + (y0 - e.touches[0].clientY);
        }, { capture: true, passive: true });
    })();

    } // with (MP)
})();
