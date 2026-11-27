import { describe, expect, it } from 'vitest';
import {
  ALLOW_CATEGORIES,
  DEFAULT_CATEGORY_SETTINGS,
  categoryForHost,
  categoryHosts,
  effectiveGlobalScriptExceptions,
  findCategory,
  globalAllowEntries,
  normalizeCategorySettings,
} from './categories';
import { globalScriptRuleFilter } from './globalScripts';

/** Every category explicitly off, so nothing is allowed by default. */
const none = {
  payments: false,
  auth: false,
  challenges: false,
  cdn: false,
  filecdn: false,
  maps: false,
  builders: false,
};

describe('allow categories', () => {
  it('starts with only the infrastructure categories enabled', () => {
    expect(ALLOW_CATEGORIES.map((category) => category.id)).toEqual([
      'payments',
      'auth',
      'challenges',
      'cdn',
      'filecdn',
      'maps',
      'builders',
    ]);
    expect(DEFAULT_CATEGORY_SETTINGS).toEqual({
      payments: false,
      auth: false,
      challenges: true,
      cdn: true,
      filecdn: false,
      maps: true,
      builders: true,
    });
  });

  it('allows nothing when every category is off', () => {
    expect(categoryHosts(none)).toEqual([]);
  });

  it('allows exactly the payments hosts when that category is on', () => {
    const entries = globalAllowEntries([], { ...none, payments: true });
    const hosts = entries.map((entry) => entry.host);

    expect(hosts).toHaveLength(findCategory('payments').hosts.length);
    expect(hosts).toContain('https://js.stripe.com/');
    expect(hosts).toContain('https://m.stripe.network/');
    expect(hosts).toContain('https://hooks.stripe.com/');
    expect(hosts).toContain('https://www.paypal.com/sdk/');
    expect(hosts).toContain('https://pay.google.com/gp/p/js/');
    expect(entries.every((entry) => entry.resourceTypes.length === 2)).toBe(
      true,
    );
    // Nothing from another category leaks in.
    expect(hosts).not.toContain('https://cdn.auth0.com/');
    expect(hosts).not.toContain('https://cdnjs.cloudflare.com/');
  });

  it('allows exactly the auth hosts when that category is on', () => {
    expect(categoryHosts({ ...none, auth: true })).toEqual([
      'https://accounts.google.com/gsi/',
      'https://alcdn.msauth.net/',
      'https://appleid.cdn-apple.com/',
      'https://cdn.auth0.com/',
    ]);
  });

  it('never allows analytics, ad, or social hosts in any category', () => {
    const hosts = categoryHosts({
      payments: true,
      auth: true,
      challenges: true,
      cdn: true,
      filecdn: true,
      maps: true,
      builders: true,
    });

    for (const blocked of [
      'https://www.googletagmanager.com/',
      'https://www.google-analytics.com/',
      'https://connect.facebook.net/',
      'https://static.cloudflareinsights.com/',
      'https://cdn.segment.com/',
      'https://cdn.mxpnl.com/',
      'https://static.hotjar.com/',
      'https://cdn.onesignal.com/',
      'https://doubleclick.net/',
    ]) {
      expect(hosts).not.toContain(blocked);
    }
    // A shared identity host is never allowed as a bare domain.
    expect(hosts).not.toContain('https://accounts.google.com/');
    expect(hosts).not.toContain('https://google.com/');
  });

  it('covers the previously hard-coded infrastructure hosts', () => {
    const hosts = categoryHosts({
      ...DEFAULT_CATEGORY_SETTINGS,
      cdn: true,
      filecdn: true,
    });

    expect(hosts).toEqual(
      [
        // Challenges.
        'https://challenges.cloudflare.com/',
        'https://hcaptcha.com/',
        'https://www.google.com/recaptcha/',
        'https://www.gstatic.com/recaptcha/',
        'https://recaptcha.net/',
        // Library CDNs.
        'https://cdnjs.cloudflare.com/',
        'https://ajax.googleapis.com/',
        'https://code.jquery.com/',
        'https://stackpath.bootstrapcdn.com/',
        'https://cdn.tailwindcss.com/',
        'https://cdn.ampproject.org/',
        // Generic file CDNs.
        'https://cloudfront.net/',
        'https://jsdelivr.net/',
        'https://unpkg.com/',
        'https://esm.sh/',
        'https://cdn.skypack.dev/',
        // Maps.
        'https://maps.googleapis.com/',
        'https://maps.gstatic.com/',
        // Hosted site builders. Wix and its parastorage CDN are not allowed:
        // they are on the blocklist instead.
        'https://cdn.shopify.com/',
        'https://static1.squarespace.com/',
      ].sort(),
    );
  });

  it('leaves generic file CDNs blocked on a fresh install', () => {
    const hosts = categoryHosts({ ...DEFAULT_CATEGORY_SETTINGS });

    expect(findCategory('filecdn').defaultEnabled).toBe(false);
    for (const host of [
      'https://jsdelivr.net/',
      'https://cloudfront.net/',
      'https://unpkg.com/',
      'https://esm.sh/',
      'https://cdn.skypack.dev/',
    ]) {
      expect(hosts).not.toContain(host);
    }
    // Library-only CDNs stay on, because they do not host arbitrary uploads.
    expect(hosts).toContain('https://cdnjs.cloudflare.com/');
    expect(hosts).toContain('https://code.jquery.com/');
  });

  it('merges user hosts with enabled categories and deduplicates', () => {
    const entries = globalAllowEntries(
      ['https://js.stripe.com/', 'https://cdn.example.com/'],
      { ...none, payments: true },
    );
    const stripe = entries.filter(
      (entry) => entry.host === 'https://js.stripe.com/',
    );

    expect(stripe).toHaveLength(1);
    expect(stripe[0]?.resourceTypes).toEqual(['script', 'sub_frame']);
    expect(
      entries.some((entry) => entry.host === 'https://cdn.example.com/'),
    ).toBe(true);
  });

  it('builds rule filters that stay scoped to the listed hosts', () => {
    const filters = categoryHosts({ ...none, payments: true, auth: true }).map(
      (host) => globalScriptRuleFilter(host),
    );

    expect(filters).toContain('||js.stripe.com^');
    expect(filters).toContain('|https://www.paypal.com/sdk/');
    expect(filters).toContain('|https://accounts.google.com/gsi/');
    expect(filters).not.toContain('||accounts.google.com^');
    expect(filters).not.toContain('||google.com^');
  });

  it('reports the category that contributes a host', () => {
    expect(
      categoryForHost('https://js.stripe.com/', { ...none, payments: true }),
    )?.toMatchObject({ id: 'payments' });
    expect(categoryForHost('https://js.stripe.com/', none)).toBeNull();
    expect(
      categoryForHost('https://challenges.cloudflare.com/', {
        ...DEFAULT_CATEGORY_SETTINGS,
      }),
    )?.toMatchObject({ id: 'challenges' });
  });

  it('defaults unknown or partial category settings to the shipped defaults', () => {
    expect(normalizeCategorySettings(undefined)).toEqual(
      DEFAULT_CATEGORY_SETTINGS,
    );
    expect(normalizeCategorySettings({ payments: true })).toEqual({
      ...DEFAULT_CATEGORY_SETTINGS,
      payments: true,
    });
    expect(normalizeCategorySettings({ payments: 'yes', cdn: 1 })).toEqual(
      DEFAULT_CATEGORY_SETTINGS,
    );
  });

  it('keeps user hosts when the effective list is computed', () => {
    expect(
      effectiveGlobalScriptExceptions(['https://cdn.example.com/'], {
        ...none,
        auth: true,
      }),
    ).toEqual([
      'https://accounts.google.com/gsi/',
      'https://alcdn.msauth.net/',
      'https://appleid.cdn-apple.com/',
      'https://cdn.auth0.com/',
      'https://cdn.example.com/',
    ]);
  });
});
