/* V3 session watcher: tells you when your sign-in has ended or another account signed in
   (for example in another tab of this browser), instead of things failing quietly. */
(function () {
    "use strict";
    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.auth) return;
    var startUid = null, leaving = false, shown = false, timer = null, lastCheck = 0;

    function banner(msg, btn, act) {
        if (shown) return; shown = true;
        var el = document.createElement("div");
        el.id = "v3sess";
        el.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483500;max-width:min(560px,94vw);background:#7a2f25;color:#fff;border-radius:14px;padding:12px 16px;display:flex;gap:14px;align-items:center;box-shadow:0 12px 36px rgba(0,0,0,.35);font:500 14px/1.4 Inter,system-ui,sans-serif";
        el.innerHTML = '<span style="flex:1">' + msg + '</span><button id="v3sessb" style="border:0;border-radius:999px;background:#fff;color:#7a2f25;padding:8px 14px;font:600 13px Inter,sans-serif;cursor:pointer;white-space:nowrap">' + btn + '</button>';
        document.body.appendChild(el);
        el.querySelector("#v3sessb").addEventListener("click", async function () {
            try { await act(); } catch (e) {}
        });
    }
    async function signInAgain() {
        try { await db.auth.signOut({ scope: "local" }); } catch (e) {}
        location.reload();
    }
    function ended() {
        if (leaving) return;
        banner("Your sign-in has ended, so photos and sharing will not work until you sign in again.", "Sign in again", signInAgain);
    }
    function switched() {
        if (leaving) return;
        banner("A different account just signed in somewhere else in this browser. Reload to use that account, or use a Private window for a second account.", "Reload", function () { location.reload(); });
    }

    /* is the server still happy with this sign-in? */
    async function check(force) {
        if (!startUid || leaving || shown) return;
        var now = Date.now(); if (!force && now - lastCheck < 20000) return; lastCheck = now;
        try {
            var s = await db.auth.getSession();
            var sess = s && s.data && s.data.session;
            if (!sess) return ended();
            if (sess.user && sess.user.id !== startUid) return switched();
            if (db.auth.getUser) {
                var u = await db.auth.getUser();
                if (u && u.error && (u.error.status === 401 || u.error.status === 403 || /session|jwt|not found|invalid/i.test(u.error.message || ""))) return ended();
                if (u && u.data && u.data.user && u.data.user.id !== startUid) return switched();
            }
        } catch (e) { /* offline or temporary: say nothing */ }
    }

    async function start() {
        try {
            var s = await db.auth.getSession();
            startUid = s && s.data && s.data.session && s.data.session.user && s.data.session.user.id;
        } catch (e) {}
        if (!startUid) { setTimeout(start, 2500); return; }   /* not signed in yet; try again after sign-in */
        if (db.auth.onAuthStateChange) {
            db.auth.onAuthStateChange(function (ev, sess) {
                if (leaving) return;
                if (ev === "SIGNED_OUT") ended();
                else if (sess && sess.user && sess.user.id !== startUid && (ev === "SIGNED_IN" || ev === "TOKEN_REFRESHED")) switched();
            });
        }
        timer = setInterval(function () { if (!document.hidden) check(false); }, 120000);
        document.addEventListener("visibilitychange", function () { if (!document.hidden) check(false); });
        window.addEventListener("focus", function () { check(false); });
    }

    /* signing out on purpose is not an error */
    document.addEventListener("click", function (e) {
        var t = e.target; if (t && t.closest && t.closest("#v3out, #ob-b")) leaving = true;
    }, true);

    window.V3Auth = { check: check, notice: ended };
    start();
})();
