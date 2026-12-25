/* MyPassport V3: a short passport-cover moment when the phone app opens.
   Self-contained. To remove it: delete this file and its <script> line in index.html. */
(function () {
    if (!window.matchMedia || !matchMedia("(max-width:700px)").matches) return;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    var shown = false;
    var css = document.createElement("style");
    css.textContent =
        "#v3cover{position:fixed;inset:0;z-index:300;background:#fbf9f3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;perspective:1100px;transition:opacity .35s ease}" +
        "#v3cover.gone{opacity:0;pointer-events:none}" +
        "#v3cover .cl{font:700 30px 'Playfair Display',Georgia,serif;color:#214a3a;opacity:0;animation:v3cf .35s ease .05s forwards}" +
        "#v3cover .cb{width:176px;height:246px;border-radius:6px 14px 14px 6px;background:#2d5f4a;box-shadow:inset 6px 0 0 rgba(0,0,0,.18),0 18px 36px rgba(31,42,36,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#e6cd8a;transform-origin:left center;opacity:0;animation:v3cin .45s cubic-bezier(.2,.8,.3,1) .1s forwards}" +
        "#v3cover.open .cb{animation:v3copen .6s cubic-bezier(.5,0,.3,1) forwards}" +
        "#v3cover .cb b{font:700 13px Inter,sans-serif;letter-spacing:.3em}" +
        "@keyframes v3cf{to{opacity:1}}" +
        "@keyframes v3cin{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}" +
        "@keyframes v3copen{0%{opacity:1;transform:rotateY(0)}80%{opacity:1}100%{opacity:0;transform:rotateY(-110deg)}}";
    document.head.appendChild(css);

    function play() {
        if (shown) return; shown = true;
        var el = document.createElement("div"); el.id = "v3cover";
        el.innerHTML = '<div class="cl">passport.</div><div class="cb"><svg width="54" height="54" viewBox="0 0 48 48" fill="none" stroke="#e6cd8a" stroke-width="1.8" stroke-linecap="round"><circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c7 6 7 30 0 36M24 6c-7 6-7 30 0 36"/></svg><b>PASSPORT</b></div>';
        document.body.appendChild(el);
        var done = false;
        function out() { if (done) return; done = true; el.classList.add("open"); setTimeout(function () { el.classList.add("gone"); }, 380); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 800); }
        el.addEventListener("click", out);
        setTimeout(out, 1100);
    }
    var t = setInterval(function () {
        var b = document.body;
        if (b && b.classList.contains("mob") && document.getElementById("mob") && !b.classList.contains("obw")) { clearInterval(t); play(); }
    }, 120);
    setTimeout(function () { clearInterval(t); }, 20000);
})();
