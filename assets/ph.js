/* Session replay for ezersaves.com, Void Archive, MAREN and Impact Threads.
   <script async src="https://ezersaves.com/assets/ph.js" data-brand="ezer|void-archive|maren|impact-threads"></script>
   Sends a screen recording to Void Control. Typed passwords, emails and phone numbers are masked. */
(function () {
  var me = document.currentScript;
  var BRAND = (me && me.getAttribute('data-brand')) || '';
  var ALLOW = { ezer: 1, 'void-archive': 1, maren: 1, 'impact-threads': 1, portfolio: 1 };
  if (!ALLOW[BRAND] || window.__vcReplay) return;
  // Inside a same-site iframe (the portfolio's Hugo dorm): the parent page records it, so stay quiet here.
  // Recording here too shared the tab's session id and overwrote the visitor's real page with the iframe.
  try { if (window.top !== window && window.top.location.host) return; } catch (e) {}
  window.__vcReplay = 1;
  var KEY = 'vc_replay_pub_2026';
  var id = '';
  try { id = sessionStorage.getItem('vc_rid') || ''; } catch (e) {}
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    try { sessionStorage.setItem('vc_rid', id); } catch (e) {}
  }
  var host = 'https://vf-5703b66ba4.impact-threads.com';
  var form = (window.innerWidth || 1200) < 900 ? 'phone' : 'desktop';
  var buf = [], sending = false, holdUntil = 0;

  function bodyFor(batch) {
    return JSON.stringify({ key: KEY, brand: BRAND, id: id, platform: 'web', form: form, url: location.href, events: batch });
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
    fetch(host + '/api/replay-in', {
      method: 'POST', mode: 'cors',
      headers: { 'content-type': 'application/json' }, body: body
    }).then(function (r) {
      if (r.status === 429) holdUntil = Date.now() + 30000;
      if (r.status >= 500 || r.status === 429) buf = batch.concat(buf);
    }, function () { buf = batch.concat(buf); holdUntil = Date.now() + 5000; })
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
    window.rrweb.record({
      emit: function (event) { buf.push(event); if (event.type === 2 || buf.length >= 300) send(); },
      maskAllInputs: true,
      maskInputOptions: { password: true, email: true, tel: true },
      checkoutEveryNms: 20000,
      blockSelector: '[data-replay-block]',
      recordCanvas: true,
      sampling: { mousemove: 80, mouseInteraction: true, scroll: 150, input: 'last', canvas: 1 },
      dataURLOptions: { type: 'image/webp', quality: 0.5 }
    });
    setInterval(send, 2000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
    window.addEventListener('pagehide', flush);
  }

  fetch('https://chiagozie.tech/vf-5703b66ba4/current.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.url) host = String(j.url).replace(/\/$/, ''); })
    .catch(function () {})
    .then(function () {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://cdn.jsdelivr.net/npm/rrweb@2.4.0/umd/rrweb.js';
      s.onload = boot;
      document.head.appendChild(s);
    });
})();
