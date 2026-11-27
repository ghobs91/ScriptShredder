import { describe, expect, it } from 'vitest';
import {
  BLOCKED_COMPANIES,
  DEFAULT_BLOCKLIST,
  blockedHosts,
  blocklistRuleFilter,
  companiesForHost,
  isBlocklistedHost,
  tierHosts,
  type BlocklistSettings,
} from './blocklist';
import { ALLOW_CATEGORIES, categoryHosts } from './categories';

const off: BlocklistSettings = {
  tiers: { headquarters: false, founded: false },
  hosts: [],
  allowed: [],
  blockNavigation: false,
};

describe('blocked companies', () => {
  it('blocks the headquarters tier by default and not the founded tier', () => {
    expect(DEFAULT_BLOCKLIST.tiers).toEqual({
      headquarters: true,
      founded: false,
    });
    expect(DEFAULT_BLOCKLIST.hosts).toEqual([]);
    expect(DEFAULT_BLOCKLIST.allowed).toEqual([]);
    expect(DEFAULT_BLOCKLIST.blockNavigation).toBe(false);
  });

  it('defaults to blocking Wix and its parastorage CDN', () => {
    const hosts = blockedHosts(DEFAULT_BLOCKLIST);

    expect(hosts).toContain('wix.com');
    expect(hosts).toContain('wixstatic.com');
    expect(hosts).toContain('parastorage.com');
  });

  it('blocks nothing when both tiers are off', () => {
    expect(blockedHosts(off)).toEqual([]);
  });

  it('union of tiers has no duplicates', () => {
    const both = tierHosts({ headquarters: true, founded: true });
    const all = BLOCKED_COMPANIES.flatMap((company) => company.hosts);

    expect(both).toEqual([...new Set(all)].sort());
  });

  it('adds user domains and honours allowed domains', () => {
    const settings: BlocklistSettings = {
      ...DEFAULT_BLOCKLIST,
      hosts: ['example.com'],
      allowed: ['wix.com'],
    };
    const hosts = blockedHosts(settings);

    expect(hosts).toContain('example.com');
    expect(hosts).not.toContain('wix.com');
    // Allowing one host of a company does not allow the rest of it.
    expect(hosts).toContain('parastorage.com');
  });

  it('matches subdomains but not lookalikes', () => {
    expect(isBlocklistedHost(DEFAULT_BLOCKLIST, 'wix.com')).toBe(true);
    expect(isBlocklistedHost(DEFAULT_BLOCKLIST, 'static.wix.com')).toBe(true);
    expect(isBlocklistedHost(DEFAULT_BLOCKLIST, 'notwix.com')).toBe(false);
    expect(isBlocklistedHost(DEFAULT_BLOCKLIST, 'wix.com.example.test')).toBe(
      false,
    );
  });

  it('finds the company for a domain', () => {
    expect(companiesForHost('parastorage.com').map((c) => c.id)).toEqual([
      'wix',
    ]);
    expect(companiesForHost('cdn.example.com')).toEqual([]);
  });

  it('builds domain-anchored filters', () => {
    expect(blocklistRuleFilter('wix.com')).toBe('||wix.com^');
  });

  it('never shares a host with an allow category', () => {
    // A domain cannot be both allowed everywhere and blocked everywhere: the
    // block rule wins, so the lists must not overlap or the UI would lie.
    const allowed = new Set(
      categoryHosts({
        payments: true,
        auth: true,
        challenges: true,
        cdn: true,
        filecdn: true,
        maps: true,
        builders: true,
      }).map((host) => new URL(host).hostname.replace(/^www\./, '')),
    );

    for (const host of blockedHosts({
      tiers: { headquarters: true, founded: true },
      hosts: [],
      allowed: [],
      blockNavigation: false,
    })) {
      expect(allowed.has(host)).toBe(false);
    }
  });

  it('keeps every company entry auditable', () => {
    for (const company of BLOCKED_COMPANIES) {
      expect(company.basis.length).toBeGreaterThan(10);
      expect(company.hosts.length).toBeGreaterThan(0);
      for (const host of company.hosts) {
        expect(host).toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/);
      }
    }
  });

  it('has no category named after a blocked company', () => {
    expect(ALLOW_CATEGORIES.map((category) => category.id)).not.toContain(
      'wix',
    );
  });
});
