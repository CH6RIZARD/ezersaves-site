/* Session replay for ezersaves.com, Void Archive, MAREN, Impact Threads and the portfolio.
   <script async src="https://ezersaves.com/assets/ph.js" data-brand="ezer|void-archive|maren|impact-threads|portfolio"></script>
   Sends a screen recording to Void Control, and loads PostHog web analytics.
   PostHog session replay stays on except on ezersaves.com (and www.ezersaves.com).
   On recording hosts, network-timing capture is off and cross-origin iframes are recorded.
   Typed passwords, emails and phone numbers are masked. PostHog failures never block the page or Void Control. */
(function () {
  var me = document.currentScript;
  var BRAND = (me && me.getAttribute('data-brand')) || '';
  const isEzerWeb = /(^|\.)ezersaves\.com$/i.test(window.location.hostname || '');

  // Google Play install attribution for ezersaves.com. Static hrefs already carry the default
  // referrer; this rewrites them when the landing URL (or this tab) has UTM parameters.
  try { tagPlayStoreLinks(); } catch (e) {}

  // Shared quiet flags for Void Control and PostHog:
  //  - automated browsers (navigator.webdriver), unless ?ph_rec=1
  //  - ?ph_off=1 / localStorage vc_off
  var off = 0;
  try {
    var qo = /[?&]ph_off=([01])(&|#|$)/.exec(location.search);
    if (qo && qo[1] === '1') off = 1;
    if (qo) { if (off) localStorage.setItem('vc_off', '1'); else localStorage.removeItem('vc_off'); }
    if (localStorage.getItem('vc_off') === '1') off = 1;
  } catch (e) {}
  if (navigator.webdriver && !/[?&]ph_rec=1(&|#|$)/.test(location.search)) off = 1;

  var framed = 0;
  try { framed = window.top !== window ? 1 : 0; } catch (e) { framed = 1; }

  // PostHog web analytics. Session replay is off on ezersaves.com and on for every other host.
  // Top-level pages always. On recording hosts, framed pages also boot PostHog so
  // embedded iframes (Void, Hugo, and the other portfolio projects) can forward
  // replay events to the parent instead of staying blank boxes.
  // Failures stay inside this try and never stop Void Control.
  if (!off && (!framed || !isEzerWeb)) {
    try { bootPostHog(BRAND || String(location.hostname || '').replace(/^www\./, '')); } catch (e) {}
  }

  var ALLOW = { ezer: 1, 'void-archive': 1, maren: 1, 'impact-threads': 1, portfolio: 1 };
  if (!ALLOW[BRAND] || window.__vcReplay) return;
  // Inside a same-site iframe (the portfolio's Hugo dorm): the parent page records it, so stay quiet here.
  // Recording here too shared the tab's session id and overwrote the visitor's real page with the iframe.
  try { if (window.top !== window && window.top.location.host) return; } catch (e) {}
  // No recording at all, nothing loaded and nothing sent:
  //  - automated browsers (navigator.webdriver: Playwright, Puppeteer, Selenium). Test loops on our own machines opened
  //    the live sites every minute and filled the 160-session store. ?ph_rec=1 on the page URL records that page anyway
  //    (for testing the recorder itself).
  //  - a browser that opened any page of this site with ?ph_off=1 once (a plain flag kept by this site in this browser
  //    only; ?ph_off=0 clears it).
  if (off) return;
  window.__vcReplay = 1;
  var RRWEB = 'https://cdn.jsdelivr.net/npm/rrweb@2.4.0/umd/rrweb.js';
  // Our own sites. A page of ours shown inside another of ours (a project inside the portfolio) records into the
  // top page's session, so the replay shows the project instead of a blank box. Anyone else embedding us gets nothing.
  var OURS = /^https:\/\/((www\.)?(chiagozie\.tech|ezersaves\.com|live-maren\.com|impact-threads\.com)|void-app-d35c\.pages\.dev|[a-z0-9-]+\.daniel4chigs\.workers\.dev)$/;
  function loadRrweb(cb) {
    if (window.rrweb && window.rrweb.record) return cb();
    var s = document.createElement('script');
    s.async = true; s.src = RRWEB; s.onload = cb;
    document.head.appendChild(s);
  }
  if (window.top !== window) {
    // Cross-origin frame. Say hello to the top page; if it is ours and recording, it answers 'snap' and we pass every
    // event up to it (rrweb posts them to window.parent). No answer in 10 s: record on our own as a normal visit.
    var mode = '';
    addEventListener('message', function (e) {
      if (!e.data || e.data.vcReplay !== 'snap' || e.source !== window.top || !OURS.test(e.origin)) return;
      if (mode === 'child') { try { window.rrweb.record.takeFullSnapshot(true); } catch (er) {} return; }
      if (mode) return;
      mode = 'child';
      loadRrweb(function () {
        window.rrweb.record({
          recordCrossOriginIframes: true,
          maskAllInputs: true,
          maskInputOptions: { password: true, email: true, tel: true },
          blockSelector: '[data-replay-block]',
          recordCanvas: true,
          sampling: { mousemove: 80, mouseInteraction: true, scroll: 150, input: 'last', canvas: 1 },
          dataURLOptions: { type: 'image/webp', quality: 0.5 }
        });
      });
    });
    // The top page may still be loading its own recorder: keep saying hello until it answers.
    var tries = 0;
    loadRrweb(function hello() {
      if (mode) return;
      if (++tries > 10) { mode = 'own'; return start(); }
      try { window.top.postMessage({ vcReplay: 'hello' }, '*'); } catch (e) {}
      setTimeout(hello, 1000);
    });
    return;
  }
  start();
  function start() {
  var KEY = 'vc_replay_pub_2026';
  var id = '';
  try { id = sessionStorage.getItem('vc_rid') || ''; } catch (e) {}
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    try { sessionStorage.setItem('vc_rid', id); } catch (e) {}
  }
  var host = 'https://vf-5703b66ba4.impact-threads.com';
  // screen.width, not innerWidth: a phone reports a 980 px layout viewport until the page's viewport tag is parsed, and
  // ph.js often runs before that, so phone visits were filed (and sized in the player) as desktop.
  var form = (Math.min(screen.width || 1e4, window.innerWidth || 1e4)) < 900 ? 'phone' : 'desktop';
  var buf = [], sending = false, holdUntil = 0;
  // "This is my device": the owner opens any page of a site with ?ph_dev=1 once, and his visits from this browser are
  // filed under Developer & testing instead of Real users; ?ph_dev=0 clears it. A plain flag kept by this site in this
  // browser only (no id, not shared between sites). Automated browsers say so themselves (navigator.webdriver).
  var dev = 0, wd = navigator.webdriver ? 1 : 0;
  try {
    var q = /[?&]ph_dev=([01])(&|#|$)/.exec(location.search);
    if (q) {
      document.cookie = 'vc_dev=' + (q[1] === '1' ? '1; Max-Age=31536000' : '; Max-Age=0') + '; Path=/; SameSite=Lax';
      if (q[1] === '1') localStorage.setItem('vc_dev', '1'); else localStorage.removeItem('vc_dev');
    }
  } catch (e) {}
  try { dev = /(?:^|; )vc_dev=1/.test(document.cookie) ? 1 : 0; } catch (e) {}
  try { if (localStorage.getItem('vc_dev') === '1') dev = 1; } catch (e) {}

  function bodyFor(batch) {
    return JSON.stringify({ key: KEY, brand: BRAND, id: id, platform: 'web', form: form, url: location.href, dev: dev, wd: wd, events: batch });
  }
  // Take events off the queue up to ~900 KB (always at least one). The collector keeps at most 400 events per post.
  function take(limit) {
    var batch = [], size = 0;
    while (buf.length && batch.length < 300) {
      var n = JSON.stringify(buf[0]).length;
      if (batch.length && size + n > limit) break;
      batch.push(buf.shift()); size += n;
    }
    return batch;
  }
  // Browsers reject keepalive fetches over 64 KB, which silently stalled every page with a big snapshot.
  // Normal sends use a plain fetch (the keepalive quota is shared and runs out); unload uses sendBeacon.
  // The collector allows 90 posts a minute per visitor. Sending 40 events at a time on every emit burned that
  // in seconds on style-heavy pages (Void Archive's react-native-web adds hundreds of CSS rules at load), and every
  // retry after a 429 counted too, so nothing was stored. Bigger batches, and a pause after a refusal.
  function send() {
    if (!buf.length || sending || Date.now() < holdUntil) return;
    var batch = take(900000), body = bodyFor(batch);
    sending = true;
    // A post that never answers (a stalled tunnel) must not hold every later send: give up after 45 s and retry.
    var ac = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ac) ac.abort(); }, 45000);
    fetch(host + '/api/replay-in', {
      method: 'POST', mode: 'cors', signal: ac ? ac.signal : undefined,
      headers: { 'content-type': 'application/json' }, body: body
    }).then(function (r) {
      clearTimeout(t);
      if (r.status === 429) holdUntil = Date.now() + 30000;
      if (r.status >= 500 || r.status === 429) buf = batch.concat(buf);
    }, function () { clearTimeout(t); buf = batch.concat(buf); holdUntil = Date.now() + 5000; })
      .then(function () { sending = false; });
  }
  // Page is going away (next product, cart, tab closed): beacon out what is left in small pieces.
  function flush() {
    var beacon = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    while (buf.length) {
      var batch = take(55000), body = bodyFor(batch);
      var ok = false;
      if (beacon && body.length < 60000) { try { ok = beacon(host + '/api/replay-in', new Blob([body], { type: 'text/plain' })); } catch (e) {} }
      if (!ok) { try { fetch(host + '/api/replay-in', { method: 'POST', mode: 'cors', headers: { 'content-type': 'application/json' }, body: body }); } catch (e) {} }
    }
  }

  function boot() {
    if (!window.rrweb || !window.rrweb.record) return;
    // Our pages inside cross-origin frames (portfolio projects) say hello; answer once we record, and again after
    // every full snapshot of ours, which rebuilds their frame empty, so they resend theirs.
    var kids = [], recording = false;
    function snap(w) { try { w.postMessage({ vcReplay: 'snap' }, '*'); } catch (e) {} }
    addEventListener('message', function (e) {
      if (!e.data || e.data.vcReplay !== 'hello' || !e.source || !OURS.test(e.origin)) return;
      if (kids.indexOf(e.source) < 0) kids.push(e.source);
      if (recording) snap(e.source);
    });
    // Animations that only move things (the portfolio's dove, Hugo's rope, every frame) arrive 60 times a second and
    // filled a visit's 14 MB quota in about a minute, after which nothing more was stored. Fold attribute-only changes
    // into one event per 100 ms: the replay still moves, at a tenth of the size.
    var held = null, heldIds = {};
    function release() { if (held) { buf.push(held); held = null; heldIds = {}; } }
    function fold(ev) {
      var at = ev.data.attributes;
      for (var i = 0; i < at.length; i++) {
        var o = heldIds[at[i].id]; if (!o) continue;
        for (var k in at[i].attributes) {
          var a = o.attributes[k], b = at[i].attributes[k];
          if (a && b && (typeof a === 'object') !== (typeof b === 'object')) return false;
        }
      }
      for (var j = 0; j < at.length; j++) {
        var h = heldIds[at[j].id];
        if (!h) { held.data.attributes.push(at[j]); heldIds[at[j].id] = at[j]; continue; }
        for (var key in at[j].attributes) {
          var x = h.attributes[key], y = at[j].attributes[key];
          if (x && y && typeof x === 'object') { for (var p in y) x[p] = y[p]; } else h.attributes[key] = y;
        }
      }
      held.timestamp = ev.timestamp;
      return true;
    }
    function attrOnly(ev) {
      var d = ev.data;
      return ev.type === 3 && d.source === 0 && !d.isAttachIframe && !d.adds.length && !d.removes.length && !d.texts.length;
    }
    window.rrweb.record({
      recordCrossOriginIframes: true,
      emit: function (event) {
        if (attrOnly(event)) {
          if (held && fold(event)) return;
          release();
          held = event;
          for (var n = 0; n < event.data.attributes.length; n++) heldIds[event.data.attributes[n].id] = event.data.attributes[n];
          setTimeout(release, 100);
          return;
        }
        release();
        buf.push(event);
        if (event.type === 2) {
          kids = kids.filter(function (w) { return !w.closed; });
          setTimeout(function () { kids.forEach(snap); }, 0);
        }
        if (event.type === 2 || buf.length >= 300) send();
      },
      maskAllInputs: true,
      maskInputOptions: { password: true, email: true, tel: true },
      checkoutEveryNms: 60000,
      blockSelector: '[data-replay-block], #scion-hud',
      recordCanvas: true,
      sampling: { mousemove: 80, mouseInteraction: true, scroll: 150, input: 'last', canvas: 1 },
      dataURLOptions: { type: 'image/webp', quality: 0.5 }
    });
    recording = true;
    setInterval(send, 2000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
    window.addEventListener('pagehide', flush);
    // Back/forward restores a page from the browser's cache without reloading it: record it afresh, or the replay
    // keeps showing the page the visitor left and applies this page's changes to it.
    window.addEventListener('pageshow', function (e) { if (e.persisted) { try { window.rrweb.record.takeFullSnapshot(true); } catch (er) {} } });
  }

  fetch('https://chiagozie.tech/vf-5703b66ba4/current.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.url) host = String(j.url).replace(/\/$/, ''); })
    .catch(function () {})
    .then(function () { loadRrweb(boot); });
  }

  function tagPlayStoreLinks() {
    var host = String(location.hostname || '').replace(/^www\./, '');
    if (host !== 'ezersaves.com' && host !== 'localhost' && host !== '127.0.0.1') return;
    var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    var DEFAULTS = { utm_source: 'website', utm_medium: 'referral', utm_campaign: 'ezersaves_site' };
    var STORE = 'ezer_play_utm';
    var PLAY = 'play.google.com/store/apps/details';
    var APP = 'id=com.ezersaves.app';

    function readUtms(search) {
      var out = {}, q = String(search || '').replace(/^\?/, '').split('&');
      for (var i = 0; i < q.length; i++) {
        if (!q[i]) continue;
        var pair = q[i].split('=');
        var k = decodeURIComponent((pair[0] || '').replace(/\+/g, ' '));
        if (KEYS.indexOf(k) < 0 || pair.length < 2) continue;
        var v = decodeURIComponent((pair.slice(1).join('=') || '').replace(/\+/g, ' '));
        if (v) out[k] = v;
      }
      return out;
    }

    var incoming = readUtms(location.search);
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem(STORE) || '{}') || {}; } catch (e) { stored = {}; }
    var merged = {}, hasIncoming = 0, hasStored = 0, k;
    for (var i = 0; i < KEYS.length; i++) {
      k = KEYS[i];
      if (incoming[k]) { merged[k] = incoming[k]; hasIncoming = 1; }
      else if (stored[k]) { merged[k] = stored[k]; hasStored = 1; }
    }
    if (hasIncoming) { try { sessionStorage.setItem(STORE, JSON.stringify(merged)); } catch (e) {} }

    var chosen = (hasIncoming || hasStored) ? merged : DEFAULTS;
    var parts = [];
    if (!chosen.utm_source) chosen.utm_source = DEFAULTS.utm_source;
    if (!chosen.utm_medium) chosen.utm_medium = DEFAULTS.utm_medium;
    if (!chosen.utm_campaign) chosen.utm_campaign = DEFAULTS.utm_campaign;
    for (var j = 0; j < KEYS.length; j++) {
      k = KEYS[j];
      if (chosen[k]) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(chosen[k]));
    }
    var referrer = parts.join('&');

    function apply(a) {
      if (!a || !a.getAttribute) return;
      var href = a.getAttribute('href') || '';
      if (href.indexOf(PLAY) < 0 || href.indexOf(APP) < 0) return;
      try {
        var u = new URL(href, location.href);
        u.searchParams.set('referrer', referrer);
        a.setAttribute('href', u.toString());
      } catch (e) {}
    }
    function applyAll() {
      var links = document.querySelectorAll('a[href*="play.google.com/store/apps/details"]');
      for (var n = 0; n < links.length; n++) apply(links[n]);
    }
    applyAll();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyAll);
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t.tagName !== 'A') t = t.parentNode;
      apply(t);
    }, true);
  }

  function bootPostHog(brand) {
    if (window.__phWeb) return;
    window.__phWeb = 1;
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    if (!window.posthog || typeof window.posthog.init !== 'function') return;
    var phConfig = {
      api_host: 'https://us.i.posthog.com',
      ui_host: 'https://us.posthog.com',
      defaults: '2026-08-30',
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      rageclick: true,
      disable_session_recording: isEzerWeb ? true : false,
      save_campaign_params: true,
      save_referrer: true,
      persistence: 'localStorage+cookie',
      loaded: function (ph) {
        try { ph.register({ brand: brand, surface: 'web' }); } catch (e) {}
        // ezersaves.com keeps pageview/click analytics only. Do not start PostHog replay there.
        if (isEzerWeb) {
          try { if (typeof ph.stopSessionRecording === 'function') ph.stopSessionRecording(); } catch (e) {}
          return;
        }
      }
    };
    if (!isEzerWeb) {
      // Network timing currently makes up most of each website replay payload.
      phConfig.capture_performance = false;
      phConfig.session_recording = {
        maskAllInputs: false,
        maskInputOptions: { password: true, email: true, tel: true },
        recordCrossOriginIframes: true
      };
    }
    window.posthog.init('phc_A7keyeV3t4ZZk6zUJHpkh9rNtpAzzb3mqi3fVWaEAdgE', phConfig);
    try { window.posthog.register({ brand: brand, surface: 'web' }); } catch (e) {}
  }

})();
