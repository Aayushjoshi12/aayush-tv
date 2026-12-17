/* v7 direct-open deep links (17 Dec 2026).
   Additive only: reads ?title= / ?channel= / ?guid= / ?feed= /
   ?mh=&ma= params and invokes each page's EXISTING handler
   (openMoviesMod / playChannel / Watch button / openFeed /
   episode card / stream Watch). No new player, search, endpoint
   or playback logic. Fails silently to the section view. */
(function () {
  "use strict";
  var q;
  try { q = new URLSearchParams(location.search); } catch (e) { return; }
  var page = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  function norm(s) {
    return String(s == null ? "" : s).toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }
  function poll(fn, ms, max) {
    var n = 0;
    (function tick() {
      var done = false;
      try { done = !!fn(); } catch (e) { done = true; }
      if (done || ++n > (max || 60)) return;
      setTimeout(tick, ms || 400);
    })();
  }
  function cap(v, n) { return String(v || "").slice(0, n || 160); }
  function escSel(v) {
    return window.CSS && CSS.escape ? CSS.escape(v)
      : String(v).replace(/["\\]/g, "\\$&");
  }

  if (page === "movies") {
    var title = cap(q.get("title"));
    if (!title) return;
    poll(function () {
      if (typeof window.openMoviesMod !== "function") return false;
      window.openMoviesMod({
        title: title,
        year: cap(q.get("year"), 8),
        poster: cap(q.get("poster"), 500) || null,
        series: q.get("type") === "series"
      });
      /* Same direct-open pattern as the Movies hero Play button:
         detail + player/server sheet, not detail alone. */
      if (typeof window.watchTitle === "function") window.watchTitle();
      return true;
    });
    return;
  }

  if (page === "channels") {
    var cid = cap(q.get("channel"), 40), cname = cap(q.get("name"));
    if (!cid && !cname) return;
    var ctries = 0;
    poll(function () {
      ctries++;
      var card = cid && document.querySelector('.card[data-id="' + escSel(cid) + '"]');
      if (card) { card.scrollIntoView({ block: "center" }); card.click(); return true; }
      /* Wait for the channel entry to load (progressive merges)
         before calling playChannel, so premium/indie entries
         carry their source data. allChannels is a lexical global. */
      try {
        var entry = (typeof allChannels !== "undefined" && allChannels || [])
          .filter(function (c) { return String(c.id) === String(cid); })[0];
        if (entry && typeof window.playChannel === "function") {
          window.playChannel(entry.id, entry.name);
          return true;
        }
      } catch (e) {}
      if (ctries > 50 && cid && typeof window.playChannel === "function") {
        window.playChannel(cid, cname || "Channel");
        return true;
      }
      if (cname) {
        var cards = document.querySelectorAll(".card[data-name]");
        if (norm(cname)) for (var i = 0; i < cards.length; i++)
          if (norm(cards[i].getAttribute("data-name")) === norm(cname)) { cards[i].click(); return true; }
      }
      return false;
    });
    return;
  }

  if (page === "entertainment") {
    var guid = cap(q.get("guid"), 80), show = cap(q.get("show"));
    if (!guid && !show) return;
    var tries = 0;
    poll(function () {
      tries++;
      var card = guid && document.querySelector('.card[data-guid="' + escSel(guid) + '"]');
      if (!card && show) {
        var cards = document.querySelectorAll(".card[data-guid] .show");
        if (norm(show)) for (var i = 0; i < cards.length; i++)
          if (norm(cards[i].textContent) === norm(show)) { card = cards[i].closest(".card"); break; }
      }
      if (card) {
        var watch = card.querySelector(".watch:not([disabled])");
        if (watch) { card.scrollIntoView({ block: "center" }); watch.click(); return true; }
        /* Playability still checking: wait, then open the show page
           for that exact episode rather than doing nothing. */
        if (tries > 45) { card.scrollIntoView({ block: "center" }); card.click(); return true; }
        return false;
      }
      if (tries > 25 && show) {
        var input = document.getElementById("search");
        if (input && input.value !== show) {
          input.value = show;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      return false;
    }, 400, 70);
    return;
  }

  if (page === "biggboss") {
    var feed = cap(q.get("feed"), 40);
    if (!feed) return;
    poll(function () {
      var card = document.querySelector('.bb-card[data-key="' + escSel(feed) + '"]');
      if (card) { card.click(); return true; }
      if (typeof window.openFeed === "function") { window.openFeed(feed); return true; }
      return false;
    });
    return;
  }

  if (page === "india") {
    var ep = cap(q.get("title"));
    if (!ep) return;
    poll(function () {
      if (!norm(ep)) return true; /* non-Latin title: never guess first card */
      var names = document.querySelectorAll(".bb-card .name"), best = null;
      for (var i = 0; i < names.length; i++) {
        if (norm(names[i].textContent) === norm(ep)) { best = names[i]; break; }
        if (!best && norm(names[i].textContent).indexOf(norm(ep)) !== -1) best = names[i];
      }
      if (!best) return false;
      var card = best.closest(".bb-card");
      card.scrollIntoView({ block: "center" });
      card.click();
      return true;
    });
    return;
  }

  if (page === "scoreboard") {
    var mh = cap(q.get("mh"), 80), ma = cap(q.get("ma"), 80), ml = cap(q.get("ml"), 80);
    if (!mh || !ma || q.get("game")) return;
    var frame = document.querySelector(".rd-streams-frame, #liveStreams iframe");
    if (frame) {
      var src = "streams.html?embed=1&mh=" + encodeURIComponent(mh) +
                "&ma=" + encodeURIComponent(ma) +
                (ml ? "&ml=" + encodeURIComponent(ml) : "");
      if (frame.getAttribute("src") !== src) frame.src = src;
    }
    setTimeout(function () {
      var sec = document.getElementById("liveStreams");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 600);
    return;
  }

  if (page === "streams") {
    var sh = cap(q.get("mh"), 80), sa = cap(q.get("ma"), 80);
    if (!sh || !sa) return;
    if (!norm(sh) || !norm(sa)) return;
    var searched = false, opened = false;
    poll(function () {
      if (opened) return true;
      var input = document.getElementById("streamSearch");
      if (input && !searched) {
        searched = true;
        input.value = sh + " " + sa; /* never "vs": search matches every word */
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      var cards = document.querySelectorAll("#streamsGames .game, .game");
      for (var i = 0; i < cards.length; i++) {
        var teams = cards[i].querySelectorAll(".g-team");
        if (teams.length < 2) continue;
        var t0 = norm(teams[0].textContent), t1 = norm(teams[1].textContent);
        var hit = (t0 === norm(sh) && t1 === norm(sa)) ||
                  (t0 === norm(sa) && t1 === norm(sh)) ||
                  (t0.indexOf(norm(sh)) !== -1 && t1.indexOf(norm(sa)) !== -1) ||
                  (t0.indexOf(norm(sa)) !== -1 && t1.indexOf(norm(sh)) !== -1);
        if (!hit) continue;
        var watch = cards[i].querySelector("a.watch-inline");
        cards[i].scrollIntoView({ behavior: "smooth", block: "center" });
        cards[i].style.outline = "2px solid #ff5252";
        cards[i].style.outlineOffset = "2px";
        if (watch) {
          opened = true;
          /* Open that match's player directly, in place (the tap on
             the homepage was the intent; a new tab would be popup-
             blocked after the async load). The page's own delegated
             handler still stores fresh sources before navigating. */
          setTimeout(function () {
            try { watch.removeAttribute("target"); watch.click(); } catch (e) {}
          }, 700);
          return true;
        }
        return true; /* exact card shown + highlighted, no watch link yet */
      }
      return false;
    }, 500, 90);
    return;
  }
})();
