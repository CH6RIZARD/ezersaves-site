/* Session replay for ezersaves.com, Void Archive, MAREN and Impact Threads.
   <script async src="https://ezersaves.com/assets/ph.js" data-brand="ezer|void-archive|maren|impact-threads"></script>
   Sends a screen recording to Void Control. Typed passwords, emails and phone numbers are masked. */
(function () {
  var me = document.currentScript;
  var BRAND = (me && me.getAttribute('data-brand')) || '';
  var ALLOW = { ezer: 1, 'void-archive': 1, maren: 1, 'impact-threads': 1, portfolio: 1 };
  if (!ALLOW[BRAND] || window.__vcReplay) return;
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
  var buf = [], sending = false;

  function bodyFor(batch) {
    return JSON.stringify({ key: KEY, brand: BRAND, id: id, platform: 'web', form: form, url: location.href, events: batch });
  }
  function send() {
    if (!buf.length || sending) return;
    var batch = buf.splice(0, 20);
    var body = bodyFor(batch);
    if (body.length > 1400000 && batch.length > 1) {
      buf = batch.slice(1).concat(buf);
      batch = [batch[0]];
      body = bodyFor(batch);
    }
    sending = true;
    fetch(host + '/api/replay-in', {
      method: 'POST', mode: 'cors', keepalive: true,
      headers: { 'content-type': 'application/json' }, body: body
    }).catch(function () { buf = batch.concat(buf); }).then(function () { sending = false; });
  }

  function boot() {
    if (!window.rrweb || !window.rrweb.record) return;
    window.rrweb.record({
      emit: function (event) { buf.push(event); if (buf.length >= 25) send(); },
      maskAllInputs: true,
      maskInputOptions: { password: true, email: true, tel: true },
      sampling: { mousemove: 80, mouseInteraction: true, scroll: 150, input: 'last' },
      checkoutEveryNms: 20000,
      blockSelector: '[data-replay-block]'
    });
    setInterval(send, 3000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) send(); });
    window.addEventListener('pagehide', send);
  }

  fetch('https://ch6rizard.github.io/vf-5703b66ba4/current.json', { cache: 'no-store' })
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
