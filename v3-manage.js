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
            var me = await uid(); if (!me) throw new Error("Not signed in.");
            if (pl.tid) {
                /* stored images first, so none are left behind */
                var pr = await db.from("photos").select("cloudinary_public_id").eq("trip_id", pl.tid).eq("user_id", me);
                var sr = await db.from("stories").select("cloudinary_public_id").eq("trip_id", pl.tid).eq("user_id", me);
                var ids = [].concat((pr.data || []), (sr.data || [])).map(function (x) { return x.cloudinary_public_id; }).filter(Boolean);
                for (var k = 0; k < ids.length; k++) { try { await V3S.cloudDelete(ids[k]); } catch (e) { console.warn("cloud delete", e); } }
                var d1 = await db.from("trips").delete().eq("id", pl.tid).eq("user_id", me).select("id");
                if (d1.error) throw d1.error;
            }
            var others = cur.places.filter(function (x) { return x !== pl && x.did && x.did === pl.did; });
            var removedCountry = false;
            if (pl.did && !others.length) {
                var d2 = await db.from("destinations").delete().eq("id", pl.did).eq("user_id", me).select("id");
                if (d2.error) throw d2.error;
                if (window.V3D) V3D.forgetDest(pl.did);
                removedCountry = true;
            }
            var ix = cur.places.indexOf(pl); if (ix > -1) cur.places.splice(ix, 1);
            try { delete ST[key(pl)]; } catch (e) {}
            var wn = worldName(pl[1]);
            if (!cur.places.some(function (x) { return x[1] === pl[1]; })) { var vi = cur.visited.indexOf(wn); if (vi > -1) cur.visited.splice(vi, 1); }
            armed = false;
            refreshStats(); closeDetail();
            toast(removedCountry ? pl[1] + " stamp removed." : "Trip deleted.");
        } catch (e) {
            btn.disabled = false; btn.textContent = "Delete";
            toast("Could not delete: " + errText(e));
        }
    }

    } // with
})();
