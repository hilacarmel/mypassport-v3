/* MyPassport V3: connects the new interface to your real Supabase data.
   Uses the same project, tables and storage as your current site (window.passportDB comes from supabase-config.js).
   Milestone 1: sign in / create account, profile, visited countries and trips (stamps). */
(function () {
    var MP = window.MP;
    if (!MP) { document.body.classList.remove("v3wait"); return; }
    with (MP) {

    // supabase-config.js declares `const passportDB`, which is global by name but not a window property.
    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    var body = document.body;

    function showFatal(msg) {
        body.classList.remove("v3wait");
        var d = document.createElement("div");
        d.id = "v3err"; d.textContent = msg;
        document.body.appendChild(d);
    }
    if (!db || !db.auth || !db.from) {
        showFatal("Could not find your Supabase connection. Copy supabase-config.js from your MyPassport folder into this folder, then reload.");
        return;
    }

    /* Small island countries that your data uses but the world map is too coarse to draw.
       Added as tiny squares so they count as visited and can be picked. */
    (function addMicroStates() {
        var extra = [["Barbados", "BB", -59.54, 13.19], ["Curaçao", "CW", -68.99, 12.17],
                     ["Saint Kitts and Nevis", "KN", -62.78, 17.36], ["Sint Maarten", "SX", -63.07, 18.04]];
        extra.forEach(function (x) {
            if (CISO[x[0]]) return;
            var lon = x[2], lat = x[3], d = 0.3;
            WORLD.push({ n: x[0], g: { type: "Polygon", coordinates: [[[lon - d, lat - d], [lon - d, lat + d], [lon + d, lat + d], [lon + d, lat - d], [lon - d, lat - d]]] } });
            CISO[x[0]] = x[1];
        });
        CLIST = []; CLBL = null;      // rebuild the country list so the new ones are included
    })();

    try { var sw = new URLSearchParams(location.search).get("swap"); if (sw) sessionStorage.setItem("v3swap", sw); } catch (e) {}
    var ME = null;            // signed-in auth user
    var PR = null;            // profiles row
    var DEST = {};            // country_code -> destinations row
    window.V3D = { forgetDest: function (id) { Object.keys(DEST).forEach(function (k) { if (DEST[k] && DEST[k].id === id) delete DEST[k]; }); } };
    var BUCKET = "profile-photos";

    /* ---------- small helpers ---------- */
    function $id(i) { return document.getElementById(i); }
    function msg(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function errText(e) { return (e && (e.message || e.error_description || e.details)) || "Something went wrong."; }
    function codeOfName(n) { return (window.CISO && CISO[n]) || ""; }
    var NAME_BY_CODE = null;
    function nameByCode(code) {
        if (!NAME_BY_CODE) { NAME_BY_CODE = {}; Object.keys(CISO).forEach(function (n) { NAME_BY_CODE[CISO[n]] = n; }); }
        return NAME_BY_CODE[String(code || "").toUpperCase()] || null;
    }
    function ctryOfRow(d) {
        var n = nameByCode(d.country_code);
        if (!n && d.country_name) {              // fall back to the saved name
            var low = String(d.country_name).toLowerCase();
            var all = ctryList();
            for (var i = 0; i < all.length; i++) {
                if (all[i].n.toLowerCase() === low || all[i].disp.toLowerCase() === low || all[i].label.toLowerCase() === low) { n = all[i].n; break; }
            }
        }
        return n ? ctryByName(n) : null;
    }
    function ctryByLabel(label) {
        var all = ctryList();
        for (var i = 0; i < all.length; i++) if (all[i].label === label) return all[i];
        return null;
    }
    function toDate(txt) {
        if (!txt) return null;
        txt = String(txt).trim();
        var m = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
        var m2 = txt.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);     // "14 SEP 2024" (the app's own format)
        if (m2) { var mi = MONS.indexOf(m2[2].toUpperCase()); if (mi > -1) return new Date(+m2[3], mi, +m2[1]); }
        var seg = txt.split(/\s+(?:-|\u2013|\u2014|to)\s+/)[0];
        var t = Date.parse(seg);
        if (!isNaN(t)) return new Date(t);
        var y = txt.match(/(19|20)\d{2}/);
        return y ? new Date(+y[0], 0, 1) : null;
    }
    function isoDay(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function placeTime(p) { var d = toDate(p[2]); return d ? d.getTime() : 0; }
    function newST(t) {
        return { btitle: (t && t.title) || "", story: (t && t.memories) || "", blogOn: false, all: false, photos: false, itin: false, photosList: [], days: [{ stops: [] }] };
    }
    function ensureST() { cur.places.forEach(function (p) { if (!ST[key(p)]) ST[key(p)] = newST(); }); }

    /* ---------- cover colour <-> profiles.cover_color ---------- */
    function coverHex() {
        if (PROF.cover === "c" && PROF.coverCol) return PROF.coverCol;
        var c = COVERS[PROF.cover | 0] || COVERS[0];
        return c[2];
    }
    function applyCoverFromRow(hex) {
        PROF.cover = 0; PROF.coverCol = "";
        if (hex && /^#?[0-9a-f]{6}$/i.test(hex)) {
            hex = hex.charAt(0) === "#" ? hex : "#" + hex;
            var found = -1;
            COVERS.forEach(function (c, i) { if (String(c[2]).toLowerCase() === hex.toLowerCase()) found = i; });
            if (found > -1) PROF.cover = found; else { PROF.cover = "c"; PROF.coverCol = hex; }
        }
        try { applyCover(); } catch (e) {}
    }

    /* ---------- loading ---------- */
    async function signedPhoto(path) {
        if (!path) return "";
        if (/^https?:|^blob:|^data:/.test(path)) return path;
        try {
            var r = await db.storage.from(BUCKET).createSignedUrl(path, 3600);
            return (r && r.data && r.data.signedUrl) || "";
        } catch (e) { return ""; }
    }

    async function getProfile() {
        var r = await db.from("profiles").select("*").eq("id", ME.id).maybeSingle();
        if (r.error) throw r.error;
        if (r.data) return r.data;
        var ins = await db.from("profiles").insert({ id: ME.id, onboarding_completed: false }).select().maybeSingle();
        return (ins && ins.data) || { id: ME.id, onboarding_completed: false };
    }

    async function loadPlaces() {
        var uid = ME.id;
        var rs = await Promise.all([
            db.from("destinations").select("*").eq("user_id", uid).order("created_at", { ascending: true }),
            db.from("trips").select("id,destination_id,title,dates,cities,memories,itinerary,created_at").eq("user_id", uid).order("created_at", { ascending: false })
        ]);
        if (rs[0].error) throw rs[0].error;
        if (rs[1].error) throw rs[1].error;
        var dests = rs[0].data || [], trips = rs[1].data || [];
        DEST = {};
        var byId = {}, places = [], visited = [], hasTrip = {};
        dests.forEach(function (d) { byId[d.id] = d; if (d.country_code) DEST[String(d.country_code).toUpperCase()] = d; });
        trips.forEach(function (t) {
            var d = byId[t.destination_id]; if (!d) return;
            var c = ctryOfRow(d); if (!c) return;
            hasTrip[d.id] = 1;
            var city = String(t.cities || "").split(/[,;\/\n]/)[0].trim() || String(t.title || "").trim();
            var dt = toDate(t.dates) || toDate(d.visited_at);
            var pl = placeFor(c, city, dt ? fmtD(dt) : fmtD(new Date()));
            if (ST[key(pl)]) pl.uk = "#" + t.id;  /* two trips with the same name and date stay separate */
            pl.tid = t.id; pl.did = d.id; pl.itin = t.itinerary || "";
            places.push(pl);
            ST[key(pl)] = newST(t);
        });
        dests.forEach(function (d) {
            var c = ctryOfRow(d); if (!c) return;
            if (visited.indexOf(c.n) < 0) visited.push(c.n);
            if (!hasTrip[d.id]) {
                var dt = toDate(d.visited_at) || toDate(d.created_at);
                var pl = placeFor(c, "", dt ? fmtD(dt) : fmtD(new Date()));
                pl.did = d.id;
                places.push(pl);
                ST[key(pl)] = newST();
            }
        });
        places.sort(function (a, b) { return placeTime(b) - placeTime(a); });
        return { places: places, visited: visited };
    }

    async function applyProfile(row) {
        PR = row;
        PROF.name = row.display_name || "My account";
        PROF.user = row.username || "";
        PROF.nat = row.nationality || "";
        PROF.base = row.based_in || "";
        PROF.about = row.bio || "";
        PROF.pub = !!row.is_public;
        PROF.fav = ""; PROF.style = []; PROF.live = false;   // not stored in the database yet
        PROF.photo = await signedPhoto(row.avatar_url);
        applyCoverFromRow(row.cover_color);
    }

    function applyReal(data) {
        EMPTY.places = data.places; EMPTY.visited = data.visited; EMPTY.friends = []; EMPTY.feed = [];
        empty = true;
        var chk = $id("empty"); if (chk) chk.checked = true;
        applyMode();
        ensureST();
        try { var mt = $id("modetag"); if (mt) mt.textContent = ""; } catch (e) {}
        renderId();
    }

    function enterApp() {
        obEl.classList.add("out");
        setTimeout(function () { obShow(false); obEl.innerHTML = ""; obEl.classList.remove("out"); body.classList.remove("v3wait"); setOpen(true); }, 500);
    }

    async function afterAuth() {
        var row = await getProfile();
        if (row.onboarding_completed === true) {
            await applyProfile(row);
            var data = await loadPlaces();
            applyReal(data);
            addSignOut();
            enterApp();
            if (window.V3I) { V3I.start(ME); }
            if (window.V3S) { V3S.start(ME); V3S.load(data.places); }
            if (window.V3I) { V3I.load(data.places); }
            if (window.V3U) { V3U.start(ME); }
            if (window.V3M) V3M.start(ME);
            if (window.V3E) V3E.start(ME);
            if (window.V3EV) V3EV.start(ME);
            if (window.V3F) V3F.start(ME);
        } else {
            // Account exists but setup was not finished: run the "make it yours" steps.
            PR = row;
            OB.real = true; OB.email = ME.email || OB.email; OB.step = 2;
            if (row.display_name) OB.name = OB.name || row.display_name;
            if (row.username) OB.user = OB.user || row.username;
            body.classList.remove("v3wait");
            obRender();
        }
    }

    /* ---------- sign out ---------- */
    function addSignOut() {
        var b = $id("v3out");
        if (!b || b.getAttribute("data-w")) return;
        b.setAttribute("data-w", "1");
        b.addEventListener("click", async function () {
            try { await db.auth.signOut(); } catch (e) {}
            location.reload();
        });
    }
    // Fields the database does not store yet are hidden so nothing looks saved when it is not.
    function hideUnsaved() {
        var st = $id("f-style"); if (st) { st.style.display = "none"; if (st.previousElementSibling) st.previousElementSibling.style.display = "none"; }
        var fv = $id("f-fav"); if (fv) { var l = fv.closest("label"); if (l) l.style.display = "none"; }
    }
    hideUnsaved();

    /* ---------- onboarding hooks ---------- */
    function setErr(text, id) {
        var e = $id("o-err"); if (e) e.textContent = text || "";
        [].forEach.call(obEl.querySelectorAll("input"), function (i) { i.classList.remove("bad"); });
        if (id && $id(id)) { $id(id).classList.add("bad"); $id(id).focus(); }
    }
    function busy(btn, on, label) { if (!btn) return; btn.disabled = !!on; if (label) btn.textContent = label; }

    function hookSignIn() {
        var n = $id("ob-n"); if (!n) return;
        n.onclick = async function () {
            var em = $id("o-email").value.trim(), pw = $id("o-pw").value;
            OB.email = em;
            if (!/^\S+@\S+\.\S+$/.test(em)) return setErr("Enter the email you signed up with.", "o-email");
            if (!pw) return setErr("Enter your password.", "o-pw");
            busy(n, true, "Signing in...");
            try {
                var r = await db.auth.signInWithPassword({ email: em, password: pw });
                if (r.error) { busy(n, false, "Sign in"); return setErr(/confirm/i.test(r.error.message) ? "Please confirm your email first. Check your inbox." : "That email and password do not match.", "o-pw"); }
                ME = r.data.user;
                await afterAuth();
            } catch (e) { busy(n, false, "Sign in"); setErr(errText(e)); }
        };
    }

    function hookSignUp() {
        var n = $id("ob-n"); if (!n) return;
        n.onclick = async function () {
            var em = $id("o-email").value.trim(), pw = $id("o-pw").value;
            OB.email = em; OB.pw = pw;
            if (!/^\S+@\S+\.\S+$/.test(em)) return setErr("That email does not look right.", "o-email");
            if (pw.length < 8) return setErr("Use at least 8 characters.", "o-pw");
            busy(n, true, "Creating...");
            try {
                var r = await db.auth.signUp({ email: em, password: pw });
                if (r.error) { busy(n, false, "Continue"); return setErr(errText(r.error), "o-email"); }
                if (r.data && r.data.user && r.data.user.identities && r.data.user.identities.length === 0) {
                    busy(n, false, "Continue"); return setErr("That email already has an account. Go back and sign in.", "o-email");
                }
                if (r.data && r.data.session) { ME = r.data.user; await afterAuth(); }
                else {
                    // Email confirmation is on: send them to sign in after they confirm.
                    OB.step = "in"; obRender();
                    var e = $id("o-err");
                    if (e) { e.style.color = "#214a3a"; e.textContent = "Check your email and confirm your address, then sign in here."; }
                }
            } catch (e) { busy(n, false, "Continue"); setErr(errText(e)); }
        };
    }

    function hookProfileStep() {
        var n = $id("ob-n"), orig = n && n.onclick; if (!n || !orig) return;
        var back = $id("ob-b");   // the account already exists, so "Back" means sign out and start over
        if (back) back.onclick = async function () { try { await db.auth.signOut(); } catch (e) {} location.reload(); };
        n.onclick = async function () {
            var us = ($id("o-user").value || "").trim().replace(/^@/, "");
            if (/^[A-Za-z0-9_.]{3,20}$/.test(us)) {
                busy(n, true);
                try {
                    var r = await db.from("profiles").select("id").ilike("username", us).neq("id", ME.id).limit(1);
                    if (r.data && r.data.length) { busy(n, false); return setErr("That username is taken. Try another.", "o-user"); }
                } catch (e) { /* if the check is blocked, the save will report a clash */ }
                busy(n, false);
            }
            orig.call(n);
        };
        var f = $id("o-file");
        if (f) { var o = f.onchange; f.onchange = function (e) { OB.file = e.target.files && e.target.files[0]; if (o) o.call(f, e); }; }
    }

    function hookFinish() {
        var n = $id("ob-n"); if (!n) return;
        n.onclick = async function () {
            busy(n, true, "Saving...");
            try { await saveNew(); }
            catch (e) { busy(n, false, "Open my passport"); var er = $id("o-err"); if (er) er.textContent = errText(e); return; }
            obFinish("new");
            ensureST();
            addSignOut();
            if (window.V3I) V3I.start(ME);
            if (window.V3U) V3U.start(ME);
            if (window.V3S) V3S.start(ME);
            if (window.V3M) V3M.start(ME);
            if (window.V3E) V3E.start(ME);
            if (window.V3EV) V3EV.start(ME);
            if (window.V3F) V3F.start(ME);
        };
    }

    // Same format as the current site: a JPEG (max 4.5 MB) saved at <user id>/<random id>.jpg
    async function toJpegBlob(file) {
        var bmp = await createImageBitmap(file);
        var scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        var cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(bmp.width * scale)); cv.height = Math.max(1, Math.round(bmp.height * scale));
        var cx = cv.getContext("2d");
        cx.fillStyle = "#ffffff"; cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(bmp, 0, 0, cv.width, cv.height);
        var blob = null, qs = [0.9, 0.8, 0.7, 0.6];
        for (var k = 0; k < qs.length; k++) {
            blob = await new Promise(function (res) { cv.toBlob(res, "image/jpeg", qs[k]); });
            if (blob && blob.size <= 4.5 * 1024 * 1024) break;
        }
        if (!blob || blob.size > 4.5 * 1024 * 1024) throw new Error("Your profile photo is too large.");
        return blob;
    }
    async function uploadAvatar(file) {
        var blob = await toJpegBlob(file);
        var path = ME.id + "/" + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)) + ".jpg";
        var r = await db.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (r.error) throw r.error;
        return path;
    }

    /* change or remove the profile photo from the phone Edit profile screen (own row only, same storage folder as sign-up) */
    async function setAvatarPath(path) {
        var r = await db.from("profiles").update({ avatar_url: path }).eq("id", ME.id).select("id");
        if (r.error) throw r.error;
        if (!(r.data && r.data.length)) throw new Error("Nothing was changed. Please sign in again.");
        if (PR) PR.avatar_url = path;
        PROF.photo = path ? await signedPhoto(path) : "";
        try { renderId(); } catch (e) {}
        return PROF.photo;
    }
    window.V3D.changeAvatar = async function (file) { return setAvatarPath(await uploadAvatar(file)); };
    window.V3D.removeAvatar = async function () { return setAvatarPath(null); };

    async function saveNew() {
        var row = {
            id: ME.id,
            display_name: OB.name,
            username: OB.user,
            nationality: OB.nat || null,
            based_in: OB.base || null,
            cover_color: COVERS[0][2],
            onboarding_completed: true
        };
        if (OB.file) {
            try { row.avatar_url = await uploadAvatar(OB.file); }
            catch (e) { console.warn("photo upload failed", e); msg("Your photo could not be saved (" + errText(e) + "). You can add it later from your profile."); }
        }
        var r = await db.from("profiles").upsert(row).select().maybeSingle();
        if (r.error) {
            if (r.error.code === "23505" || /duplicate|unique/i.test(r.error.message || "")) throw new Error("That username is taken. Go back and choose another.");
            throw r.error;
        }
        PR = r.data || row;
        var list = OB.list || [];
        if (list.length) {
            var today = isoDay(new Date());
            var rows = [];
            list.forEach(function (x) {
                var c = ctryByName(x.n); if (!c) return;
                rows.push({ user_id: ME.id, country_name: c.disp, country_code: CISO[c.n], visited_at: x.date || today });
            });
            if (rows.length) {
                var d = await db.from("destinations").insert(rows).select();
                if (d.error) throw d.error;
                (d.data || []).forEach(function (x) { DEST[String(x.country_code).toUpperCase()] = x; });
            }
        }
    }

    /* ---------- hook the existing screens ---------- */
    var _obRender = obRender;
    obRender = function () {
        _obRender.apply(this, arguments);
        var st = OB.step;
        if (st === "in") hookSignIn();
        else if (st === 1) hookSignUp();
        else if (st === 2 && OB.real) hookProfileStep();
        else if (st === 4 && OB.real) hookFinish();
    };

    /* ---------- saving things the user does after sign-in ---------- */
    async function persistPlace(pl) {
        if (!ME || pl.did || pl._saving) return;
        pl._saving = true;
        try {
            var c = ctryByLabel(pl[1]); if (!c) throw new Error("Unknown country " + pl[1]);
            var code = CISO[c.n], dt = toDate(pl[2]) || new Date();
            var dest = DEST[code];
            if (!dest) {
                var dr = await db.from("destinations").insert({ user_id: ME.id, country_name: c.disp, country_code: code, visited_at: isoDay(dt) }).select().maybeSingle();
                if (dr.error) throw dr.error;
                dest = dr.data; DEST[code] = dest;
            }
            var city = pl[0] === pl[1] ? "" : pl[0];
            var tr = await db.from("trips").insert({ user_id: ME.id, destination_id: dest.id, title: pl[0], dates: pl[2], cities: city }).select().maybeSingle();
            if (tr.error) throw tr.error;
            pl.did = dest.id; pl.tid = tr.data && tr.data.id;
            try { if (window.V3S && V3S.offerStories) setTimeout(function () { V3S.offerStories(pl); }, 600); } catch (x) {}
        } catch (e) {
            msg("Could not save to your account: " + errText(e));
        } finally { pl._saving = false; }
    }
    function syncNewPlaces() { setTimeout(function () { cur.places.forEach(function (p) { if (!p.did) persistPlace(p); }); }, 0); }

    var asave = $id("asave"); if (asave) asave.addEventListener("click", syncNewPlaces);
    var dwent = $id("dwent"); if (dwent) dwent.addEventListener("click", syncNewPlaces);
    var _saveAdd = saveAdd; saveAdd = function () { _saveAdd.apply(this, arguments); syncNewPlaces(); };   // Enter key path

    var psave = $id("psave");
    if (psave) psave.addEventListener("click", async function () {
        if (!ME || !PR) return;
        try {
            var r = await db.from("profiles").update({
                display_name: PROF.name, username: PROF.user, nationality: PROF.nat || null,
                based_in: PROF.base || null, bio: PROF.about || null, cover_color: coverHex()
            }).eq("id", ME.id);
            if (r.error) throw r.error;
        } catch (e) { msg("Could not save your profile: " + (/duplicate|unique/i.test(errText(e)) ? "that username is taken." : errText(e))); }
    });

    // The message pill lives inside the stamp pop-up, so it was hidden whenever that was closed.
    var tz = $id("toast"); if (tz && tz.parentNode !== document.body) document.body.appendChild(tz);

    /* ---------- start: returning visitor with a saved session? ---------- */
    (async function start() {
        if (window.V3R && V3R.pending()) { V3R.show(); return; }   // opened from a password-reset email
        try {
            var s = await db.auth.getSession();
            var sess = s && s.data && s.data.session;
            if (sess && sess.user) { ME = sess.user; await afterAuth(); return; }
        } catch (e) { console.warn("session check failed", e); }
        body.classList.remove("v3wait");
    })();
    }
})();
