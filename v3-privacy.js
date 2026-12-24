/* V3 passport privacy screen -> passport_privacy (your own row only) */
(function () {
    "use strict";
    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db) return;
    function $id(i) { return document.getElementById(i); }
    function toast(m) { var t = $id("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("on"); }, 2600); }
    function errText(e) { return (e && (e.message || e.details)) || String(e); }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

    var VIS = [["private", "Private", "Only you can view your passport."], ["connections", "Connections only", "Travelers you have swapped passports with."], ["public", "Public", "Discoverable by other travelers."]];
    var TOG = [["share_stamps", "Passport stamps", "Destinations you have visited"], ["share_statistics", "Travel statistics", "Counts and totals"], ["share_journals", "Travel journals", "Trip stories, itineraries and blogs"], ["share_photos", "Photos", "Posted photos on your trips"], ["share_recommendations", "Recommendations", "Restaurants, hotels and things to do"], ["share_future_trips", "Future trips", "Trips you are planning"]];
    var MODES = [["selected", "Only trips I choose", "Each trip stays private until you turn on Share with friends."], ["all", "All my trips", "New and existing trips are shared with friends unless you make one private."]];

    var uid = null, hasRow = false, S = null, box = null;
    var DEF = { visibility: "private", share_stamps: true, share_statistics: false, share_journals: false, share_photos: false, share_recommendations: false, share_future_trips: false, trip_sharing_mode: "selected" };

    async function load() {
        var u = await db.auth.getSession();
        uid = u && u.data && u.data.session && u.data.session.user && u.data.session.user.id;
        if (!uid) throw new Error("Please sign in again.");
        var r = await db.from("passport_privacy").select("*").eq("user_id", uid).maybeSingle();
        if (r.error) throw r.error;
        hasRow = !!r.data;
        S = Object.assign({}, DEF);
        if (r.data) Object.keys(DEF).forEach(function (k) { if (r.data[k] !== undefined && r.data[k] !== null) S[k] = r.data[k]; });
    }

    function draw() {
        var h = '<div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div style="font:600 11px Inter,sans-serif;letter-spacing:.16em;color:#8a7440">YOUR PASSPORT</div><div style="font:600 26px \'Source Serif 4\',Georgia,serif;margin:2px 0 4px">Passport privacy</div><div style="font-size:14px;color:#6b7a6f">Your journey. Your choice. Decide what you share with other travelers.</div></div><button id="v3pvx" aria-label="Close" style="border:0;background:none;font-size:26px;cursor:pointer;color:#24402f">&times;</button></div>';
        h += '<div style="font:600 17px \'Source Serif 4\',Georgia,serif;margin:18px 0 8px">Passport visibility</div>';
        VIS.forEach(function (v) {
            var on = S.visibility === v[0];
            h += '<div class="v3pvo" data-k="visibility" data-v="' + v[0] + '" style="display:flex;gap:12px;align-items:center;border:1px solid ' + (on ? "#214a3a" : "#d9cfb7") + ';background:' + (on ? "#eeeadb" : "#fff") + ';border-radius:12px;padding:11px 14px;margin-bottom:8px;cursor:pointer"><span style="width:18px;height:18px;border-radius:50%;border:2px solid ' + (on ? "#214a3a" : "#9a9a9a") + ';display:flex;align-items:center;justify-content:center;flex:none">' + (on ? '<i style="width:8px;height:8px;border-radius:50%;background:#214a3a"></i>' : "") + '</span><span><b style="display:block;font:600 15px Inter,sans-serif">' + v[1] + '</b><span style="font-size:13px;color:#6b7a6f">' + v[2] + '</span></span></div>';
        });
        h += '<div style="font:600 17px \'Source Serif 4\',Georgia,serif;margin:16px 0 2px">What others can see</div><div style="font-size:13px;color:#6b7a6f;margin-bottom:6px">Choose what other travelers can see.</div>';
        TOG.forEach(function (t) {
            var on = !!S[t[0]];
            h += '<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #eee5cf"><span style="flex:1"><b style="display:block;font:600 14.5px Inter,sans-serif">' + t[1] + '</b><span style="font-size:12.5px;color:#6b7a6f">' + t[2] + '</span></span><button class="v3pvt" data-k="' + t[0] + '" role="switch" aria-checked="' + on + '" style="width:44px;height:26px;border-radius:13px;border:0;background:' + (on ? "#214a3a" : "#cfc8b4") + ';position:relative;cursor:pointer;flex:none"><i style="position:absolute;top:3px;' + (on ? "right" : "left") + ':3px;width:20px;height:20px;border-radius:50%;background:#fff"></i></button></div>';
        });
        h += '<div style="font:600 17px \'Source Serif 4\',Georgia,serif;margin:16px 0 8px">Which trips friends see</div>';
        MODES.forEach(function (v) {
            var on = S.trip_sharing_mode === v[0];
            h += '<div class="v3pvo" data-k="trip_sharing_mode" data-v="' + v[0] + '" style="display:flex;gap:12px;align-items:center;border:1px solid ' + (on ? "#214a3a" : "#d9cfb7") + ';background:' + (on ? "#eeeadb" : "#fff") + ';border-radius:12px;padding:11px 14px;margin-bottom:8px;cursor:pointer"><span style="width:18px;height:18px;border-radius:50%;border:2px solid ' + (on ? "#214a3a" : "#9a9a9a") + ';display:flex;align-items:center;justify-content:center;flex:none">' + (on ? '<i style="width:8px;height:8px;border-radius:50%;background:#214a3a"></i>' : "") + '</span><span><b style="display:block;font:600 15px Inter,sans-serif">' + v[1] + '</b><span style="font-size:13px;color:#6b7a6f">' + v[2] + '</span></span></div>';
        });
        h += '<button id="v3pvs" style="width:100%;margin-top:14px;border:0;border-radius:12px;background:#214a3a;color:#fff;padding:14px;font:600 16px Inter,sans-serif;cursor:pointer">Save preferences</button>';
        $id("v3pvbody").innerHTML = h;
    }

    function close() { if (box) { box.remove(); box = null; } }
    async function open() {
        close();
        box = document.createElement("div");
        box.id = "v3pv";
        box.style.cssText = "position:fixed;inset:0;z-index:2147482500;background:rgba(20,28,23,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Inter,system-ui,sans-serif";
        box.innerHTML = '<div id="v3pvbody" style="background:#f8f1e1;color:#24402f;border-radius:20px;width:min(560px,100%);max-height:92vh;overflow-y:auto;padding:24px 26px 22px;box-shadow:0 24px 70px rgba(0,0,0,.4)"><div style="padding:30px;text-align:center;color:#6b7a6f">Loading&hellip;</div></div>';
        document.body.appendChild(box);
        box.addEventListener("click", async function (e) {
            e.stopPropagation();
            var t = e.target;
            if (t === box || (t.closest && t.closest("#v3pvx"))) return close();
            var o = t.closest && t.closest(".v3pvo");
            if (o) { S[o.getAttribute("data-k")] = o.getAttribute("data-v"); return draw(); }
            var g = t.closest && t.closest(".v3pvt");
            if (g) { var k = g.getAttribute("data-k"); S[k] = !S[k]; return draw(); }
            if (t.closest && t.closest("#v3pvs")) return save(t.closest("#v3pvs"));
        });
        try { await load(); draw(); }
        catch (e) { $id("v3pvbody").innerHTML = '<div style="padding:24px;color:#b3412f">Could not load your privacy settings: ' + esc(errText(e)) + '</div>'; }
    }

    async function save(btn) {
        btn.disabled = true; btn.textContent = "Saving\u2026";
        var row = Object.assign({}, S);
        var r = hasRow ? await db.from("passport_privacy").update(row).eq("user_id", uid).select("user_id")
                       : await db.from("passport_privacy").insert(Object.assign({ user_id: uid }, row)).select("user_id");
        if (r.error || !(r.data && r.data.length)) {
            btn.disabled = false; btn.textContent = "Save preferences";
            toast("Could not save: " + (r.error ? errText(r.error) : "nothing was changed."));
            return;
        }
        hasRow = true;
        if (window.V3S && V3S.setMode) V3S.setMode(S.trip_sharing_mode);
        close();
        toast("Privacy saved.");
    }

    function addButton() {
        var pan = document.querySelector('#pcard .ppan[data-p="3"]');
        if (!pan || $id("v3priv")) return;
        /* live location is not saved anywhere yet, so it is hidden instead of looking saved */
        [].forEach.call(pan.children, function (c) { c.style.display = "none"; });
        var wrap = document.createElement("div");
        wrap.style.cssText = "padding:8px 0 4px";
        wrap.innerHTML = '<div style="font:600 17px \'Source Serif 4\',Georgia,serif;color:#214a3a;margin-bottom:6px">Passport privacy</div>' +
            '<div style="font-size:14px;color:#6b7a6f;line-height:1.45;margin-bottom:14px">Choose who can see your passport, and which parts friends can see: stamps, journals, photos and more.</div>' +
            '<button type="button" id="v3priv" style="width:100%;border:0;border-radius:999px;background:#214a3a;color:#fff;padding:14px;font:600 15.5px Inter,sans-serif;cursor:pointer">Open passport privacy</button>';
        pan.appendChild(wrap);
        $id("v3priv").addEventListener("click", function (e) { e.stopPropagation(); open(); });
    }
    addButton();
})();
