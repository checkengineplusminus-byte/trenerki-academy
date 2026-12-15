// Test the exported UI on loopback. No real account, Stripe session or order is used.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8798').origin;
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const checkout = 'https://checkout.stripe.com/c/pay/local-only-fixture';
const cases = [
  ['no-sja-risikovurdering', 392],
  ['no-lift-teori', 632],
  ['no-verneombud-40', 3192],
  ['no-stillas-stiger-bruker', 552],
  ['no-fallsikring-teori', 552],
  ['no-grunnleggende-hms', 392],
  ['no-hms-for-ledere', 792],
  ['no-internkontroll', 632],
];
const user = {
  id: '00000000-0000-4000-a000-000000004618', email: 'checkout@example.test',
  aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {},
};
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
try {
  for (const [i, [slug, price]] of cases.entries()) {
    const locale = process.argv[3] || ['pl','nb','en'][i%3];
    const t = {
      pl:[/^Zapłać /,/Otwórz kurs/i,/Czekamy na potwierdzenie płatności/i],
      nb:[/^Betal /,/Åpne kurset/i,/Vi venter på betalingsbekreftelsen/i],
      en:[/^Pay /,/Open course/i,/Waiting for payment confirmation/i],
    }[locale];
    const width = i % 2 ? 390 : 1365;
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.addInitScript(({ user, origin }) => {
      if (location.origin !== origin) return;
      localStorage.setItem('sb-kcvvixcjuwglfvdpypzs-auth-token', JSON.stringify({
        user, access_token: 'local-test', refresh_token: 'local-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer',
      }));
    }, { user, origin });
    const offer = { slug, amount: price * 100, mode: 'released', currency: 'NOK', title: { [locale]: 'Test ' + slug } };
    let access = 'unpaid', stripeVisits = 0, libraryReads = 0;
    const payments = [];
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin) {
        if (request.isNavigationRequest() && url.pathname === '/norge-kjop') {
          return route.fulfill({ response: await route.fetch({ url: origin + '/norge-kjop.html', maxRedirects: 0 }) });
        }
        return route.continue();
      }
      if (url.href === checkout && request.isNavigationRequest()) {
        stripeVisits++;
        return route.fulfill({ contentType: 'text/html', body: '<h1>Local checkout fixture</h1>' });
      }
      if (url.hostname !== 'kcvvixcjuwglfvdpypzs.supabase.co') return route.abort();
      const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const reply = json => route.fulfill({ headers, json });
      switch (url.pathname.split('/').at(-1)) {
        case 'user': return reply(user);
        case 'ta-academy': return reply({ is_admin: false });
        case 'ta_no_sale_offers': return reply([offer]);
        case 'ta_no_catalogue_quote': return reply(offer);
        case 'ta_no_my_purchases': return reply(access === 'paid'
          ? [{ slug, title: offer.title[locale], lang: locale, until: new Date(Date.now() + 86400000).toISOString() }] : []);
        case 'ta_no_study':
          if (request.postDataJSON().p_action === 'courses') {
            return reply(access === 'granted' && slug !== cases[0][0] ? [{ slug, title: offer.title[locale] }] : []);
          }
          return reply({});
        case 'ta-sja-pilot':
          return reply(access === 'granted' && slug === cases[0][0]
            ? { ok: true, nextLesson: 1, passedStage: 0 } : { ok: false, error: 'preview_only' });
        case 'ta_no_course_library': libraryReads++; return reply({});
        case 'ta-no-checkout': payments.push(request.postDataJSON()); return reply({ url: checkout });
        default: return reply([]);
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const target = origin + '/norge-kjop?kurs=' + slug + '&lang='+locale;
    const pay = page.getByRole('button', { name: t[0] });
    const open = page.getByRole('button', { name: t[1] });
    const granted = page.getByTestId('norway-granted-info');
    await page.goto(target);
    await pay.waitFor();
    const banner = page.locator('#trenerki-ads-banner');
    if (width > 500 && await banner.isVisible()) await banner.getByRole('button', { name: 'Odrzuć', exact: true }).click();
    assert.equal(await open.count(), 0);
    assert.equal(await granted.count(), 0);
    assert(await pay.isDisabled());
    const consent = page.getByRole('checkbox');
    assert.equal(await consent.count(), 2);
    await consent.nth(0).click();
    assert(await pay.isDisabled());
    await consent.nth(1).click();
    assert(await pay.isEnabled());
    if(width===390) assert(await banner.isVisible(), 'Checkout remains usable with the privacy prompt open');
    await pay.click();
    await page.getByRole('heading', { name: 'Local checkout fixture' }).waitFor();
    assert.equal(page.url(), checkout);
    assert.equal(payments.length, 1);
    const { amount, accepted, immediate, mode, lang, slug: selected } = payments[0];
    assert.deepEqual([amount, accepted, immediate, mode, lang, selected], [price * 100, true, true, 'released', locale, slug]);

    await page.goto(target + '&paid=1');
    await page.getByText(t[2]).waitFor();
    assert.equal(await open.count(), 0);
    assert.equal(await granted.count(), 0);
    assert.equal(await pay.count(), 0);

    access = 'granted';
    await page.goto(target);
    await granted.waitFor();
    assert.equal(await open.count(), 0);
    assert.equal(await pay.count(), 0);
    assert.equal(await consent.count(), 0);

    access = 'paid';
    await page.goto(target + '&paid=1');
    await open.waitFor();
    assert(await open.isEnabled());
    assert.equal(await granted.count(), 0);
    assert.equal(await pay.count(), 0);
    assert.equal(stripeVisits, 1);
    assert.equal(payments.length, 1);
    assert.equal(libraryReads, 0);
    await context.close();
    console.log(slug, width, locale, 'simulated Stripe checkout, unconfirmed return, manual grant and confirmed purchase passed');
  }
} finally {
  await browser.close();
}
