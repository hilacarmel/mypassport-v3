/* MyPassport V3: Forgot password.
   Uses Supabase's own reset email (auth.resetPasswordForEmail) and updateUser to save the new password.
   No database changes. The sign-in and sign-up code is not touched. */
(function () {
    var MP = window.MP; if (!MP) return;
    var db = (typeof passportDB !== "undefined") ? passportDB : window.passportDB;
    if (!db || !db.auth) return;
    with (MP) {

    var pending = false, shownNew = false, sending = false, saving = false;
    try { if (/type=recovery/.test(location.hash || "")) pending = true; } catch (e) {}
    if (db.auth.onAuthStateChange) {
        db.auth.onAuthStateChange(function (ev) {
            if (ev === "PASSWORD_RECOVERY") { pending = true; setTimeout(showNew, 0); }
        });
    }

    function $id(i) { return document.getElementById(i); }
    function toast(t) { try { showToast(t); } catch (e) { console.log(t); } }
    function setErr(t, ok) { var e = $id("o-err"); if (e) { e.style.color = ok ? "#214a3a" : ""; e.textContent = t || ""; } }
    function bad(id) { [].forEach.call(obEl.querySelectorAll("input"), function (i) { i.classList.remove("bad"); }); if (id && $id(id)) { $id(id).classList.add("bad"); $id(id).focus(); } }

    var css = document.createElement("style");
    css.textContent =
        ".v3forgot{display:inline-flex;align-items:center;min-height:44px;margin-top:2px;padding:0;border:0;background:none;font:700 13px Inter,sans-serif;color:#214a3a;text-decoration:underline;cursor:pointer}" +
        ".ob .rpw{position:relative;display:block}.ob .rpw input{padding-right:64px}" +
        ".ob .rtg{position:absolute;right:2px;bottom:2px;height:44px;padding:0 12px;border:0;background:none;font:700 12px Inter,sans-serif;color:#214a3a;cursor:pointer}" +
        ".ob .rok{margin-top:14px;padding:12px 14px;border:1px solid #e6d9a8;border-radius:12px;background:#fbf4dc;font:400 13px/1.45 Inter,sans-serif;color:#5c4a1c}";
    document.head.appendChild(css);

    function pwField(id, label, ph) {
        return '<label>' + label + '<span class="rpw"><input id="' + id + '" type="password" autocomplete="new-password" placeholder="' + ph + '"><button type="button" class="rtg" data-for="' + id + '" aria-label="Show or hide password">Show</button></span></label>';
    }
    function wireToggles() {
        [].forEach.call(obEl.querySelectorAll(".rtg"), function (b) {
            b.onclick = function () { var i = $id(b.getAttribute("data-for")); var on = i.type === "password"; i.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; };
        });
    }

    /* ---------- screen 1: ask for the email ---------- */
    function showForgot(prefill) {
        obShow(true, true);
        obEl.innerHTML = '<div class="obcard"><button class="obback" id="ob-b">&#8249; Back</button><h2>Reset your password</h2><div class="sub">Enter your email and we will send you a link to choose a new password.</div>' +
            '<label>EMAIL<input id="o-email" type="email" autocomplete="off" placeholder="you@example.com" value="' + esc(prefill || "") + '"></label>' +
            '<div class="oberr" id="o-err"></div><div class="obrow"><button class="obp" id="ob-n">Send reset link</button></div></div>';
        $id("ob-b").onclick = function () { OB.step = "in"; obRender(); };
        var em = $id("o-email"); em.focus();
        em.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $id("ob-n").click(); } });
        $id("ob-n").onclick = async function () {
            var v = em.value.trim(); OB.email = v;
            if (!/^\S+@\S+\.\S+$/.test(v)) { setErr("That email does not look right."); return bad("o-email"); }
            if (sending) return; sending = true;
            var n = $id("ob-n"); n.disabled = true; n.textContent = "Sending...";
            try {
                var redirect = location.origin + location.pathname;
                var r = await db.auth.resetPasswordForEmail(v, { redirectTo: redirect });
                if (r && r.error && /rate|too many|seconds/i.test(r.error.message || "")) {
                    setErr("Too many requests. Please wait a minute and try again.");
                    n.disabled = false; n.textContent = "Send reset link"; sending = false; return;
                }
                /* the same message whether or not the email has an account */
                var box = obEl.querySelector(".obcard");
                box.innerHTML = '<button class="obback" id="ob-b">&#8249; Back to sign in</button><h2>Check your email</h2><div class="sub">If that email has an account, we sent a link to choose a new password. It can take a minute to arrive. Check your spam folder too.</div>' +
                    '<div class="obrow"><button class="obp" id="ob-n">Back to sign in</button></div>';
                $id("ob-b").onclick = $id("ob-n").onclick = function () { OB.step = "in"; obRender(); };
            } catch (e) {
                setErr("Could not send right now. Check your connection and try again.");
                n.disabled = false; n.textContent = "Send reset link";
            }
            sending = false;
        };
    }

    /* ---------- screen 2: the link from the email opens this ---------- */
    function showNew() {
        if (shownNew) return; shownNew = true;
        document.body.classList.remove("v3wait");
        obShow(true, true);
        obEl.innerHTML = '<div class="obcard"><h2>Choose a new password</h2><div class="sub">Use at least 8 characters.</div>' +
            pwField("o-np", "NEW PASSWORD", "At least 8 characters") + pwField("o-np2", "CONFIRM PASSWORD", "Type it again") +
            '<div class="oberr" id="o-err"></div><div class="obrow"><button class="obp" id="ob-n">Save password</button></div></div>';
        wireToggles();
        $id("o-np").focus();
        [].forEach.call(obEl.querySelectorAll("input"), function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $id("ob-n").click(); } }); });
        $id("ob-n").onclick = async function () {
            var a = $id("o-np").value, b = $id("o-np2").value;
            if (a.length < 8) { setErr("Use at least 8 characters."); return bad("o-np"); }
            if (a !== b) { setErr("The two passwords do not match."); return bad("o-np2"); }
            if (saving) return; saving = true;
            var n = $id("ob-n"); n.disabled = true; n.textContent = "Saving...";
            try {
                var r = await db.auth.updateUser({ password: a });
                if (r && r.error) throw r.error;
                setErr("Password saved. Opening your passport...", true);
                try { history.replaceState(null, "", location.pathname); } catch (e) {}
                setTimeout(function () { location.reload(); }, 700);
            } catch (e) {
                var m = (e && e.message) || "";
                setErr(/same|different/i.test(m) ? "Choose a password you have not used before." : (/session|expired|invalid|jwt/i.test(m) ? "This link has expired. Go back to sign in and request a new one." : "Could not save the password. Please try again."));
                n.disabled = false; n.textContent = "Save password"; saving = false;
            }
        };
    }

    /* ---------- "Forgot password?" on the sign-in screen ---------- */
    var _r = obRender;
    obRender = function () {
        _r.apply(this, arguments);
        try {
            if (OB.step === "in" && $id("o-pw") && !$id("o-forgot")) {
                var lab = $id("o-pw").closest("label"), b = document.createElement("button");
                b.type = "button"; b.id = "o-forgot"; b.className = "v3forgot"; b.textContent = "Forgot password?";
                b.onclick = function () { showForgot(($id("o-email") || {}).value || OB.email || ""); };
                lab.parentNode.insertBefore(b, lab.nextSibling);
            }
        } catch (e) { console.warn(e); }
    };

    window.V3R = { pending: function () { return pending; }, show: showNew };
    }
})();
