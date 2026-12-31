/* MyPassport V3: rearrange photos, delete a trip (and its country stamp when it was the last one),
   delete an upcoming plan. Deleting always asks first. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.from) return;
    var chain = Promise.resolve();

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    async function uid() { var s = await db.auth.getSession(); return s && s.data && s.data.session && s.data.session.user.id; }

    /* ---------- reorder photos ---------- */
    function persistOrder(st) {
        chain = chain.then(async function () {
            var me = await uid(); if (!me) return;
            for (var i = 0; i < st.photosList.length; i++) {
                var ph = st.photosList[i];
                if (!ph.rec || ph.rec.sort_order === i) continue;
                var r = await db.from("photos").update({ sort_order: i }).eq("id", ph.rec.id).eq("user_id", me).select("id");
                if (r.error) throw r.error;
                ph.rec.sort_order = i;
            }
        }).catch(function (e) { toast("Could not save the photo order: " + errText(e)); });
    }
    function movePhoto(from, to) {
        var st = ST[key(curStamp)]; if (!st) return;
        var L = st.photosList;
        if (from === to || from < 0 || to < 0 || from >= L.length || to >= L.length) return;
        var x = L.splice(from, 1)[0]; L.splice(to, 0, x);
        persistOrder(st); drawDetail();
    }
    window.V3M = window.V3M || {}; window.V3M.movePhoto = movePhoto;
    function decorate() {
        var st = curStamp && !curStamp.up ? ST[key(curStamp)] : null;
        if (!st || st.photosList.length < 2) return;
        [].forEach.call(document.querySelectorAll("#pgrid .ptile"), function (t) {
            var i = +t.getAttribute("data-i"); if (isNaN(i) || t.querySelector(".v3mv")) return;
            t.draggable = true;
            var bar = document.createElement("div");
            bar.className = "v3mv";
            bar.style.cssText = "position:absolute;top:6px;right:6px;display:flex;gap:4px;z-index:2";
            var mk = function (txt, d, ttl) { var b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.title = ttl; b.setAttribute("data-mv", d);
                b.style.cssText = "width:24px;height:24px;border-radius:50%;border:0;background:rgba(255,255,255,.88);color:#24402f;font:700 14px/24px Inter,sans-serif;padding:0;cursor:pointer"; return b; };
            if (i > 0) bar.appendChild(mk("\u2039", "-1", "Move earlier"));
            if (i < st.photosList.length - 1) bar.appendChild(mk("\u203a", "1", "Move later"));
            t.appendChild(bar);
        });
    }
    addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("#pgrid [data-mv]");
        if (!b) return;
        e.stopPropagation(); e.preventDefault();
        var t = b.closest(".ptile"), i = +t.getAttribute("data-i");
        movePhoto(i, i + (+b.getAttribute("data-mv")));
    }, true);
    var dragFrom = -1;
    document.addEventListener("dragstart", function (e) { var t = e.target && e.target.closest && e.target.closest("#pgrid .ptile"); if (!t) return; dragFrom = +t.getAttribute("data-i"); try { e.dataTransfer.setData("text/plain", String(dragFrom)); e.dataTransfer.effectAllowed = "move"; } catch (x) {} });
    document.addEventListener("dragover", function (e) { if (dragFrom > -1 && e.target.closest && e.target.closest("#pgrid .ptile")) e.preventDefault(); });
    document.addEventListener("drop", function (e) {
        var t = e.target && e.target.closest && e.target.closest("#pgrid .ptile");
        if (!t || dragFrom < 0) return;
        e.preventDefault(); var to = +t.getAttribute("data-i"), from = dragFrom; dragFrom = -1; movePhoto(from, to);
    });
    document.addEventListener("dragend", function () { dragFrom = -1; });

    /* ---------- edit a trip's name and date (Edit trip on the phone) ---------- */
    async function saveTripEdit(name, iso) {
        var pl = curStamp; if (!pl || pl.up || !pl.tid) return { err: "This trip is not saved yet." };
        name = String(name || "").trim().slice(0, 70);
        if (!name) return { err: "Give the trip a name." };
        var d = iso ? new Date(iso + "T12:00:00") : null;
        if (iso && isNaN(d)) return { err: "That date is not valid." };
        var newDate = d ? fmtD(d) : pl[2];
        if (name === pl[0] && newDate === pl[2]) return { same: true };
        var me = await uid(); if (!me) return { err: "Please sign in again." };
        var r = await db.from("trips").update({ title: name, cities: name === pl[1] ? "" : name, dates: newDate }).eq("id", pl.tid).eq("user_id", me).select("id");
        if (r.error) return { err: errText(r.error) };
        if (!r.data || !r.data.length) return { err: "Nothing was saved." };
        var ok = key(pl), st = ST[ok]; delete ST[ok];
        var oldName = pl[0], oldDate = pl[2];
        pl[0] = name; pl[2] = newDate;
        if (ST[key(pl)]) { pl.uk = "#" + pl.tid; }
        ST[key(pl)] = st;
        try { refreshStats(); } catch (e) {}
        try { renderStamps(); } catch (e) {}
        try { drawDetail(); } catch (e) {}
        return { ok: true };
    }
    window.V3M = window.V3M || {}; window.V3M.saveTripEdit = saveTripEdit;

    /* ---------- delete a trip or a plan ---------- */
    var panel = null, armed = false;
    function ensurePanel() {
        if (panel && document.body.contains(panel)) return panel;
        var left = document.querySelector("#detail .dleft") || ($id("dshare") && $id("dshare").parentNode);
        if (!left) return null;
        panel = document.createElement("div"); panel.id = "v3dmg";
        panel.style.cssText = "margin-top:14px;padding-top:12px;border-top:1px solid #e6dfcc;font-family:Inter,system-ui,sans-serif";
        left.appendChild(panel);
        return panel;
    }
    function worldName(label) { var c = ctryList().filter(function (x) { return x.label === label || x.disp === label || x.n === label; })[0]; return c ? c.n : label; }
    function drawPanel() {
        var p = ensurePanel(); if (!p || !curStamp) return;
        var up = !!curStamp.up, st = ST[key(curStamp)] || { photosList: [] };
        if (!armed) {
            p.innerHTML = '<button type="button" id="v3dt" style="border:0;background:none;color:#9a3b2b;font:600 12.5px Inter,sans-serif;text-decoration:underline;cursor:pointer;padding:0">' + (up ? "Delete this plan" : "Delete this trip") + "</button>";
            return;
        }
        var last = !up && cur.places.filter(function (x) { return x !== curStamp && x.did && x.did === curStamp.did; }).length === 0;
        var msg = up ? "Delete this plan and its itinerary?" :
            "Delete this trip for good? Its " + st.photosList.length + (st.photosList.length === 1 ? " photo" : " photos") + ", stories, itinerary and blog go with it." + (last ? " This is your only trip to " + curStamp[1] + ", so the " + curStamp[1] + " stamp is removed too." : "");
        p.innerHTML = '<div style="font:500 13px/1.45 Inter,sans-serif;color:#4d3b1c;margin-bottom:8px">' + esc(msg) + '</div>' +
            '<div style="display:flex;gap:8px"><button type="button" id="v3dgo" style="border:0;border-radius:999px;background:#b3412f;color:#fff;font:600 12.5px Inter,sans-serif;padding:8px 14px;cursor:pointer">Delete</button>' +
            '<button type="button" id="v3dno" style="border:1px solid #d9cfb7;border-radius:999px;background:none;color:#6b5a2c;font:600 12.5px Inter,sans-serif;padding:8px 14px;cursor:pointer">Keep it</button></div>';
    }
    var _dd = drawDetail;
    drawDetail = function () { var r = _dd.apply(this, arguments); try { armed = false; drawPanel(); decorate(); } catch (e) { console.warn(e); } return r; };

    addEventListener("click", function (e) {
        var t = e.target; if (!t || !t.closest) return;
        if (t.closest("#v3dt")) { e.stopPropagation(); armed = true; drawPanel(); }
        else if (t.closest("#v3dno")) { e.stopPropagation(); armed = false; drawPanel(); }
        else if (t.closest("#v3dgo")) { e.stopPropagation(); e.preventDefault(); runDelete(t.closest("#v3dgo")); }
    }, true);

    /* shared by "delete a trip" and "remove a stamp" */
    async function purge(places) {
        var me = await uid(); if (!me) throw new Error("Not signed in.");
        var tids = places.map(function (x) { return x.tid; }).filter(Boolean);
        if (tids.length) {
            var pr = await db.from("photos").select("cloudinary_public_id").in("trip_id", tids).eq("user_id", me);
            var sr = await db.from("stories").select("cloudinary_public_id").in("trip_id", tids).eq("user_id", me);
            var ids = [].concat((pr.data || []), (sr.data || [])).map(function (x) { return x.cloudinary_public_id; }).filter(Boolean);
            for (var k = 0; k < ids.length; k++) { try { if (!(await V3S.stillUsed(ids[k], [], tids))) await V3S.cloudDelete(ids[k]); } catch (e) { console.warn("cloud delete", e); } }
            var d1 = await db.from("trips").delete().in("id", tids).eq("user_id", me).select("id");
            if (d1.error) throw d1.error;
        }
        var dids = [], removedCountry = false;
        places.forEach(function (x) {
            if (!x.did || dids.indexOf(x.did) > -1) return;
            var left = cur.places.filter(function (y) { return places.indexOf(y) < 0 && y.did === x.did; });
            if (!left.length) dids.push(x.did);
        });
        if (dids.length) {
            var d2 = await db.from("destinations").delete().in("id", dids).eq("user_id", me).select("id");
            if (d2.error) throw d2.error;
            dids.forEach(function (id) { if (window.V3D) V3D.forgetDest(id); });
            removedCountry = true;
        }
        places.forEach(function (pl) {
            var ix = cur.places.indexOf(pl); if (ix > -1) cur.places.splice(ix, 1);
            try { delete ST[key(pl)]; } catch (e) {}
        });
        var labels = {}; places.forEach(function (pl) { labels[pl[1]] = 1; });
        Object.keys(labels).forEach(function (lb) {
            if (!cur.places.some(function (x) { return x[1] === lb; })) { var vi = cur.visited.indexOf(worldName(lb)); if (vi > -1) cur.visited.splice(vi, 1); }
        });
        return removedCountry;
    }

    async function runDelete(btn) {
        var pl = curStamp; if (!pl) return;
        btn.disabled = true; btn.textContent = "Deleting...";
        try {
            if (pl.up) {
                var i = UPT.indexOf(pl); if (i > -1) UPT.splice(i, 1);
                try { delete ST[key(pl)]; } catch (e) {}
                syncUpLegend(); armed = false; closeDetail();
                toast("Plan deleted.");
                return;
            }
            var removedCountry = await purge([pl]);
            armed = false;
            refreshStats(); closeDetail();
            toast(removedCountry ? pl[1] + " stamp removed." : "Trip deleted.");
        } catch (e) {
            btn.disabled = false; btn.textContent = "Delete";
            toast("Could not delete: " + errText(e));
        }
    }

    /* ---------- the X on a stamp ---------- */
    var cf = null;
    function closeConfirm() { if (cf) { cf.remove(); cf = null; } window.__v3modal = false; }
    function askRemove(c) {
        closeConfirm();
        var n = c.trips.length, photos = 0;
        c.trips.forEach(function (t) { var s = ST[key(t)]; if (s) photos += s.photosList.length; });
        cf = document.createElement("div");
        cf.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(20,28,24,.55);display:flex;align-items:center;justify-content:center;font-family:Inter,system-ui,sans-serif";
        cf.innerHTML = '<div style="background:#faf8f1;border-radius:16px;padding:22px 24px;width:min(380px,90vw);box-shadow:0 20px 60px rgba(0,0,0,.35);color:#24402f">' +
            '<div style="font:600 19px \'Source Serif 4\',Georgia,serif;margin-bottom:8px">Remove the ' + esc(c.name) + ' stamp?</div>' +
            '<div style="font:400 14px/1.5 Inter,sans-serif;color:#4d3b1c;margin-bottom:16px">This permanently deletes ' + (n === 1 ? "your 1 trip" : "all " + n + " of your trips") + ' to ' + esc(c.name) + ', with ' + photos + (photos === 1 ? " photo" : " photos") + ', stories, itineraries and blogs. It can\u2019t be undone.</div>' +
            '<div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" id="v3cfno" style="border:1px solid #d9cfb7;border-radius:999px;background:none;color:#6b5a2c;font:600 13px Inter,sans-serif;padding:9px 16px;cursor:pointer">Keep it</button>' +
            '<button type="button" id="v3cfgo" style="border:0;border-radius:999px;background:#b3412f;color:#fff;font:600 13px Inter,sans-serif;padding:9px 16px;cursor:pointer">Remove stamp</button></div></div>';
        document.body.appendChild(cf);
        window.__v3modal = true;
        cf.addEventListener("click", async function (e) {
            e.stopPropagation();
            var t = e.target;
            if (t === cf || (t.id === "v3cfno")) { closeConfirm(); return; }
            if (t.id === "v3cfgo") {
                t.disabled = true; t.textContent = "Removing...";
                try {
                    await purge(c.trips.slice());
                    closeConfirm(); refreshStats(); try { renderStamps(); } catch (x) {} try { closeDetail(); } catch (x) {}
                    toast(c.name + " stamp removed.");
                } catch (err) { t.disabled = false; t.textContent = "Remove stamp"; toast("Could not remove the stamp: " + errText(err)); }
            }
        });
    }

    /* delete one trip, from the country page */
    function askDeleteTrip(pl, back) {
        closeConfirm();
        var s = ST[key(pl)], ph = s ? s.photosList.length : 0, name = pl[0] + (pl[2] ? " (" + pl[2] + ")" : "");
        cf = document.createElement("div");
        cf.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(20,28,24,.55);display:flex;align-items:center;justify-content:center;font-family:Inter,system-ui,sans-serif";
        cf.innerHTML = '<div style="background:#faf8f1;border-radius:16px;padding:22px 24px;width:min(380px,90vw);box-shadow:0 20px 60px rgba(0,0,0,.35);color:#24402f">' +
            '<div style="font:600 19px \'Source Serif 4\',Georgia,serif;margin-bottom:8px">Delete this trip?</div>' +
            '<div style="font:400 14px/1.5 Inter,sans-serif;color:#4d3b1c;margin-bottom:16px">' + esc(name) + ' will be deleted for good' + (ph ? ', with its ' + ph + (ph === 1 ? " photo" : " photos") : "") + '. This cannot be undone.</div>' +
            '<div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" id="v3cfno" style="border:1px solid #d9cfb7;border-radius:999px;background:none;color:#6b5a2c;font:600 13px Inter,sans-serif;padding:9px 16px;cursor:pointer">Keep it</button>' +
            '<button type="button" id="v3cfgo" style="border:0;border-radius:999px;background:#b3412f;color:#fff;font:600 13px Inter,sans-serif;padding:9px 16px;cursor:pointer">Delete trip</button></div></div>';
        document.body.appendChild(cf);
        window.__v3modal = true;
        cf.addEventListener("click", async function (e) {
            e.stopPropagation();
            var t = e.target;
            if (t === cf || t.id === "v3cfno") { closeConfirm(); return; }
            if (t.id === "v3cfgo") {
                t.disabled = true; t.textContent = "Deleting...";
                try {
                    var removedCountry = await purge([pl]);
                    closeConfirm(); refreshStats(); try { closeDetail(); } catch (x) {}
                    if (!removedCountry) { try { var cc = countries.filter(function (c) { return c.name === pl[1] || c.name === (pl[1] && pl[1].name); })[0]; if (cc) openCountry(cc, countries.indexOf(cc)); } catch (x) {} }
                    toast(removedCountry ? pl[1] + " stamp removed." : "Trip deleted.");
                } catch (err) { t.disabled = false; t.textContent = "Delete trip"; toast("Could not delete: " + errText(err)); }
            }
        });
    }
    window.V3M = window.V3M || {}; window.V3M.askRemove = askRemove; window.V3M.askDeleteTrip = askDeleteTrip;
    addEventListener("click", function (e) {
        if (cf) return;
        var x = hitAt(e, ".v3sx");
        if (!x) return;
        /* On the phone the stamp grid stays drawn under the trip pages, so a position test can hit an X that is not under your finger. Only react when the tap really is on that X. */
        if (document.body.classList.contains("mob") && !(e.target && e.target.closest && e.target.closest(".v3sx"))) return;
        e.stopPropagation(); e.preventDefault();
        var sw = x.closest(".sw"), c = countries[+sw.getAttribute("data-i")];
        if (c) askRemove(c);
    }, true);

    } // with
})();
