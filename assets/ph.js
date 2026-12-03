/* PostHog session replay + conversion events, shared by ezersaves.com, Void Archive web and shop.impact-threads.com.
   Load with: <script async src="https://ezersaves.com/assets/ph.js" data-brand="ezer|void-archive|impact-threads"></script>
   Inert until KEY holds the real project key (phc_...). The project key is public by design; never put a personal key (phx_) here. */
(function () {
  var KEY = 'PH_PROJECT_KEY_PLACEHOLDER';
  var HOST = 'https://us.i.posthog.com';
  var me = document.currentScript;
  var BRAND = (me && me.getAttribute('data-brand')) || 'unknown';
  if (!/^phc_[A-Za-z0-9]{20,}$/.test(KEY) || window.__phBrand) return;
  window.__phBrand = BRAND;

  var q = [], ready = false, ph = null;
  function cap(ev, props) { if (ready) ph.capture(ev, props || {}); else q.push([ev, props || {}]); }
  window.phConvert = cap;   // pages can report their own conversions, e.g. phConvert('signup')

  var utm = {}, sp = new URLSearchParams(location.search);
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ttclid'].forEach(function (k) { var v = sp.get(k); if (v) utm[k] = v; });

  var s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = HOST.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js';
  s.onload = function () {
    ph = window.posthog;
    ph.init(KEY, {
      api_host: HOST,
      person_profiles: 'identified_only',
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      session_recording: { maskAllInputs: true, maskInputOptions: { password: true, email: true, tel: true } },
      loaded: function (p) {
        p.register({ brand: BRAND, platform: 'web' });
        if (Object.keys(utm).length) p.register_for_session(utm);   // every event of this visit carries the ad campaign
        ready = true; q.splice(0).forEach(function (e) { p.capture(e[0], e[1]); });
      }
    });
  };
  document.head.appendChild(s);

  // conversions
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a,button');
    if (!a) return;
    var h = a.href || '', n = a.getAttribute('name') || '';
    if (/play\.google\.com\/store|apps\.apple\.com/.test(h)) cap('app_store_badge_click', { store: /apple/.test(h) ? 'app_store' : 'google_play', href: h });
    else if (n === 'checkout' || /\/checkout(\b|\/|\?)/.test(h)) cap('checkout_started', {});
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target, act = (f.getAttribute('action') || '').toLowerCase();
    if (/\/cart\/add/.test(act)) return cap('add_to_cart', {});
    if (/\/checkout/.test(act) || (e.submitter && e.submitter.name === 'checkout')) return cap('checkout_started', {});
    if (/\/account(\/register)?$|\/contact/.test(act) || f.querySelector('input[type=email]')) cap('signup', { form: act || location.pathname });
  }, true);
  if (/\/(thank_you|orders\/)/.test(location.pathname)) cap('purchase', {});
})();
