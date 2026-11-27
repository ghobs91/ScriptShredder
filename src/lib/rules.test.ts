import { describe, expect, it } from 'vitest';
import {
  ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE,
  ALLOW_IFRAME_RULE_ID_BASE,
  ALLOW_RULE_ID_BASE,
  ALLOW_SCRIPT_RULE_ID_BASE,
  BLOCKED_COMPANY_RULE_ID_BASE,
  BLOCK_RULE_ID,
  FINGERPRINT_HEADERS_RULE_ID,
  GPC_RULE_ID,
  REFERER_RULE_ID,
  TRACKING_PARAM_RULE_ID_BASE,
  X_CLIENT_DATA_RULE_ID,
  buildDynamicRules,
} from './rules';
import { DEFAULT_HARDENING, type Settings } from './settings';
import { BLOCKED_COMPANIES, type BlocklistSettings } from './blocklist';
import { ALLOW_CATEGORIES } from './categories';

/** Every allow category off, so rule counts stay about the host list under test. */
const NO_CATEGORIES = {
  payments: false,
  auth: false,
  challenges: false,
  cdn: false,
  filecdn: false,
  maps: false,
  builders: false,
};

const NO_BLOCKLIST: BlocklistSettings = {
  tiers: { headquarters: false, founded: false },
  hosts: [],
  allowed: [],
  blockNavigation: false,
};

const base: Settings = {
  enabled: true,
  pausedSites: [],
  scriptExceptions: [],
  iframeExceptions: [],
  globalScriptExceptions: [],
  categories: { ...NO_CATEGORIES },
  blocklist: { ...NO_BLOCKLIST },
  onboarded: false,
  hardening: { ...DEFAULT_HARDENING },
};

function ruleById(rules: ReturnType<typeof buildDynamicRules>, id: number) {
  return rules.find((rule) => rule.id === id);
}

describe('buildDynamicRules', () => {
  it('returns no rules when protection is off', () => {
    expect(buildDynamicRules({ ...base, enabled: false })).toEqual([]);
  });

  it('blocks scripts plus the enabled third-party channels', () => {
    const block = ruleById(buildDynamicRules(base), BLOCK_RULE_ID);

    expect(block).toEqual({
      id: BLOCK_RULE_ID,
      priority: 1,
      action: { type: 'block' },
      condition: {
        domainType: 'thirdParty',
        resourceTypes: ['script', 'ping', 'csp_report', 'sub_frame'],
      },
    });
  });

  it('can limit blocking back to scripts only', () => {
    const block = ruleById(
      buildDynamicRules({
        ...base,
        hardening: {
          ...base.hardening,
          blockBeacons: false,
          clickToLoadIframes: false,
        },
      }),
      BLOCK_RULE_ID,
    );

    expect(block?.condition.resourceTypes).toEqual(['script']);
  });

  it('adds a higher-priority allow rule per paused site', () => {
    const rules = buildDynamicRules({
      ...base,
      pausedSites: ['foo.co.uk', 'example.com'],
    });

    expect(ruleById(rules, ALLOW_RULE_ID_BASE)).toEqual({
      id: ALLOW_RULE_ID_BASE,
      priority: 2,
      action: { type: 'allowAllRequests' },
      condition: {
        urlFilter: '||example.com^',
        resourceTypes: ['main_frame'],
      },
    });
    expect(ruleById(rules, ALLOW_RULE_ID_BASE + 1)).toBeDefined();
  });

  it('adds an allow rule per individual script exception', () => {
    const rules = buildDynamicRules({
      ...base,
      scriptExceptions: [
        {
          site: 'example.com',
          script: 'https://cdn.other.test/tracker.js',
        },
      ],
    });

    expect(ruleById(rules, ALLOW_SCRIPT_RULE_ID_BASE)).toEqual({
      id: ALLOW_SCRIPT_RULE_ID_BASE,
      priority: 3,
      action: { type: 'allow' },
      condition: {
        urlFilter: '|https://cdn.other.test/tracker.js',
        initiatorDomains: ['example.com'],
        resourceTypes: ['script'],
      },
    });
  });

  it('allows every path when the exception is an origin', () => {
    const rules = buildDynamicRules({
      ...base,
      scriptExceptions: [
        {
          site: 'example.com',
          script: 'https://github.githubassets.com/',
        },
      ],
    });

    expect(ruleById(rules, ALLOW_SCRIPT_RULE_ID_BASE)).toEqual({
      id: ALLOW_SCRIPT_RULE_ID_BASE,
      priority: 3,
      action: { type: 'allow' },
      condition: {
        // Prefix filters have no path wildcard, so the trailing slash covers
        // every script on the origin.
        urlFilter: '|https://github.githubassets.com/',
        initiatorDomains: ['example.com'],
        resourceTypes: ['script'],
      },
    });
  });

  it('allows global script hosts for every initiator', () => {
    const rules = buildDynamicRules({
      ...base,
      globalScriptExceptions: [
        'https://cloudfront.net/',
        'https://www.google.com/recaptcha/',
      ],
    });

    expect(ruleById(rules, ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE)).toEqual({
      id: ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE,
      priority: 3,
      action: { type: 'allow' },
      condition: {
        urlFilter: '||cloudfront.net^',
        resourceTypes: ['script', 'sub_frame'],
      },
    });
    expect(ruleById(rules, ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE + 1)).toEqual({
      id: ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE + 1,
      priority: 3,
      action: { type: 'allow' },
      condition: {
        urlFilter: '|https://www.google.com/recaptcha/',
        resourceTypes: ['script', 'sub_frame'],
      },
    });
  });

  it('adds one allow rule per host from enabled categories', () => {
    const rules = buildDynamicRules({
      ...base,
      categories: { ...NO_CATEGORIES, payments: true },
    });
    const globalRules = rules.filter(
      (rule) =>
        rule.id >= ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE &&
        rule.id < BLOCKED_COMPANY_RULE_ID_BASE,
    );

    expect(globalRules).toHaveLength(
      ALLOW_CATEGORIES.find((category) => category.id === 'payments')!.hosts
        .length,
    );
    expect(
      globalRules.some(
        (rule) => rule.condition.urlFilter === '||js.stripe.com^',
      ),
    ).toBe(true);
    expect(
      globalRules.some(
        (rule) => rule.condition.urlFilter === '|https://accounts.google.com/gsi/',
      ),
    ).toBe(false);
    expect(
      globalRules.every(
        (rule) =>
          rule.condition.resourceTypes?.join(',') === 'script,sub_frame',
      ),
    ).toBe(true);
  });

  it('keeps category hosts blocked when every category is off', () => {
    const rules = buildDynamicRules(base);

    expect(
      rules.some(
        (rule) =>
          rule.id >= ALLOW_GLOBAL_SCRIPT_RULE_ID_BASE &&
          rule.id < BLOCKED_COMPANY_RULE_ID_BASE,
      ),
    ).toBe(false);
  });

  it('blocks company domains above every allow rule', () => {
    const rules = buildDynamicRules({
      ...base,
      categories: { ...NO_CATEGORIES, builders: true },
      pausedSites: ['wix.com'],
      blocklist: {
        ...NO_BLOCKLIST,
        tiers: { headquarters: true, founded: false },
      },
    });

    const companyRules = rules.filter(
      (rule) => rule.id >= BLOCKED_COMPANY_RULE_ID_BASE,
    );
    const wix = companyRules.find(
      (rule) => rule.condition.urlFilter === '||wix.com^',
    );

    expect(wix?.action.type).toBe('block');
    expect(wix?.priority).toBeGreaterThan(3);
    expect(wix?.condition.initiatorDomains).toBeUndefined();
    expect(wix?.condition.domainType).toBeUndefined();
    expect(wix?.condition.resourceTypes).not.toContain('main_frame');
    expect(companyRules).toHaveLength(
      new Set(
        BLOCKED_COMPANIES.filter((c) => c.tier === 'headquarters').flatMap(
          (c) => c.hosts,
        ),
      ).size,
    );
  });

  it('can also block direct navigation to company domains', () => {
    const rules = buildDynamicRules({
      ...base,
      blocklist: {
        ...NO_BLOCKLIST,
        tiers: { headquarters: false, founded: false },
        hosts: ['example.com'],
        blockNavigation: true,
      },
    });

    const rule = rules.find(
      (r) => r.condition.urlFilter === '||example.com^',
    );

    expect(rule?.condition.resourceTypes).toContain('main_frame');
  });

  it('skips the blocklist when the user allows a domain again', () => {
    const rules = buildDynamicRules({
      ...base,
      blocklist: {
        ...NO_BLOCKLIST,
        tiers: { headquarters: true, founded: false },
        allowed: ['wix.com'],
      },
    });

    expect(
      rules.some((rule) => rule.condition.urlFilter === '||wix.com^'),
    ).toBe(false);
    expect(
      rules.some((rule) => rule.condition.urlFilter === '||parastorage.com^'),
    ).toBe(true);
  });

  it('adds an allow rule per iframe exception', () => {
    const rules = buildDynamicRules({
      ...base,
      iframeExceptions: [
        { site: 'example.com', frame: 'https://www.youtube.com' },
      ],
    });

    expect(ruleById(rules, ALLOW_IFRAME_RULE_ID_BASE)).toEqual({
      id: ALLOW_IFRAME_RULE_ID_BASE,
      priority: 3,
      action: { type: 'allow' },
      condition: {
        urlFilter: '|https://www.youtube.com/',
        initiatorDomains: ['example.com'],
        resourceTypes: ['sub_frame'],
      },
    });
  });

  it('adds navigation redirects for tracking parameters', () => {
    const redirects = buildDynamicRules(base).filter(
      (rule) => rule.action.type === 'redirect',
    );

    expect(redirects.length).toBeGreaterThan(0);
    expect(redirects[0]?.id).toBe(TRACKING_PARAM_RULE_ID_BASE);
    expect(redirects[0]?.priority).toBe(4);
    expect(redirects[0]?.condition.resourceTypes).toEqual([
      'main_frame',
      'sub_frame',
    ]);
    expect(redirects[0]?.condition.isUrlFilterCaseSensitive).toBe(true);
    expect(
      redirects.some((rule) =>
        rule.condition.regexFilter?.includes('fbclid'),
      ),
    ).toBe(true);
    expect(
      redirects.some((rule) =>
        rule.condition.regexFilter?.includes('utm_source'),
      ),
    ).toBe(true);
    expect(
      redirects.every((rule) =>
        rule.action.redirect?.transform?.queryTransform?.removeParams?.includes(
          'utm_source',
        ),
      ),
    ).toBe(true);
  });

  it('can omit the navigation redirect for compatibility fallback', () => {
    const rules = buildDynamicRules(base, {
      includeHeaderRules: true,
      includeNavigationRedirects: false,
    });

    expect(rules.some((rule) => rule.action.type === 'redirect')).toBe(false);
  });

  it('adds header hardening rules that are enabled', () => {
    const rules = buildDynamicRules({
      ...base,
      hardening: {
        ...base.hardening,
        removeThirdPartyReferer: true,
        reduceFingerprintHeaders: true,
        sendGpc: true,
      },
    });

    expect(ruleById(rules, REFERER_RULE_ID)?.action.type).toBe(
      'modifyHeaders',
    );
    expect(ruleById(rules, FINGERPRINT_HEADERS_RULE_ID)?.action.type).toBe(
      'modifyHeaders',
    );
    expect(ruleById(rules, X_CLIENT_DATA_RULE_ID)?.action.type).toBe(
      'modifyHeaders',
    );
    expect(ruleById(rules, GPC_RULE_ID)?.action).toEqual({
      type: 'modifyHeaders',
      requestHeaders: [
        { header: 'Sec-GPC', operation: 'set', value: '1' },
      ],
    });
  });

  it('omits header rules when disabled', () => {
    const rules = buildDynamicRules({
      ...base,
      hardening: {
        ...base.hardening,
        removeThirdPartyReferer: false,
        reduceFingerprintHeaders: false,
        sendGpc: false,
      },
    });

    expect(ruleById(rules, REFERER_RULE_ID)).toBeUndefined();
    expect(ruleById(rules, FINGERPRINT_HEADERS_RULE_ID)).toBeUndefined();
    expect(ruleById(rules, X_CLIENT_DATA_RULE_ID)).toBeUndefined();
    expect(ruleById(rules, GPC_RULE_ID)).toBeUndefined();
  });

  it('can omit all header rules for the compatibility fallback', () => {
    const rules = buildDynamicRules(
      {
        ...base,
        hardening: {
          ...base.hardening,
          removeThirdPartyReferer: true,
        },
      },
      { includeHeaderRules: false },
    );

    expect(ruleById(rules, REFERER_RULE_ID)).toBeUndefined();
    expect(ruleById(rules, BLOCK_RULE_ID)).toBeDefined();
  });

  it('deduplicates paused sites', () => {
    const rules = buildDynamicRules({
      ...base,
      pausedSites: ['example.com', 'example.com'],
    });

    expect(
      rules.filter((rule) => rule.action.type === 'allowAllRequests'),
    ).toHaveLength(1);
  });
});
