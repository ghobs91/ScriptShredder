import {
  expect,
  test,
  chromium,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import path from 'node:path';

const extensionPath = path.resolve('.output/chrome-mv3');
const trackerUrl = 'http://cdn.test:4173/tracker.js';
const embedOrigin = 'http://widget.test:4173';

type Flags = {
  firstPartyLoaded?: boolean;
  sameSiteLoaded?: boolean;
  thirdPartyLoaded?: boolean;
  stripeLoaded?: boolean;
  paymentsOrigin?: string;
  libLoaded?: boolean;
  wixLoaded?: boolean;
  shieldLoaded?: boolean;
};

type BlockedStats = {
  total: number;
  scripts: Array<{
    script: string;
    count: number;
    lastBlockedAt: number;
  }>;
};

type Settings = {
  iframeExceptions?: Array<{ site: string; frame: string }>;
};

type ImageHeaders = {
  image: Record<string, string> | null;
};

async function readFlags(page: Page): Promise<Flags> {
  return page.evaluate(() => ({
    firstPartyLoaded: (window as unknown as Record<string, unknown>)
      .firstPartyLoaded as boolean | undefined,
    sameSiteLoaded: (window as unknown as Record<string, unknown>)
      .sameSiteLoaded as boolean | undefined,
    thirdPartyLoaded: (window as unknown as Record<string, unknown>)
      .thirdPartyLoaded as boolean | undefined,
    stripeLoaded: (window as unknown as Record<string, unknown>).stripeLoaded as
      | boolean
      | undefined,
    paymentsOrigin: (window as unknown as Record<string, unknown>)
      .paymentsOrigin as string | undefined,
    libLoaded: (window as unknown as Record<string, unknown>).libLoaded as
      | boolean
      | undefined,
    wixLoaded: (window as unknown as Record<string, unknown>).wixLoaded as
      | boolean
      | undefined,
    shieldLoaded: (window as unknown as Record<string, unknown>).shieldLoaded as
      | boolean
      | undefined,
  }));
}

async function getWorker(context: BrowserContext) {
  let [worker] = context.serviceWorkers();
  if (!worker) {
    worker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
  }
  return worker;
}

async function getDynamicRules(context: BrowserContext) {
  const worker = await getWorker(context);
  return worker.evaluate(() =>
    chrome.declarativeNetRequest.getDynamicRules(),
  );
}

async function getBlockRule(context: BrowserContext) {
  return (await getDynamicRules(context)).find((rule) => rule.id === 1);
}

async function getStats(context: BrowserContext): Promise<BlockedStats | null> {
  const worker = await getWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('blockedStats');
    return (stored.blockedStats as BlockedStats | undefined) ?? null;
  });
}

async function getSettings(context: BrowserContext): Promise<Settings | null> {
  const worker = await getWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('settings');
    return (stored.settings as Settings | undefined) ?? null;
  });
}

async function getPageScripts(
  context: BrowserContext,
): Promise<{
  pageUrl: string;
  scripts: string[];
  activity: { total: number; requests: number };
} | null> {
  const worker = await getWorker(context);
  return worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) return null;

    return (await chrome.tabs.sendMessage(tab.id, {
      type: 'scriptshredder:get-page-scripts',
    })) as {
      pageUrl: string;
      scripts: string[];
      activity: { total: number; requests: number };
    };
  });
}

async function getBadgeText(context: BrowserContext): Promise<string> {
  const worker = await getWorker(context);
  return worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) return '';
    return chrome.action.getBadgeText({ tabId: tab.id });
  });
}

async function getBadgeSnapshot(
  context: BrowserContext,
): Promise<{ badge: string; count: number } | null> {
  const worker = await getWorker(context);
  return worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) return null;

    const response = (await chrome.tabs.sendMessage(tab.id, {
      type: 'scriptshredder:get-page-scripts',
    })) as { activity: { total: number } };
    const badge = await chrome.action.getBadgeText({ tabId: tab.id });

    return { badge, count: response.activity.total };
  });
}

async function openOptions(context: BrowserContext) {
  const worker = await getWorker(context);
  const extensionId = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(
    page.getByRole('heading', { name: /Keep each site/ }),
  ).toBeVisible();
  return page;
}

async function openSite(context: BrowserContext, pathname = '/', host = 'site.test') {
  const page = await context.newPage();
  await page.goto(`http://${host}:4173${pathname}`, { waitUntil: 'load' });
  return page;
}

async function fetchImageHeaders(): Promise<ImageHeaders> {
  const response = await fetch('http://127.0.0.1:4173/headers.json');
  return (await response.json()) as ImageHeaders;
}

async function resetImageHeaders(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-headers');
}

async function fetchPaymentsHits(): Promise<number> {
  const response = await fetch('http://127.0.0.1:4173/payments-hits.json');
  const body = (await response.json()) as { hits: number };
  return body.hits;
}

async function resetPaymentsHits(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-payments-hits');
}

async function fetchLibHits(): Promise<number> {
  const response = await fetch('http://127.0.0.1:4173/lib-hits.json');
  const body = (await response.json()) as { hits: number };
  return body.hits;
}

async function resetLibHits(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-lib-hits');
}

async function fetchShieldHits(): Promise<number> {
  const response = await fetch('http://127.0.0.1:4173/shield-hits.json');
  const body = (await response.json()) as { hits: number };
  return body.hits;
}

async function resetShieldHits(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-shield-hits');
}

async function fetchWixHits(): Promise<number> {
  const response = await fetch('http://127.0.0.1:4173/wix-hits.json');
  const body = (await response.json()) as { hits: number };
  return body.hits;
}

async function resetWixHits(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-wix-hits');
}

async function fetchPageUrl(): Promise<{ url: string | null }> {
  const response = await fetch('http://127.0.0.1:4173/page-url.json');
  return (await response.json()) as { url: string | null };
}

async function resetPageUrl(): Promise<void> {
  await fetch('http://127.0.0.1:4173/reset-page-url');
}

test.describe('third-party script blocking', () => {
  let context: BrowserContext;

  test.beforeEach(async () => {
    context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
        '--ignore-certificate-errors',
        '--host-resolver-rules=MAP site.test 127.0.0.1, MAP api.site.test 127.0.0.1, MAP cdn.test 127.0.0.1, MAP widget.test 127.0.0.1, MAP shop.test 127.0.0.1, MAP js.stripe.com 127.0.0.1, MAP jsdelivr.net 127.0.0.1, MAP wixstatic.com 127.0.0.1, MAP cdnjs.cloudflare.com 127.0.0.1',
      ],
    });
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('blocks third-party scripts but allows first-party and same-site scripts', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const page = await openSite(context);
    const flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.sameSiteLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBeUndefined();
  });

  test('toolbar badge matches the blocked and modified action list', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const page = await openSite(context);
    await page.waitForTimeout(700);

    await expect
      .poll(async () => {
        const snapshot = await getBadgeSnapshot(context);
        return (
          snapshot !== null &&
          snapshot.count > 0 &&
          snapshot.badge === String(snapshot.count)
        );
      })
      .toBe(true);
  });

  test('lists page scripts and records local blocked-script counters', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const page = await openSite(context);
    await page.waitForTimeout(700);

    await expect
      .poll(async () => (await getPageScripts(context))?.scripts ?? [])
      .toContain(trackerUrl);

    const pageScripts = await getPageScripts(context);
    expect(pageScripts?.scripts).toContain(
      'http://api.site.test:4173/same-site.js',
    );

    await expect
      .poll(async () => (await getStats(context))?.total ?? 0)
      .toBe(1);

    const stats = await getStats(context);
    expect(stats?.scripts).toEqual([
      {
        script: trackerUrl,
        count: 1,
        lastBlockedAt: expect.any(Number),
      },
    ]);

    const options = await openOptions(context);
    await expect(
      options.getByRole('heading', { name: /Most blocked scripts/ }),
    ).toBeVisible();
    await expect(options.getByTitle(trackerUrl)).toBeVisible();
    await expect(
      options.getByText('total block events recorded'),
    ).toBeVisible();
  });

  test('background acknowledges a rule-sync request', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    const response = await options.evaluate(() =>
      chrome.runtime.sendMessage({ type: 'scriptshredder:sync-rules' }),
    );

    expect(response).toEqual({ ok: true });
  });

  test('pausing a site through settings allows its third-party scripts', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options.getByLabel('Site to pause').fill('site.test');
    await options.getByRole('button', { name: 'Pause site' }).click();

    await expect(options.getByText(/Paused on site\.test\./)).toBeVisible();
    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.action.type === 'allowAllRequests',
        ),
      )
      .toBe(true);

    const page = await openSite(context);
    const flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBe(true);

    await page.waitForTimeout(700);
    expect((await getStats(context))?.total ?? 0).toBe(0);
    await expect.poll(async () => getBadgeText(context)).toBe('');
  });

  test('turning protection off allows all scripts', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options
      .getByRole('switch', { name: 'Turn protection off' })
      .click();

    await expect
      .poll(async () => (await getDynamicRules(context)).length)
      .toBe(0);

    const page = await openSite(context);
    const flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBe(true);
  });

  test('keeps payment scripts blocked while every category is off', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    await resetPaymentsHits();

    const page = await openSite(context, '/checkout');
    const flags = await readFlags(page);

    expect(flags.stripeLoaded).toBeUndefined();
    // The unrelated third-party script on the same page is blocked too.
    expect(flags.thirdPartyLoaded).toBeUndefined();
    // The payment host was never contacted at all.
    expect(await fetchPaymentsHits()).toBe(0);
  });

  test('allows category scripts on every site once the category is on', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options
      .getByRole('switch', { name: /Allow payment widgets/i })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) =>
            rule.condition.urlFilter === '||js.stripe.com^' &&
            rule.action.type === 'allow' &&
            rule.condition.resourceTypes?.join(',') === 'script,sub_frame',
        ),
      )
      .toBe(true);

    await resetPaymentsHits();

    const page = await openSite(context, '/checkout');
    const flags = await readFlags(page);

    expect(flags.stripeLoaded).toBe(true);
    expect(await fetchPaymentsHits()).toBe(1);
    // Only the opted-in category is allowed; everything else still blocks.
    expect(flags.thirdPartyLoaded).toBeUndefined();

    // Enabling it once keeps working across sites and reloads.
    const otherSite = await openSite(context, '/checkout', 'shop.test');
    expect((await readFlags(otherSite)).stripeLoaded).toBe(true);

    await otherSite.reload({ waitUntil: 'load' });
    expect((await readFlags(otherSite)).stripeLoaded).toBe(true);
    expect((await readFlags(otherSite)).thirdPartyLoaded).toBeUndefined();

    // Sign-in hosts were never opted into and stay blocked.
    expect(
      (await getDynamicRules(context)).some(
        (rule) => rule.condition.urlFilter === '||cdn.auth0.com^',
      ),
    ).toBe(false);
  });

  test('allows the recommended categories out of the box', async () => {
    // A fresh profile ships the infrastructure categories on and the widget
    // categories off, with no implicit host list behind them: the rules below
    // are built from the shipped defaults alone.
    const allowFiltersOf = async () =>
      (await getDynamicRules(context))
        .filter((rule) => rule.action.type === 'allow')
        .map((rule) => rule.condition.urlFilter);

    await expect
      .poll(allowFiltersOf)
      .toContain('||challenges.cloudflare.com^');

    const allowFilters = await allowFiltersOf();

    expect(allowFilters).toContain('||challenges.cloudflare.com^');
    expect(allowFilters).toContain('||cdnjs.cloudflare.com^');
    expect(allowFilters).toContain('||cdn.shopify.com^');
    // Widget categories stay blocked, as do generic file CDNs and the
    // trackers this extension exists to stop.
    expect(allowFilters).not.toContain('||js.stripe.com^');
    expect(allowFilters).not.toContain('||cdn.auth0.com^');
    expect(allowFilters).not.toContain('||jsdelivr.net^');
    expect(allowFilters).not.toContain('||cloudfront.net^');
    expect(allowFilters).not.toContain('||www.googletagmanager.com^');

    await resetLibHits();

    const page = await openSite(context, '/cdn-page');
    const flags = await readFlags(page);

    // The CDN-category script really ran: the CDN host served it and the page
    // executed it.
    expect(flags.libLoaded).toBe(true);
    expect(await fetchLibHits()).toBe(1);
    // The tracker beside it is still blocked.
    expect(flags.thirdPartyLoaded).toBeUndefined();

    // Turning the category off blocks the same script everywhere again.
    const options = await openOptions(context);
    await options
      .getByRole('switch', { name: /Stop allowing library cdns/i })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).every(
          (rule) => rule.condition.urlFilter !== '||cdnjs.cloudflare.com^',
        ),
      )
      .toBe(true);

    const blocked = await openSite(context, '/cdn-page');
    expect((await readFlags(blocked)).libLoaded).toBeUndefined();
    expect(await fetchLibHits()).toBe(1);
  });

  test('keeps an anti-adblock bundle on jsDelivr blocked by default', async () => {
    // jsDelivr mirrors arbitrary GitHub repositories, so allowing the host
    // would also allow bundles like this one.
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);
    await resetShieldHits();

    expect(
      (await getDynamicRules(context)).some(
        (rule) => rule.condition.urlFilter === '||jsdelivr.net^',
      ),
    ).toBe(false);

    const page = await openSite(context, '/shield-page');

    expect((await readFlags(page)).shieldLoaded).toBeUndefined();
    expect(await fetchShieldHits()).toBe(0);

    // Opting into generic file CDNs is the user's call, and then it loads.
    const options = await openOptions(context);
    await options
      .getByRole('switch', { name: /Allow generic file cdns on every site/i })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.condition.urlFilter === '||jsdelivr.net^',
        ),
      )
      .toBe(true);

    const allowed = await openSite(context, '/shield-page');
    expect((await readFlags(allowed)).shieldLoaded).toBe(true);
    expect(await fetchShieldHits()).toBe(1);
  });

  test('blocks company domains everywhere, above every allow rule', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);
    await resetWixHits();

    const rules = await getDynamicRules(context);
    const wixRule = rules.find(
      (rule) => rule.condition.urlFilter === '||wixstatic.com^',
    );

    // Shipped on by default, blocking every request type except navigation.
    expect(wixRule?.action.type).toBe('block');
    expect(wixRule?.priority).toBe(5);
    expect(wixRule?.condition.resourceTypes).not.toContain('main_frame');
    // Wix is gone from the allowlist, not merely outranked.
    expect(
      rules.some((rule) => rule.condition.urlFilter === '||static.parastorage.com^'),
    ).toBe(false);

    const page = await openSite(context, '/company-page');
    expect((await readFlags(page)).wixLoaded).toBeUndefined();
    expect(await fetchWixHits()).toBe(0);

    // A paused site allows everything else, but not a blocked company.
    const options = await openOptions(context);
    await options.getByLabel('Site to pause').fill('site.test');
    await options.getByRole('button', { name: 'Pause site' }).click();
    await expect(options.getByText(/Paused on site\.test\./)).toBeVisible();

    const paused = await openSite(context, '/company-page');
    const pausedFlags = await readFlags(paused);

    expect(pausedFlags.thirdPartyLoaded).toBe(true);
    expect(pausedFlags.wixLoaded).toBeUndefined();
    expect(await fetchWixHits()).toBe(0);
  });

  test('turning the company tier off lets those scripts load again', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);
    await resetWixHits();

    // Pause the site first: pausing allows every other third-party script, so
    // the blocklist is the only thing that can still keep this one out.
    const options = await openOptions(context);
    await options.getByLabel('Site to pause').fill('site.test');
    await options.getByRole('button', { name: 'Pause site' }).click();
    await expect(options.getByText(/Paused on site\.test\./)).toBeVisible();

    const before = await readFlags(await openSite(context, '/company-page'));
    expect(before.thirdPartyLoaded).toBe(true);
    expect(before.wixLoaded).toBeUndefined();

    await options
      .getByRole('switch', { name: /Stop blocking headquartered in israel/i })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).every(
          (rule) => rule.condition.urlFilter !== '||wixstatic.com^',
        ),
      )
      .toBe(true);

    const page = await openSite(context, '/company-page');
    expect((await readFlags(page)).wixLoaded).toBe(true);
    expect(await fetchWixHits()).toBe(1);
  });

  test('onboarding offers the categories and saves the choice', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const worker = await getWorker(context);
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/onboarding.html`);

    await expect(
      page.getByRole('heading', { name: /block third-party scripts/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /everything else stays blocked/i }),
    ).toBeVisible();

    await page
      .getByRole('switch', { name: /Allow payment widgets/i })
      .click();

    await expect
      .poll(async () => {
        const stored = await worker.evaluate(async () => {
          const { settings } = await chrome.storage.local.get('settings');
          return settings as { categories?: Record<string, boolean> };
        });
        return stored?.categories?.payments ?? false;
      })
      .toBe(true);

    await page.getByRole('button', { name: /save and finish/i }).click();
    await expect(
      page.getByRole('heading', {
        name: /third-party scripts stay blocked everywhere/i,
      }),
    ).toBeVisible();
    await expect(page.getByText(/may load on every site/i)).toBeVisible();

    await resetPaymentsHits();

    const checkout = await openSite(context, '/checkout');
    expect((await readFlags(checkout)).stripeLoaded).toBe(true);
    expect(await fetchPaymentsHits()).toBe(1);
  });

  test('allows a single script on a site, then blocks it again', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options.evaluate(async (script) => {
      await chrome.storage.local.set({
        settings: {
          enabled: true,
          pausedSites: [],
          scriptExceptions: [{ site: 'site.test', script }],
        },
      });
    }, trackerUrl);

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) =>
            rule.id >= 2000 &&
            rule.id < 3000 &&
            rule.action.type === 'allow',
        ),
      )
      .toBe(true);

    let page = await openSite(context);
    let flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBe(true);

    await page.waitForTimeout(700);
    expect((await getStats(context))?.total ?? 0).toBe(0);

    await expect(
      options.locator('.exception-script', { hasText: trackerUrl }),
    ).toBeVisible();
    await options
      .getByRole('button', {
        name: `Block ${trackerUrl} on site.test again`,
      })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) =>
            rule.id >= 2000 &&
            rule.id < 3000 &&
            rule.action.type === 'allow',
        ),
      )
      .toBe(false);

    page = await openSite(context);
    flags = await readFlags(page);

    expect(flags.thirdPartyLoaded).toBeUndefined();
  });

  test('allows every script from an origin on a site, then blocks them again', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    const origin = 'http://cdn.test:4173/';
    const originLabel = 'http://cdn.test:4173/*';

    await options.evaluate(async (script) => {
      await chrome.storage.local.set({
        settings: {
          enabled: true,
          pausedSites: [],
          scriptExceptions: [{ site: 'site.test', script }],
        },
      });
    }, origin);

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) =>
            rule.id >= 2000 &&
            rule.id < 3000 &&
            rule.action.type === 'allow',
        ),
      )
      .toBe(true);

    let page = await openSite(context);
    let flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBe(true);

    await page.waitForTimeout(700);
    expect((await getStats(context))?.total ?? 0).toBe(0);

    await expect(
      options.locator('.exception-script', { hasText: originLabel }),
    ).toBeVisible();
    await options
      .getByRole('button', {
        name: `Block ${originLabel} on site.test again`,
      })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) =>
            rule.id >= 2000 &&
            rule.id < 3000 &&
            rule.action.type === 'allow',
        ),
      )
      .toBe(false);

    page = await openSite(context);
    flags = await readFlags(page);

    expect(flags.thirdPartyLoaded).toBeUndefined();
  });

  test('allows a host on every site, then blocks it everywhere again', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options.getByLabel('Host to allow everywhere').fill('cdn.test');
    await options.getByRole('button', { name: 'Allow everywhere' }).click();

    await expect(
      options.getByText(/Allowing https:\/\/cdn\.test\/\* on every site/),
    ).toBeVisible();
    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.condition.urlFilter === '||cdn.test^',
        ),
      )
      .toBe(true);

    let page = await openSite(context);
    let flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBe(true);

    await page.waitForTimeout(700);
    expect((await getStats(context))?.total ?? 0).toBe(0);

    await options
      .getByRole('button', {
        name: 'Stop allowing https://cdn.test/* everywhere',
      })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.condition.urlFilter === '||cdn.test^',
        ),
      )
      .toBe(false);

    page = await openSite(context);
    flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBeUndefined();
  });

  test('loads a globally allowed third-party embed without a placeholder', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options.getByLabel('Host to allow everywhere').fill('widget.test');
    await options.getByRole('button', { name: 'Allow everywhere' }).click();
    await expect(
      options.getByText(/Allowing https:\/\/widget\.test\/\* on every site/),
    ).toBeVisible();

    const page = await openSite(context);
    const frame = page.frameLocator('iframe[title="Test embed"]');

    await expect(frame.getByText('EMBED_LOADED')).toBeVisible();
    await expect(page.locator('[data-scriptshredder-embed]')).toHaveCount(0);
  });

  test('removing a paused site blocks it again', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const options = await openOptions(context);
    await options.getByLabel('Site to pause').fill('site.test');
    await options.getByRole('button', { name: 'Pause site' }).click();
    await expect(options.getByText(/Paused on site\.test\./)).toBeVisible();

    await options
      .getByRole('button', { name: 'Remove site.test from paused sites' })
      .click();
    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.action.type === 'allowAllRequests',
        ),
      )
      .toBe(false);

    const page = await openSite(context);
    const flags = await readFlags(page);

    expect(flags.firstPartyLoaded).toBe(true);
    expect(flags.thirdPartyLoaded).toBeUndefined();
  });

  test('strips tracking parameters from the current URL and link clicks', async () => {
    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some(
          (rule) => rule.id >= 5000 && rule.id < 6000,
        ),
      )
      .toBe(true);

    await resetPageUrl();

    const page = await openSite(
      context,
      '/?utm_source=test&fbclid=abc&keep=1',
    );

    await expect
      .poll(() => page.url())
      .toBe('http://site.test:4173/?keep=1');

    await expect
      .poll(async () => (await fetchPageUrl()).url)
      .toBe('/?keep=1');

    await page.getByRole('link', { name: 'Tracking link' }).click();
    await expect
      .poll(() => page.url())
      .toBe('http://site.test:4173/clean?keep=1');
  });

  test('removes third-party speculation links and ping attributes', async () => {
    const page = await openSite(context);

    await expect
      .poll(
        async () =>
          page.locator('link[rel="preconnect"][href*="cdn.test"]').count(),
      )
      .toBe(0);
    await expect
      .poll(
        async () =>
          page.locator('link[rel="dns-prefetch"][href*="cdn.test"]').count(),
      )
      .toBe(0);
    await expect
      .poll(
        async () =>
          page.locator('link[rel="prefetch"][href*="cdn.test"]').count(),
      )
      .toBe(0);

    await expect(
      page.locator('link[rel="preconnect"][href*="api.site.test"]'),
    ).toHaveCount(1);
    await expect
      .poll(async () => page.locator('#ping-link').getAttribute('ping'))
      .toBeNull();
    await expect
      .poll(async () => page.locator('img[alt=""]').getAttribute('attributionsrc'))
      .toBeNull();
  });

  test('click-to-loads a third-party embed and remembers it per site', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const page = await openSite(context);
    const host = page.locator(
      `[data-scriptshredder-embed="${embedOrigin}"]`,
    );

    await expect(host).toBeVisible();

    await host.locator('button').click();

    await expect
      .poll(() =>
        page.frames().some((frame) => frame.url().includes('widget.test')),
      )
      .toBe(true);

    const frame = page.frames().find((value) =>
      value.url().includes('widget.test'),
    );
    expect(frame).toBeDefined();
    await expect(frame!.getByText('EMBED_LOADED')).toBeVisible();

    const settings = await getSettings(context);
    expect(settings?.iframeExceptions).toContainEqual({
      site: 'site.test',
      frame: embedOrigin,
    });

    const options = await openOptions(context);
    await expect(
      options.getByRole('heading', { name: 'Allowed embeds' }),
    ).toBeVisible();
    await expect(
      options.locator('.exception-script', { hasText: embedOrigin }),
    ).toBeVisible();

    await options
      .getByRole('button', {
        name: `Block ${embedOrigin} on site.test again`,
      })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some((rule) => rule.id === 3000),
      )
      .toBe(false);

    await page.reload({ waitUntil: 'load' });
    await expect(
      page.locator(`[data-scriptshredder-embed="${embedOrigin}"]`),
    ).toBeVisible();
  });

  test('sends GPC and can remove the third-party Referer header', async () => {
    await expect
      .poll(async () => Boolean(await getBlockRule(context)))
      .toBe(true);

    const page = await openSite(context);

    await resetImageHeaders();
    await page.reload({ waitUntil: 'load' });

    await expect
      .poll(async () => (await fetchImageHeaders()).image?.['sec-gpc'])
      .toBe('1');

    const before = await fetchImageHeaders();
    expect(before.image?.['referer']).toBeTruthy();
    expect(before.image?.['x-client-data']).toBeUndefined();

    const options = await openOptions(context);
    await options
      .getByRole('switch', { name: 'Remove third-party Referer' })
      .click();

    await expect
      .poll(async () =>
        (await getDynamicRules(context)).some((rule) => rule.id === 4000),
      )
      .toBe(true);

    await resetImageHeaders();
    await page.reload({ waitUntil: 'load' });

    await expect
      .poll(async () => (await fetchImageHeaders()).image)
      .not.toBeNull();

    const after = await fetchImageHeaders();
    expect(after.image?.['referer']).toBeUndefined();
  });
});
