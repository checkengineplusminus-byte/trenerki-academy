// Anonymous daily totals. Only a fixed site code and "start" or "view" are sent.
// A tab keeps one last-view timestamp, with no anonymous or account identifiers.
;(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const w = window, d = document, loc = w.location, nav = w.navigator;
    const domain = loc.hostname.replace(/^www\./, '');
    if (w !== w.top || loc.protocol !== 'https:' || loc.port ||
        !['adrianflaga.com', 'inno.re', 'checkengineplusminus.com', 'trenerki.com'].includes(domain) ||
        !nav || nav.webdriver || /headless|crawler|spider|bot\b|lighthouse|prerender|puppeteer|playwright/i.test(nav.userAgent) ||
        typeof w.fetch !== 'function' || w.__officeVisitsMounted) return;
    // Some hosting proxies rewrite Origin to the receiving site.
    const tag = ({'adrianflaga.com':'s','checkengineplusminus.com':'g','trenerki.com':'a','inno.re':'i'})[domain];
    if (!tag) return;
    const academy = domain === 'trenerki.com';
    const key = 'office:last-view:v1';
    let stopped = false, pending = false, path = '', last = 0, unavailable = false;
    function allowed() {
      if (stopped || w.__officeVisitsDisabled || nav.globalPrivacyControl ||
          [nav.doNotTrack, nav.msDoNotTrack, w.doNotTrack].some(v => /^(1|yes)$/i.test(String(v)))) return false;
      if (academy) {
        try { if (w.localStorage.getItem('trenerki_ads_consent_v1') === 'no') return false; }
        catch { return false; }
      }
      return true;
    }
    if (!allowed()) return;
    function route() {
      // Never include query strings or ordinary document anchors.
      if (domain === 'inno.re') return loc.pathname;
      const hash = /^#!?\//.test(loc.hash) ? loc.hash.replace(/^#!/, '#').slice(1).split(/[?#]/)[0] : '';
      return loc.pathname + hash;
    }
    function publicPage(value) {
      let p;
      try { p = decodeURIComponent(value).replace(/\/+$/g, '').toLowerCase(); }
      catch { return false; }
      if (/(?:^|\/)(?:office|admin|analytics|login|logout|sign-?in|auth|oauth|callback|reset-password|preview)(?:$|[/.\-])/.test(p)) return false;
      if (domain === 'inno.re' && (!p || p === '/index.html' ||
          /^\/innore-(?:preview|tek17)\.html$/.test(p))) return false;
      if (academy && (!p || p === '/index.html' ||
          /(?:^|\/)(?:konto|norge-kjop|kup|forms|checkout)(?:$|[/.\-])/.test(p))) return false;
      return true;
    }
    function show(event) {
      try {
        const current = route(), now = Date.now();
        if (event === 'route' && current === path) return;
        const same = current === path;
        path = current;
        if (!publicPage(current) || !allowed()) { pending = false; return; }
        if (d.visibilityState !== 'visible' || d.prerendering) { pending = true; return; }
        pending = false;
        if (same && last && now >= last && now - last < 250) return;
        let before = last;
        if (!unavailable) {
          try {
            before = Number(w.sessionStorage.getItem(key)) || last;
            w.sessionStorage.setItem(key, String(now));
          } catch { unavailable = true; }
        }
        last = now;
        const body = tag + ':' + (before > 0 && before <= now && now - before < 1800000 ? 'view' : 'start');
        w.fetch('https://adrianflaga.com/site-visit', {
          method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors',
          cache: 'no-store', redirect: 'error', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body
        }).catch(() => {});
      } catch { /* Measurement must never interrupt the site. */ }
    }
    w.__officeVisitsMounted = true;
    w.addEventListener('office:visits-off', () => { stopped = true; pending = false; });
    w.addEventListener('office:page', () => show('page'));
    w.addEventListener('popstate', () => show('route'));
    w.addEventListener('hashchange', () => show('route'));
    w.addEventListener('pageshow', e => { if (e.persisted) show('back'); });
    d.addEventListener('visibilitychange', () => { if (pending) show('visible'); });
    d.addEventListener('prerenderingchange', () => { if (pending) show('visible'); });
    for (const method of ['pushState', 'replaceState']) {
      try {
        const original = w.history[method];
        if (typeof original !== 'function') continue;
        w.history[method] = function () {
          const result = original.apply(this, arguments);
          show('route');
          return result;
        };
      } catch { /* Explicit page events still work if history is read-only. */ }
    }
    show('initial');
  } catch { /* An unavailable browser API is never fatal. */ }
})();
