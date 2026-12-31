/* MyPassport V3: stamp stories and photos on real data.
   Matches the current site: photos upload to Cloudinary through the "cloudinary-photos"
   function (signed, authenticated delivery) and are recorded in the photos table.
   Older photos stored in the "travel-photos" bucket still display. */
(function () {
    var MP = window.MP;
    if (!MP) return;
    with (MP) {

    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db) return;
    var ME = null;
    var PLACEHOLDER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#d7dfd6"/></svg>');
    var GRAD = ["#cdd8cf", "#a9bdb0"];

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.error_description || e.details)) || String(e); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    /* ---------- cloud helpers (same calls as the current site) ---------- */
    async function cloudAction(body) {
        var r = await db.functions.invoke("cloudinary-photos", { body: body });
        if (r.error || (r.data && r.data.error)) {
            var why = (r.data && r.data.error) || (r.error && r.error.message) || "Photo service request failed";
            try {   // a failed call carries the function's own answer; read it so the real reason shows
                if (r.error && r.error.context && r.error.context.json) {
                    var j = await r.error.context.json();
                    if (j && j.error) why = j.error + " (" + (r.error.context.status || "") + ")";
                }
            } catch (x) {}
            if (/unauthorized/i.test(why) && window.V3Auth) V3Auth.check(true);
            throw new Error(why);
        }
        return r.data;
    }
    async function resolveUrls(recs, opts) {
        opts = opts || {};
        resolveUrls.lastError = null;
        var out = {}, cloud = recs.filter(function (r) { return r.storage_provider === "cloudinary" && r.cloudinary_public_id; });
        var other = recs.filter(function (r) { return cloud.indexOf(r) < 0 && r.storage_path; });
        for (var i = 0; i < cloud.length; i += 25) {
            var batch = cloud.slice(i, i + 25);
            try {
                var ids = batch.map(function (r) { return r.cloudinary_public_id; }), res;
                if (opts.story) {
                    // Stories use their own action so friends can see them; older setups fall back to the owner-only one.
                    try { res = await cloudAction({ action: "story_preview_batch", publicIds: ids, full: false }); }
                    catch (e1) {
                        console.warn("story_preview_batch failed:", errText(e1));
                        try { res = await cloudAction({ action: "preview_batch", publicIds: ids, full: false }); }
                        catch (e2) { throw new Error("story previews: " + errText(e1) + "; fallback: " + errText(e2)); }
                    }
                } else res = await cloudAction({ action: "preview_batch", publicIds: ids, full: false });
                (res.previews || []).forEach(function (p) {
                    batch.forEach(function (r) { if (r.cloudinary_public_id === p.publicId) out[r.id] = p.url; });
                });
            } catch (e) { console.warn("previews failed", e); resolveUrls.lastError = errText(e); }
        }
        for (var j = 0; j < other.length; j++) {
            try {
                var s = await db.storage.from("travel-photos").createSignedUrl(other[j].storage_path, 3600 * 24);
                if (s.data && s.data.signedUrl) out[other[j].id] = s.data.signedUrl;
            } catch (e) { console.warn("signed url failed", e); }
        }
        return out;
    }
    /* A picture file can be used by more than one row (a photo added to a second trip, a story, ...). Only delete the file when nothing else points at it. */
    async function stillUsed(pid, skipPhotoIds, skipTripIds) {
        try {
            var a = await db.from("photos").select("id,trip_id").eq("cloudinary_public_id", pid);
            var b = await db.from("stories").select("id,trip_id").eq("cloudinary_public_id", pid);
            if (a.error || b.error) return true;   /* can't tell: keep the file */
            var used = (a.data || []).some(function (r) { return (skipPhotoIds || []).indexOf(r.id) < 0 && (skipTripIds || []).indexOf(r.trip_id) < 0; });
            if (used) return true;
            return (b.data || []).some(function (r) { return (skipTripIds || []).indexOf(r.trip_id) < 0; });
        } catch (e) { return true; }
    }
    function redraw() { try { if (!$id("detail").hidden) drawDetail(); } catch (e) {} }

    /* ---------- load existing photos for every trip ---------- */
    async function load(places) {
        if (!ME) return;
        var r = await db.from("photos").select("*").eq("user_id", ME.id);
        if (r.error) { console.warn("photos", r.error); return; }
        var rows = (r.data || []).slice().sort(function (a, b) {
            var x = a.sort_order == null ? 1e9 : a.sort_order, y = b.sort_order == null ? 1e9 : b.sort_order;
            return x - y || String(a.created_at).localeCompare(String(b.created_at));
        });
        var byTrip = {};
        rows.forEach(function (p) { (byTrip[p.trip_id] = byTrip[p.trip_id] || []).push(p); });
        var all = [];
        places.forEach(function (pl) {
            if (!pl.tid || !byTrip[pl.tid]) return;
            var st = ST[key(pl)]; if (!st) return;
            st.photosList = byTrip[pl.tid].map(function (rec) {
                all.push(rec);
                return { src: PLACEHOLDER, cap: rec.caption || "", rec: rec, grad: GRAD };
            });
        });
        if (!all.length) return;
        var urls = await resolveUrls(all);
        places.forEach(function (pl) {
            var st = ST[key(pl)]; if (!st) return;
            st.photosList.forEach(function (ph) { if (ph.rec && urls[ph.rec.id]) ph.src = urls[ph.rec.id]; });
        });
        redraw();
        try { document.dispatchEvent(new Event("v3photos")); } catch (e) {}
    }

    /* ---------- make sure a place has a trip row to attach things to ---------- */
    async function ensureTrip(pl) {
        for (var i = 0; i < 40 && !pl.tid && (pl._saving || !pl.did); i++) await sleep(250);
        if (pl.tid) return pl.tid;
        if (pl._mk) return pl._mk;
        if (!pl.did) throw new Error("This stamp is not saved yet.");
        pl._mk = (async function () {
            var city = pl[0] === pl[1] ? "" : pl[0];
            var r = await db.from("trips").insert({ user_id: ME.id, destination_id: pl.did, title: pl[0], dates: pl[2], cities: city }).select("id").maybeSingle();
            if (r.error || !r.data) throw r.error || new Error("Could not create the trip.");
            pl.tid = r.data.id; return pl.tid;
        })();
        try { return await pl._mk; } finally { pl._mk = null; }
    }

    /* ---------- story text -> trips.memories ---------- */
    var storyT = null, storyPl = null;
    async function flushStory() {
        clearTimeout(storyT); storyT = null;
        var pl = storyPl; if (!pl || !ME) return; storyPl = null;
        var st = ST[key(pl)]; if (!st) return;
        try {
            var tid = await ensureTrip(pl);
            var r = await db.from("trips").update({ memories: st.story || "" }).eq("id", tid).eq("user_id", ME.id).select("id");
            if (r.error) throw r.error;
        } catch (e) { toast("Could not save your story: " + errText(e)); }
    }
    var story = $id("story");
    if (story) {
        story.addEventListener("input", function () {
            storyPl = curStamp; clearTimeout(storyT); storyT = setTimeout(flushStory, 900);
        });
        story.addEventListener("blur", function () { if (storyPl) flushStory(); });
    }
    addEventListener("pagehide", function () { if (storyPl) flushStory(); });

    /* ---------- photo captions -> photos.caption ---------- */
    var capT = null;
    var cap = $id("svcap");
    if (cap) cap.addEventListener("input", function () {
        var pl = curStamp, i = svI;
        clearTimeout(capT);
        capT = setTimeout(async function () {
            var st = pl && ST[key(pl)], ph = st && st.photosList[i];
            if (!ph || !ph.rec) return;
            var r = await db.from("photos").update({ caption: ph.cap || null }).eq("id", ph.rec.id).eq("user_id", ME.id).select("id");
            if (r.error) toast("Could not save the caption: " + errText(r.error));
        }, 800);
    });

    /* ---------- adding photos ---------- */
    async function shrink(file) {
        var limit = 10 * 1024 * 1024;
        var bmp = await createImageBitmap(file);   // fails for formats the browser cannot read
        if (file.size <= limit) { bmp.close(); return file; }
        var cv = document.createElement("canvas"), scale = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
        try {
            for (var a = 0; a < 6; a++) {
                cv.width = Math.max(1, Math.round(bmp.width * scale)); cv.height = Math.max(1, Math.round(bmp.height * scale));
                var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
                var qs = [0.92, 0.85, 0.75];
                for (var q = 0; q < qs.length; q++) {
                    var blob = await new Promise(function (res) { cv.toBlob(res, "image/jpeg", qs[q]); });
                    if (blob && blob.size <= 9.5 * 1024 * 1024) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
                }
                scale *= 0.8;
            }
        } finally { bmp.close(); }
        throw new Error("Photo could not be compressed enough.");
    }

    async function cloudUpload(file) {
        file = await shrink(file);
        var auth = await cloudAction({ action: "upload" });
        var form = new FormData();
        form.append("file", file); form.append("api_key", auth.apiKey); form.append("signature", auth.signature);
        Object.keys(auth.params || {}).forEach(function (k) { form.append(k, auth.params[k]); });
        var resp = await fetch("https://api.cloudinary.com/v1_1/" + auth.cloudName + "/image/upload", { method: "POST", body: form });
        var res = await resp.json();
        if (!resp.ok) throw new Error((res.error && res.error.message) || "Upload failed");
        if (res.type !== "authenticated") throw new Error("Unexpected delivery type");
        return res.public_id;
    }
    async function uploadOne(file, tid, order) {
        var pid = await cloudUpload(file);
        var res = { public_id: pid };
        var row = { user_id: ME.id, trip_id: tid, storage_provider: "cloudinary", cloudinary_public_id: res.public_id, storage_path: "cloudinary:" + res.public_id, sort_order: order };
        var ins = await db.from("photos").insert(row).select("*").single();
        if (ins.error || !ins.data) {
            try { await cloudAction({ action: "delete", publicId: res.public_id }); } catch (e) {}
            throw ins.error || new Error("Could not save the photo.");
        }
        return ins.data;
    }

    var uploadChain = Promise.resolve();
    // Runs before the sample handler, which empties the file input.
    addEventListener("change", function (e) {
        if (!e.target || e.target.id !== "pfile") return;
        var files = Array.prototype.slice.call(e.target.files || []);
        if (!files.length) return;
        var pl = curStamp, st = ST[key(pl)], start = st.photosList.length;
        setTimeout(function () {
            var tiles = st.photosList.slice(start);
            tiles.forEach(function (ph, i) {
                uploadChain = uploadChain.then(async function () {
                    try {
                        ph.chk = 1; redraw();
                        var tid = await ensureTrip(pl);
                        var order = st.photosList.indexOf(ph);
                        var rec = await uploadOne(files[i], tid, order < 0 ? start + i : order);
                        ph.rec = rec;
                        delete ph.chk; redraw();
                        toast(files.length > 1 ? "Photo " + (i + 1) + " of " + files.length + " saved" : "Photo saved");
                    } catch (err) {
                        var k = st.photosList.indexOf(ph); if (k >= 0) st.photosList.splice(k, 1);
                        redraw();
                        var m = errText(err);
                        toast(/could not be decoded|source image|Failed to execute/i.test(m) ? "That photo format is not supported yet. Try a JPG or PNG." : "Could not upload " + (files[i].name || "photo") + ": " + m);
                    }
                });
            });
        }, 0);
    }, true);

    /* ---------- temporary stories (24 hours) -> stories table ---------- */
    function hoursLeft(rec) { return Math.max(1, Math.ceil((new Date(rec.expires_at) - Date.now()) / 3600000)); }
    function storyOf(pl) { var st = ST[key(pl)]; if (st && !st.storyList) st.storyList = []; return st; }
    async function loadStories(places) {
        var r = await db.from("stories").select("*").eq("user_id", ME.id).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true });
        if (r.error) { console.warn("stories", r.error); return; }
        var rows = r.data || [];
        var urls = await resolveUrls(rows, { story: true });
        places.forEach(function (pl) {
            var st = storyOf(pl); if (!st) return;
            st.storyList = rows.filter(function (x) { return pl.tid && x.trip_id === pl.tid; }).map(function (rec) {
                return { src: urls[rec.id] || PLACEHOLDER, cap: rec.caption || "", rec: rec, grad: GRAD };
            });
        });
        try { drawPlay(); } catch (e) {}
    }
    var _drawPlay = drawPlay;
    drawPlay = function () {
        if (!ME) return _drawPlay.apply(this, arguments);
        var st = storyOf(curStamp), L = st.storyList, n = L.length;
        if (n) {
            $id("pcov").setAttribute("style", phStyle(L[0]));
            $id("ptxt").innerHTML = "Play story<small>" + n + (n === 1 ? " PHOTO" : " PHOTOS") + " &middot; GONE IN " + hoursLeft(L[0].rec) + "H</small>";
            $id("pplay").style.visibility = "visible";
        } else {
            $id("pcov").setAttribute("style", "background:linear-gradient(160deg,#cdd8cf,#a9bdb0)");
            $id("ptxt").innerHTML = "No story yet<small>ADD PHOTOS FOR A 24-HOUR STORY</small>";
            $id("pplay").style.visibility = "hidden";
        }
    };
    // Add-to-story button and its own file picker, right under the card.
    (function () {
        var pc = $id("playcard"); if (!pc || $id("v3addstory")) return;
        var b = document.createElement("button"); b.type = "button"; b.id = "v3addstory";
        b.textContent = "+ Add to story (disappears in 24h)";
        b.style.cssText = "display:block;margin:10px 0 0;padding:8px 14px;border:1px solid #d9cfb7;border-radius:999px;background:#fff;color:#6b5a2c;font:600 12.5px Inter,sans-serif;cursor:pointer";
        var f = document.createElement("input"); f.type = "file"; f.id = "sfile"; f.accept = "image/*"; f.multiple = true; f.hidden = true;
        pc.insertAdjacentElement("afterend", f); pc.insertAdjacentElement("afterend", b);
    })();
    addEventListener("click", function (e) {
        var t = e.target; if (!t || !t.closest || !ME) return;
        if (t.closest("#v3addstory")) { e.stopPropagation(); e.preventDefault(); $id("sfile").click(); return; }
        if (t.closest("#playcard")) {
            e.stopPropagation(); e.preventDefault();
            var st = storyOf(curStamp);
            if (st.storyList.length) openStoryList(st.storyList, curStamp[0] + " \u00b7 your story", true);
            else $id("sfile").click();
        }
    }, true);
    var sfile = $id("sfile");
    if (sfile) sfile.addEventListener("change", function (e) {
        var files = Array.prototype.slice.call(e.target.files || []); e.target.value = "";
        if (!files.length) return;
        var pl = curStamp, st = storyOf(pl);
        toast("Adding to your story...");
        files.forEach(function (file, i) {
            uploadChain = uploadChain.then(async function () {
                try {
                    var tid = await ensureTrip(pl);
                    var pid = await cloudUpload(file);
                    var ins = await db.from("stories").insert({ user_id: ME.id, trip_id: tid, storage_provider: "cloudinary", cloudinary_public_id: pid, storage_path: "cloudinary:" + pid }).select("*").single();
                    if (ins.error || !ins.data) { try { await cloudAction({ action: "delete", publicId: pid }); } catch (x) {} throw ins.error || new Error("Could not save the story photo."); }
                    var urls = await resolveUrls([ins.data], { story: true });
                    st.storyList.push({ src: urls[ins.data.id] || PLACEHOLDER, cap: "", rec: ins.data, grad: GRAD });
                    try { drawPlay(); } catch (x) {}
                    toast(files.length > 1 ? "Story photo " + (i + 1) + " of " + files.length + " added" : "Added to your story");
                } catch (err) {
                    var m = errText(err);
                    toast(/could not be decoded|source image|Failed to execute/i.test(m) ? "That photo format is not supported yet. Try a JPG or PNG." : /trip_id/.test(m) ? "Story is not set up in the database yet." : "Could not add to story: " + m);
                }
            });
        });
    });

    /* ---------- plain photo viewer for posted photos (no story timer) ---------- */
    var lbEl = null, lbList = [], lbI = 0, lbT = null;
    function lbClose() { if (lbEl) { lbEl.remove(); lbEl = null; } document.removeEventListener("keydown", lbKey, true); }
    function lbKey(e) {
        if (!lbEl) return;
        if (e.target && (e.target.id === "v3lbcap" || e.target.id === "v3lbcin")) { if (e.key === "Escape") lbClose(); else if (e.key === "Enter" && e.target.id === "v3lbcin") { e.preventDefault(); postComment(); } return; }
        if (e.key === "Escape") lbClose(); else if (e.key === "ArrowRight") lbGo(1); else if (e.key === "ArrowLeft") lbGo(-1);
    }
    function lbGo(d) { var n = lbI + d; if (n < 0 || n >= lbList.length) return; lbI = n; lbDraw(); }
    function lbDraw() {
        var ph = lbList[lbI];
        var im = lbEl.querySelector("img");
        im.src = ph.src || "";
        if (ph.load && !ph.loaded) {
            ph.loaded = 1;
            ph.load().then(function (u) { ph.src = u; if (lbEl && lbList[lbI] === ph) im.src = u; }).catch(function () { ph.loaded = 0; });
        }
        var capEl = lbEl.querySelector("#v3lbcap");
        capEl.readOnly = lbRO; capEl.style.display = lbRO && !ph.cap ? "none" : "";
        capEl.value = ph.cap || "";
        var db0 = lbEl.querySelector("#v3lbdel");
        if (db0) { db0.style.display = !lbRO && ph.rec ? "" : "none"; db0.textContent = "Delete"; db0.style.background = "rgba(255,255,255,.12)"; db0.dataset.arm = ""; }
        drawHearts(ph); drawComments(ph); if (shOpen) { shOpen = false; drawShare(); }
        lbEl.querySelector("#v3lbn").textContent = (lbI + 1) + " / " + lbList.length;
        lbEl.querySelector("#v3lbp").style.visibility = lbI > 0 ? "visible" : "hidden";
        lbEl.querySelector("#v3lbx").style.visibility = lbI < lbList.length - 1 ? "visible" : "hidden";
    }
    /* ---------- hearts on photos -> photo_hearts ---------- */
    var HEARTS = {};  /* photoId -> [user_id,...] */
    function pidOf(ph) { return ph && (ph.id || (ph.rec && ph.rec.id)); }
    function nameOf(uid) {
        if (ME && uid === ME.id) return "You";
        var k = Object.keys(FD).filter(function (n) { return FD[n].fid === uid; })[0];
        return k || "A traveler";
    }
    function drawHearts(ph) {
        var pid = pidOf(ph), box = lbEl && lbEl.querySelector("#v3lbh");
        if (!box) return;
        if (!pid) { box.style.display = "none"; return; }
        box.style.display = "flex";
        var list = HEARTS[pid] || [], mine = ME && list.indexOf(ME.id) >= 0;
        var b = lbEl.querySelector("#v3lbheart");
        b.innerHTML = (mine ? "&#9829;" : "&#9825;") + ' <span id="v3lbhn">' + list.length + "</span>";
        b.style.color = mine ? "#ff8a8a" : "#fff";
        var names = list.slice().sort(function (a, c) { return (a === ME.id ? -1 : 0) - (c === ME.id ? -1 : 0); }).map(nameOf);
        lbEl.querySelector("#v3lbwho").textContent = names.length ? "Hearted by " + names.slice(0, 4).join(", ") + (names.length > 4 ? " and " + (names.length - 4) + " more" : "") : "";
        if (!ph.hLoaded) {
            ph.hLoaded = 1;
            db.from("photo_hearts").select("user_id").eq("photo_id", pid).then(function (r) {
                if (r.error) { ph.hLoaded = 0; return; }
                HEARTS[pid] = (r.data || []).map(function (x) { return x.user_id; });
                if (lbEl && lbList[lbI] === ph) drawHearts(ph);
            });
        }
    }
    async function toggleHeart() {
        var ph = lbList[lbI], pid = pidOf(ph); if (!pid || !ME) return;
        var list = (HEARTS[pid] || []).slice(), had = list.indexOf(ME.id) >= 0;
        HEARTS[pid] = had ? list.filter(function (u) { return u !== ME.id; }) : list.concat([ME.id]);
        drawHearts(ph);
        var r = had ? await db.from("photo_hearts").delete().eq("photo_id", pid).eq("user_id", ME.id)
                    : await db.from("photo_hearts").insert({ photo_id: pid, user_id: ME.id });
        if (r.error) {
            HEARTS[pid] = list; if (lbEl && lbList[lbI] === ph) drawHearts(ph);
            toast("Could not save the heart: " + errText(r.error));
        }
    }
    /* ---------- comments on photos -> photo_comments ---------- */
    var COMMENTS = {}, cpOpen = false;
    function isOwnerOf(ph) { return !!(ph && ph.rec && ME && ph.rec.user_id === ME.id); }
    function ago2(iso) {
        var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
        if (s < 90) return "just now"; if (s < 5400) return Math.round(s / 60) + " min ago";
        if (s < 129600) return Math.round(s / 3600) + " h ago"; return Math.round(s / 86400) + " days ago";
    }
    function drawComments(ph) {
        if (!lbEl || !ph) return;
        var pid = pidOf(ph), panel = lbEl.querySelector("#v3lbpanel"), cn = lbEl.querySelector("#v3lbcn");
        var list = (pid && COMMENTS[pid]) || [];
        if (pid && !ph.cLoaded) { ph.cLoaded = 1; loadComments(ph); }
        if (cn) cn.textContent = list.length ? list.length : "";
        var cb = lbEl.querySelector("#v3lbcom");
        if (cb) { cb.style.color = list.length || cpOpen ? "#fff" : "rgba(255,255,255,.75)"; cb.style.background = cpOpen ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.12)"; }
        if (!panel) return;
        panel.style.display = cpOpen && pid ? "flex" : "none";
        var nx = lbEl.querySelector("#v3lbx"); if (nx) nx.style.right = cpOpen && pid ? "min(362px,92vw)" : "22px";
        if (!cpOpen || !pid) return;
        var box = panel.querySelector("#v3lbclist"), own = isOwnerOf(ph);
        box.innerHTML = list.length ? list.map(function (c) {
            var mine = ME && c.user_id === ME.id;
            return '<div style="padding:8px 0;border-top:1px solid #eee5cf"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:13.5px">' + esc(nameOf(c.user_id)) + '</b><span style="font-size:11.5px;color:#8a8f86">' + esc(ago2(c.created_at)) +
                ((mine || own) ? ' <button class="v3cdel" data-id="' + esc(c.id) + '" title="Delete" style="border:0;background:none;color:#b3412f;cursor:pointer;font-size:14px;padding:0 0 0 4px">&times;</button>' : "") +
                '</span></div><div style="font-size:14px;color:#2f4a3c;white-space:pre-wrap;word-break:break-word">' + esc(c.body) + '</div></div>';
        }).join("") : '<div style="font-size:13.5px;color:#6b7a6f;padding:6px 0">No comments yet. Say something nice.</div>';
        box.scrollTop = box.scrollHeight;
    }
    function loadComments(ph) {
        var pid = pidOf(ph); if (!pid) return;
        db.from("photo_comments").select("id,user_id,body,created_at").eq("photo_id", pid).order("created_at", { ascending: true }).then(function (r) {
            if (r.error) { ph.cLoaded = 0; return; }
            COMMENTS[pid] = r.data || [];
            if (lbEl && lbList[lbI] === ph) drawComments(ph);
        });
    }
    async function postComment() {
        var ph = lbList[lbI], pid = pidOf(ph), inp = lbEl && lbEl.querySelector("#v3lbcin");
        if (!pid || !ME || !inp) return;
        var body = inp.value.trim(); if (!body) return;
        inp.value = ""; inp.focus();
        var r = await db.from("photo_comments").insert({ photo_id: pid, user_id: ME.id, body: body }).select("id,user_id,body,created_at").single();
        if (r.error) { inp.value = body; toast("Could not post the comment: " + errText(r.error)); return; }
        (COMMENTS[pid] = COMMENTS[pid] || []).push(r.data);
        if (lbEl && lbList[lbI] === ph) drawComments(ph);
    }
    async function delComment(id) {
        var ph = lbList[lbI], pid = pidOf(ph); if (!pid || !id) return;
        var r = await db.from("photo_comments").delete().eq("id", id).select("id");
        if (r.error || !(r.data && r.data.length)) { toast("Could not delete the comment" + (r.error ? ": " + errText(r.error) : ".")); return; }
        COMMENTS[pid] = (COMMENTS[pid] || []).filter(function (c) { return c.id !== id; });
        if (lbEl && lbList[lbI] === ph) drawComments(ph);
    }
    /* ---------- share a photo with a friend -> photo_shares ---------- */
    var shOpen = false;
    function toggleShare() { shOpen = !shOpen; drawShare(); }
    function drawShare() {
        var sp = lbEl && lbEl.querySelector("#v3lbshare"); if (!sp) return;
        sp.style.display = shOpen ? "block" : "none";
        if (!shOpen) return;
        var ph = lbList[lbI], pid = pidOf(ph);
        var names = Object.keys(FD).filter(function (n) { return FD[n].fid && FD[n].fid !== ph.owner; });
        var stx = ph.rec && typeof curStamp !== "undefined" && curStamp && ST[key(curStamp)];
        var warn = stx && !stx.all ? '<div style="font-size:12.5px;color:#8a5a2c;background:#f6ead3;border-radius:8px;padding:8px 10px;margin:0 0 8px">This trip is not shared with friends, so they will not be able to open this photo. Turn on &ldquo;Share with friends&rdquo; on the trip page first.</div>' : "";
        sp.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font:600 11px Inter,sans-serif;letter-spacing:.16em;color:#8a7440">SHARE WITH A FRIEND</b><button id="v3lbshx" style="border:0;background:none;font-size:20px;cursor:pointer;color:#6b5a2c" onclick="this.parentNode.parentNode.style.display=\'none\'">&times;</button></div>' +
            warn +
            (names.length && pid ? names.map(function (n) {
                return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #eee5cf"><span style="flex:1;font:500 14.5px Inter,sans-serif">' + esc(n) + '</span><button class="v3sbtn" data-fid="' + esc(FD[n].fid) + '" data-n="' + esc(n) + '" style="border:0;border-radius:16px;background:#214a3a;color:#fff;padding:6px 14px;font:600 12.5px Inter,sans-serif;cursor:pointer">Send</button></div>';
            }).join("") : '<div style="font-size:13.5px;color:#6b7a6f;padding:6px 0">' + (Object.keys(FD).length ? "Your only friends here are the people who already have this photo. Add more friends to share it with." : "You have no friends to share with yet.") + '</div>');
    }
    async function sendShare(btn) {
        var ph = lbList[lbI], pid = pidOf(ph); if (!pid || !ME || btn.disabled) return;
        btn.disabled = true; var was = btn.textContent; btn.textContent = "Sending";
        var r = await db.from("photo_shares").insert({ photo_id: pid, from_user: ME.id, to_user: btn.getAttribute("data-fid") });
        var nm = btn.getAttribute("data-n");
        if (r.error) {
            btn.disabled = false; btn.textContent = was;
            toast(/duplicate|23505/i.test(errText(r.error)) ? "You already shared this photo with " + nm + "." : "Could not share: " + errText(r.error));
            return;
        }
        shOpen = false; drawShare();
        toast("Shared with " + nm + ".");
    }
    async function fetchShared(id) {
        var r = await db.functions.invoke("cloudinary-photos", { body: { action: "shared_preview", photoId: id, full: true } });
        if (r.error) {
            /* sign-in may be stale: refresh once and retry */
            try {
                var tx0 = r.error.context && r.error.context.text ? await r.error.context.clone().text() : "";
                if (/unauthorized/i.test(tx0)) {
                    var rf = await db.auth.refreshSession();
                    console.info("[v3 shared photo] refreshed session:", rf && rf.error ? rf.error.message : "ok", rf && rf.data && rf.data.session ? "user " + rf.data.session.user.id : "no session");
                    if (rf && rf.data && rf.data.session) r = await db.functions.invoke("cloudinary-photos", { body: { action: "shared_preview", photoId: id, full: true } });
                    else throw new Error("Your sign-in has expired. Sign out and sign back in, then try again.");
                }
            } catch (e0) { if (/sign-in has expired/.test(e0.message)) throw e0; }
        }
        if (r.error) {
            var why = "";
            try { if (r.error.context && r.error.context.text) { var tx = await r.error.context.text(); try { var j = JSON.parse(tx); why = j.error || j.message || tx; } catch (x) { why = tx; } } } catch (x) {}
            if (/unauthorized/i.test(why) && window.V3Auth) V3Auth.check(true);
            throw new Error(why || r.error.message || "request failed");
        }
        var d = r.data;
        if (d instanceof Blob) return URL.createObjectURL(d);
        if (d instanceof ArrayBuffer) return URL.createObjectURL(new Blob([d], { type: "image/jpeg" }));
        throw new Error("Unexpected photo response" + (d && typeof d === "object" ? ": " + JSON.stringify(d).slice(0, 120) : ""));
    }
    async function openShared(pid) {
        try { var u = await fetchShared(pid); lbOpen([{ id: pid, cap: "", src: u }], 0, true); }
        catch (e) { console.warn("shared photo", pid, e); toast("That photo is not available to you. (" + ((e && e.message) || "unknown") + ")"); }
    }
    /* ---------- delete a photo (two taps) ---------- */
    async function delPhoto() {
        var b = lbEl && lbEl.querySelector("#v3lbdel"), ph = lbList[lbI];
        if (!b || !ph || !ph.rec || lbRO) return;
        if (b.dataset.arm !== "1") {
            b.dataset.arm = "1"; b.textContent = "Tap again to delete for good"; b.style.background = "#b3412f"; b.style.color = "#fff";
            setTimeout(function () { if (b && b.dataset.arm === "1") { b.dataset.arm = ""; b.textContent = "Delete"; b.style.background = "rgba(255,255,255,.12)"; } }, 4000);
            return;
        }
        b.disabled = true; b.textContent = "Deleting...";
        try {
            var pid = ph.rec.cloudinary_public_id;
            if (pid && !(await stillUsed(pid, [ph.rec.id], []))) { try { await cloudAction({ action: "delete", publicId: pid }); } catch (e) { console.warn("cloud delete", e); } }
            var r = await db.from("photos").delete().eq("id", ph.rec.id).eq("user_id", ME.id).select("id");
            if (r.error) throw r.error;
            var st = ST[key(curStamp)];
            if (st) st.photosList = st.photosList.filter(function (x) { return x !== ph; });
            var ix = lbList.indexOf(ph); if (ix > -1 && lbList !== (st && st.photosList)) lbList.splice(ix, 1);
            toast("Photo deleted.");
            if (!lbList.length) { lbClose(); redraw(); return; }
            lbI = Math.min(lbI, lbList.length - 1); b.disabled = false; lbDraw(); redraw();
        } catch (e) { b.disabled = false; b.dataset.arm = ""; b.textContent = "Delete"; b.style.background = "rgba(255,255,255,.12)"; toast("Could not delete the photo: " + errText(e)); }
    }
    var lbRO = false;
    function lbOpen(list, i, ro) {
        lbClose(); lbList = list; lbI = i; lbRO = !!ro;
        lbEl = document.createElement("div");
        lbEl.style.cssText = "position:fixed;inset:0;z-index:2147482000;background:rgba(15,20,17,.92);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:24px;font-family:Inter,system-ui,sans-serif";
        var btn = "position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:24px;cursor:pointer";
        lbEl.innerHTML = '<button id="v3lbc" aria-label="Close" style="position:absolute;top:18px;right:22px;border:0;background:none;color:#fff;font-size:34px;cursor:pointer">&times;</button>' +
            '<button id="v3lbp" aria-label="Previous photo" style="' + btn + ';left:22px">&#8249;</button>' +
            '<div id="v3lbw" style="position:relative;display:inline-block;line-height:0;min-width:120px"><img alt="" style="max-width:min(92vw,1100px);max-height:calc(100vh - 170px);object-fit:contain;border-radius:8px;display:block"></div>' +
            '<button id="v3lbx" aria-label="Next photo" style="' + btn + ';right:22px">&#8250;</button>' +
            '<input id="v3lbcap" maxlength="80" placeholder="Add a caption" style="width:min(92vw,520px);padding:9px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font:400 15px Inter,sans-serif;text-align:center">' +
            '<div id="v3lbh" style="display:flex;align-items:center;gap:8px;color:#fff;font:500 14px Inter,sans-serif;white-space:nowrap">' +
            '<button id="v3lbheart" aria-label="Heart this photo" style="white-space:nowrap;border:0;border-radius:999px;padding:8px 16px;background:rgba(255,255,255,.16);color:#fff;font:600 16px Inter,sans-serif;cursor:pointer">&#9825; <span id="v3lbhn">0</span></button>' +
            '<button id="v3lbcom" aria-label="Comments" title="Comments" style="white-space:nowrap;border:0;border-radius:999px;padding:8px 14px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.45);font:600 15px Inter,sans-serif;cursor:pointer">&#128172; <span id="v3lbcn"></span></button>' +
            '<button id="v3lbshr" aria-label="Share" title="Share with a friend" style="border:0;border-radius:999px;padding:8px 14px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.85);font:600 15px Inter,sans-serif;cursor:pointer">&#8599;</button>' +
            '<button id="v3lbdel" aria-label="Delete photo" title="Delete this photo" style="display:none;border:0;border-radius:999px;padding:8px 14px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.85);font:600 13px Inter,sans-serif;cursor:pointer">Delete</button>' +
            '<span id="v3lbwho" style="color:#cfd8d2;font-size:12.5px;margin-left:6px"></span></div>' +
            '<span id="v3lbn" style="color:#cfd8d2;font-size:12px"></span>';
        var cp = document.createElement("div");
        cp.id = "v3lbpanel";
        cp.style.cssText = "position:absolute;top:64px;right:0;bottom:0;width:min(340px,86vw);border-radius:14px 0 0 0;background:rgba(250,248,241,.97);color:#24402f;display:none;flex-direction:column;padding:16px 16px 14px;box-shadow:-10px 0 30px rgba(0,0,0,.3);z-index:4;font-family:Inter,system-ui,sans-serif;line-height:1.35";
        cp.innerHTML = '<div style="font:600 11px Inter,sans-serif;letter-spacing:.16em;color:#8a7440;margin:4px 0 10px">COMMENTS</div>' +
            '<div id="v3lbclist" style="flex:1;overflow-y:auto;min-height:0"></div>' +
            '<div style="display:flex;gap:8px;margin-top:10px"><input id="v3lbcin" maxlength="500" placeholder="Add a comment" style="flex:1;min-width:0;padding:9px 12px;border-radius:10px;border:1px solid #d9cfb7;background:#fff;font:400 14px Inter,sans-serif;color:#24402f"><button id="v3lbcpost" style="border:0;border-radius:10px;background:#214a3a;color:#fff;padding:0 14px;font:600 13px Inter,sans-serif;cursor:pointer">Post</button></div>';
        lbEl.appendChild(cp);
        var sp = document.createElement("div");
        sp.id = "v3lbshare";
        sp.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,90vw);max-height:70vh;overflow-y:auto;background:rgba(250,248,241,.98);color:#24402f;border-radius:14px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.45);z-index:6;display:none;font-family:Inter,system-ui,sans-serif";
        lbEl.appendChild(sp);
        shOpen = false;
        cpOpen = false;
        document.body.appendChild(lbEl);
        lbEl.addEventListener("click", function (e) {
            var id = e.target.id; e.stopPropagation();
            if (id === "v3lbc" || e.target === lbEl) lbClose(); else if (id === "v3lbp") lbGo(-1); else if (id === "v3lbx") lbGo(1); else if (e.target.closest && e.target.closest("#v3lbdel")) delPhoto(); else if (e.target.closest && e.target.closest("#v3lbheart")) toggleHeart(); else if (e.target.closest && e.target.closest("#v3lbcom")) { cpOpen = !cpOpen; drawComments(lbList[lbI]); } else if (e.target.closest && e.target.closest("#v3lbcpost")) postComment(); else if (e.target.closest && e.target.closest(".v3cdel")) delComment(e.target.closest(".v3cdel").getAttribute("data-id")); else if (e.target.closest && e.target.closest("#v3lbshr")) toggleShare(); else if (e.target.closest && e.target.closest(".v3sbtn")) sendShare(e.target.closest(".v3sbtn"));
        });
        lbEl.querySelector("#v3lbcap").addEventListener("input", function () {
            var ph = lbList[lbI]; ph.cap = this.value;
            clearTimeout(lbT);
            lbT = setTimeout(async function () {
                if (!ph.rec) return;
                var r = await db.from("photos").update({ caption: ph.cap || null }).eq("id", ph.rec.id).eq("user_id", ME.id).select("id");
                if (r.error) toast("Could not save the caption: " + errText(r.error));
            }, 800);
        });
        document.addEventListener("keydown", lbKey, true);
        lbDraw();
    }
    addEventListener("click", function (e) {
        var t = e.target; if (!t || !t.closest || !ME) return;
        var tile = t.closest("#pgrid .ptile"); if (!tile) return;
        e.stopPropagation(); e.preventDefault();
        var tcd = $id("tcard"); if (tcd && tcd.classList.contains("v3reorder")) return;   /* Edit trip: tapping a photo selects or moves it, it does not open it */
        var st = ST[key(curStamp)], i = +tile.getAttribute("data-i");
        var ph = st.photosList[i]; if (!ph || !ph.src) return;
        lbOpen(st.photosList.filter(function (x) { return x.src; }), st.photosList.filter(function (x) { return x.src; }).indexOf(ph));
    }, true);

    /* ---------- sharing a trip with friends -> trips.sharing_override / is_public ---------- */
    var ACCT_MODE = "selected";
    (function () {
        var st = document.createElement("style");
        st.textContent = "#subs,#dlink{display:none!important}";
        document.head.appendChild(st);
    })();
    function effShared(ov) { return ov === "shared" || (ov !== "private" && ACCT_MODE === "all"); }
    function applyShare(pl, ov) {
        pl.shr = ov || "inherit";
        var s = ST[key(pl)]; if (!s) return;
        s.all = effShared(pl.shr);
        s.photos = s.itin = s.blogOn = s.all;
    }
    async function loadSharing(places) {
        try {
            var pr = await db.from("passport_privacy").select("trip_sharing_mode").eq("user_id", ME.id).maybeSingle();
            if (pr && pr.data && pr.data.trip_sharing_mode) ACCT_MODE = pr.data.trip_sharing_mode;
        } catch (e) {}
        var r = await db.from("trips").select("id,sharing_override").eq("user_id", ME.id);
        if (r.error) { console.warn("sharing", r.error); return; }
        var by = {}; (r.data || []).forEach(function (t) { by[t.id] = t.sharing_override || "inherit"; });
        places.forEach(function (pl) { applyShare(pl, pl.tid ? by[pl.tid] : "inherit"); });
        try { sync(); } catch (e) {}
    }
    var _sync = sync;
    sync = function () {
        _sync.apply(this, arguments);
        if (!ME || !curStamp) return;
        var st = ST[key(curStamp)], n = $id("swnote"); if (!st || !n) return;
        var ov = curStamp.shr || "inherit";
        n.textContent = ov === "private" ? "Always private. Only you can see this trip."
            : ov === "shared" ? "Friends you have swapped with can see this trip, as allowed by your passport privacy settings."
            : st.all ? "Shared because your passport shares all trips."
            : "Only you can see this trip.";
    };
    var tall = $id("t-all");
    if (tall) tall.addEventListener("click", async function () {
        if (!ME) return;
        var pl = curStamp, st = ST[key(pl)];
        var want = st.all ? "shared" : "private";   // the sample handler has already flipped the switch
        var before = pl.shr || "inherit";
        st.photos = st.itin = st.blogOn = st.all; pl.shr = want; sync();
        try {
            var tid = await ensureTrip(pl);
            var r = await db.from("trips").update({ sharing_override: want, is_public: want === "shared" }).eq("id", tid).eq("user_id", ME.id).select("id,sharing_override").single();
            if (r.error) throw r.error;
            toast(want === "shared" ? "Trip shared with your friends" : "Trip is now private");
        } catch (e) {
            applyShare(pl, before); sync();
            toast("Could not change sharing: " + errText(e));
        }
    });

    /* ---------- my own stories (any trip, or none) ---------- */
    var MYS = [];
    async function loadMine() {
        if (!ME) return;
        var r = await db.from("stories").select("*").eq("user_id", ME.id).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true });
        if (r.error) { console.warn("my stories", r.error); return; }
        var rows = r.data || [], urls = await resolveUrls(rows, { story: true });
        MYS = rows.map(function (rec) { return { src: urls[rec.id] || PLACEHOLDER, cap: rec.caption || "", rec: rec, grad: GRAD }; });
        try { window.dispatchEvent(new Event("v3-mystories")); } catch (e) {}
    }
    function postStory(files) {
        files = Array.prototype.slice.call(files || []); if (!files.length || !ME) return;
        toast("Adding to your story...");
        files.forEach(function (file, i) {
            uploadChain = uploadChain.then(async function () {
                try {
                    var pid = await cloudUpload(file);
                    var ins = await db.from("stories").insert({ user_id: ME.id, trip_id: null, storage_provider: "cloudinary", cloudinary_public_id: pid, storage_path: "cloudinary:" + pid }).select("*").single();
                    if (ins.error || !ins.data) { try { await cloudAction({ action: "delete", publicId: pid }); } catch (x) {} throw ins.error || new Error("Could not save the story photo."); }
                    toast(files.length > 1 ? "Story photo " + (i + 1) + " of " + files.length + " added" : "Added to your story");
                    await loadMine();
                } catch (err) {
                    var m = errText(err);
                    toast(/could not be decoded|source image|Failed to execute/i.test(m) ? "That photo format is not supported yet. Try a JPG or PNG." : "Could not add to your story: " + m);
                }
            });
        });
    }
    /* ---------- Save a story photo to a stamp ---------- */
    var MINEOPEN = false;
    function svFrame() { return $id("svframe"); }
    function closeSheet() { var o = $id("v3svsheet"); if (o) o.remove(); }
    function mineItem() { var i = 0; try { i = svI; } catch (e) {} return MYS[i]; }
    function ensureSaveBtn() {
        var f = svFrame(); if (!f) return null;
        var b = $id("v3svsave");
        if (!b) {
            b = document.createElement("button"); b.type = "button"; b.id = "v3svsave"; b.textContent = "Save to a stamp";
            b.style.cssText = "position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:6;padding:10px 18px;border:0;border-radius:999px;background:rgba(255,255,255,.95);color:#214a3a;font:700 13px Inter,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.3)";
            f.appendChild(b);
            b.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); openSheet(); });
        }
        return b;
    }
    function openSheet() {
        var it = mineItem(); if (!it || !it.rec) return;
        closeSheet();
        try { $id("svcap").focus(); } catch (e) {}   /* pauses the story timer */
        var o = document.createElement("div"); o.id = "v3svsheet";
        o.style.cssText = "position:absolute;left:0;right:0;bottom:0;z-index:8;background:#fff;border-radius:18px 18px 0 0;padding:16px 16px 20px;max-height:70%;overflow-y:auto;font-family:Inter,sans-serif;color:#1f2a24;box-shadow:0 -8px 30px rgba(0,0,0,.35)";
        var pls = (cur.places || []).filter(function (pl) { return pl && pl.did; });
        var rows = pls.map(function (pl, i) {
            var sub = (pl[0] !== pl[1] ? pl[1] : "") + (pl[2] ? (pl[0] !== pl[1] ? " \u00b7 " : "") + pl[2] : "");
            return '<button type="button" data-i="' + i + '" style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;min-height:52px;padding:8px 4px;border:0;border-top:1px solid #efe9d9;background:none;text-align:left;font-family:inherit;cursor:pointer"><b style="font-size:15px">' + esc(pl[0]) + '</b>' + (sub ? '<span style="font-size:12px;color:#6b6350">' + esc(sub) + '</span>' : "") + '</button>';
        }).join("");
        o.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><b style="font:700 20px \'Playfair Display\',Georgia,serif;color:#214a3a">Save to a stamp</b><button type="button" data-x="1" aria-label="Close" style="border:0;background:none;font-size:26px;line-height:1;cursor:pointer;color:#214a3a;padding:4px 8px">&times;</button></div>' +
            '<div style="font-size:12.5px;color:#6b6350;margin-bottom:6px">This keeps the photo in the stamp after the story expires.</div>' +
            (rows || '<div style="padding:14px 0;font-size:13px;color:#6b6350;line-height:1.5">You have no stamps yet. Add the country to your stamps first, then save this photo to it.</div>');
        o.addEventListener("click", async function (e) {
            e.stopPropagation();
            if (e.target.closest("[data-x]")) { closeSheet(); return; }
            var bt = e.target.closest("[data-i]"); if (!bt) return;
            var pl = pls[+bt.getAttribute("data-i")], item = it;
            bt.disabled = true; bt.style.opacity = ".5";
            try { var msg = await saveToStamp(pl, item); closeSheet(); toast(msg); }
            catch (err) { bt.disabled = false; bt.style.opacity = ""; toast("Could not save it: " + errText(err)); }
        });
        svFrame().appendChild(o);
    }
    async function saveToStamp(pl, item) {
        var st = ST[key(pl)]; if (!st) throw new Error("That stamp is not ready yet.");
        var pid = item.rec.cloudinary_public_id;
        if ((st.photosList || []).some(function (x) { return x.rec && x.rec.cloudinary_public_id === pid; })) return "Already in " + pl[0];
        var tid = await ensureTrip(pl);
        var row = { user_id: ME.id, trip_id: tid, storage_provider: "cloudinary", cloudinary_public_id: pid, storage_path: "cloudinary:" + pid, sort_order: (st.photosList || []).length };
        if (item.rec.caption) row.caption = item.rec.caption;
        var ins = await db.from("photos").insert(row).select("*").single();
        if (ins.error || !ins.data) throw ins.error || new Error("Could not save the photo.");
        st.photosList = st.photosList || [];
        st.photosList.push({ src: item.src, cap: ins.data.caption || "", rec: ins.data, grad: GRAD });
        try { redraw(); } catch (e) {}
        return "Saved to " + pl[0];
    }
    (function () {
        var sv = $id("sv"); if (!sv) return;
        new MutationObserver(function () {
            if (sv.hidden) { MINEOPEN = false; closeSheet(); var b = $id("v3svsave"); if (b) b.style.display = "none"; }
        }).observe(sv, { attributes: true, attributeFilter: ["hidden"] });
    })();
    function offerStories(pl) {
        var st = ST[key(pl)]; if (!st || !MYS.length) return;
        var d = new Date(pl[2]); if (!isNaN(d) && Math.abs(Date.now() - d.getTime()) > 45 * 86400000) return;
        var todo = MYS.filter(function (it) { return it.rec && !(st.photosList || []).some(function (x) { return x.rec && x.rec.cloudinary_public_id === it.rec.cloudinary_public_id; }); });
        if (!todo.length) return;
        var old = $id("v3offer"); if (old) old.remove();
        var o = document.createElement("div"); o.id = "v3offer";
        o.style.cssText = "position:fixed;left:16px;right:16px;bottom:96px;z-index:9999;max-width:420px;margin:0 auto;background:#fff;border:1px solid #e6d9a8;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(31,42,36,.3);font-family:Inter,sans-serif;color:#1f2a24";
        o.innerHTML = '<div style="font-size:14px;font-weight:700;margin-bottom:2px">You have ' + todo.length + (todo.length === 1 ? " story photo" : " story photos") + ' from today</div><div style="font-size:12.5px;color:#6b6350;margin-bottom:10px">Add ' + (todo.length === 1 ? "it" : "them") + ' to ' + esc(pl[0]) + ' so ' + (todo.length === 1 ? "it stays" : "they stay") + ' after the story expires?</div><div style="display:flex;gap:8px"><button type="button" data-y="1" style="flex:1;height:40px;border:0;border-radius:20px;background:#214a3a;color:#fbf9f3;font:700 13px Inter,sans-serif;cursor:pointer">Add to stamp</button><button type="button" data-n="1" style="flex:1;height:40px;border:1.5px solid #cbbf98;border-radius:20px;background:#fff;color:#5c4a1c;font:700 13px Inter,sans-serif;cursor:pointer">Not now</button></div>';
        o.addEventListener("click", async function (e) {
            if (e.target.closest("[data-n]")) { o.remove(); return; }
            if (!e.target.closest("[data-y]")) return;
            o.remove(); var ok = 0;
            for (var i = 0; i < todo.length; i++) { try { await saveToStamp(pl, todo[i]); ok++; } catch (err) { toast("Could not save one: " + errText(err)); } }
            if (ok) toast("Added " + ok + (ok === 1 ? " photo" : " photos") + " to " + pl[0]);
        });
        document.body.appendChild(o);
        setTimeout(function () { if (o.parentNode) o.remove(); }, 20000);
    }
    window.V3S = {
        offerStories: offerStories,
        myCount: function () { return MYS.length; },
        openMine: function () { if (!MYS.length) return; openStoryList(MYS.slice(), "Your story", true); MINEOPEN = true; var b = ensureSaveBtn(); if (b) b.style.display = ""; },
        postStory: postStory, loadMine: loadMine,
        lightbox: function (list, i, ro) { lbOpen(list, i, ro); },
        openShared: function (pid) { return openShared(pid); },
        setMode: function (m) { ACCT_MODE = m || "selected"; try { cur.places.forEach(function (pl) { applyShare(pl, pl.shr); }); } catch (e) { console.warn(e); } },
        resolve: resolveUrls, lastError: function () { return resolveUrls.lastError; },
        ensureTrip: function (pl) { return ensureTrip(pl); },
        cloudDelete: function (pid) { return cloudAction({ action: "delete", publicId: pid }); },
        stillUsed: function (pid, skipPhotos, skipTrips) { return stillUsed(pid, skipPhotos, skipTrips); },
        start: function (user) { ME = user; setTimeout(function () { loadMine().catch(function (e) { console.warn(e); }); }, 1500); },
        load: function (places) { return load(places).catch(function (e) { console.warn("photo load failed", e); }).then(function () { return loadSharing(places); }).then(function () { return loadStories(places); }).catch(function (e) { console.warn("story load failed", e); }); }
    };

    } // with (MP)
})();
