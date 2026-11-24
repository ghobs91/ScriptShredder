/**
 * Companies blocked on every site.
 *
 * This is a pointed list, not a tracking list: the user asked for these
 * companies' domains to be blocked everywhere, and the entries come from the
 * user's own instruction rather than from a shared blocklist feed.
 *
 * Two tiers, because "based in Israel" is not one thing:
 *
 *  - `headquarters` — the company is headquartered in Israel.
 *  - `founded` — the company was founded in Israel but is now headquartered
 *    elsewhere. Enforcing this tier blocks companies whose legal home is
 *    another country, so it ships off and the user turns it on.
 *
 * Hosts are registrable domains. A rule built from `example.com` matches the
 * domain and every subdomain. The basis line exists so the list can be audited
 * and corrected; it describes the company's status as recorded when the entry
 * was written, not a legal determination.
 */
export type BlocklistTier = 'headquarters' | 'founded';

export type BlockedCompany = {
  id: string;
  name: string;
  tier: BlocklistTier;
  /** Where the company is based, so the entry can be checked. */
  basis: string;
  hosts: readonly string[];
};

export const BLOCKED_COMPANIES: readonly BlockedCompany[] = [
  {
    id: 'wix',
    name: 'Wix',
    tier: 'headquarters',
    basis: 'Founded 2006 in Tel Aviv; headquartered in Tel Aviv.',
    hosts: ['wix.com', 'wixstatic.com', 'parastorage.com', 'wixmp.com'],
  },
  {
    id: 'monday',
    name: 'monday.com',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['monday.com'],
  },
  {
    id: 'fiverr',
    name: 'Fiverr',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['fiverr.com', 'fiverrcdn.com'],
  },
  {
    id: 'check-point',
    name: 'Check Point',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['checkpoint.com'],
  },
  {
    id: 'nice',
    name: 'NICE',
    tier: 'headquarters',
    basis: 'Headquartered in Ra’anana.',
    hosts: ['nice.com'],
  },
  {
    id: 'similarweb',
    name: 'Similarweb',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['similarweb.com'],
  },
  {
    id: 'appsflyer',
    name: 'AppsFlyer',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['appsflyer.com'],
  },
  {
    id: 'elementor',
    name: 'Elementor',
    tier: 'headquarters',
    basis: 'Founded and headquartered in Tel Aviv.',
    hosts: ['elementor.com'],
  },
  {
    id: 'etoro',
    name: 'eToro',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['etoro.com'],
  },
  {
    id: 'plus500',
    name: 'Plus500',
    tier: 'headquarters',
    basis: 'Headquartered in Haifa.',
    hosts: ['plus500.com'],
  },
  {
    id: 'riskified',
    name: 'Riskified',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['riskified.com'],
  },
  {
    id: 'mobileye',
    name: 'Mobileye',
    tier: 'headquarters',
    basis: 'Headquartered in Jerusalem; majority-owned by Intel.',
    hosts: ['mobileye.com'],
  },
  {
    id: 'waze',
    name: 'Waze',
    tier: 'headquarters',
    basis: 'Developed and run from Tel Aviv; owned by Google.',
    hosts: ['waze.com'],
  },
  {
    id: 'teva',
    name: 'Teva Pharmaceutical',
    tier: 'headquarters',
    basis: 'Headquartered in Tel Aviv.',
    hosts: ['tevapharm.com'],
  },
  {
    id: 'elbit',
    name: 'Elbit Systems',
    tier: 'headquarters',
    basis: 'Headquartered in Haifa.',
    hosts: ['elbitsystems.com'],
  },
  {
    id: 'iai',
    name: 'Israel Aerospace Industries',
    tier: 'headquarters',
    basis: 'State-owned; based in Lod.',
    hosts: ['iai.co.il'],
  },
  {
    id: 'rafael',
    name: 'Rafael Advanced Defense Systems',
    tier: 'headquarters',
    basis: 'State-owned; based in Haifa.',
    hosts: ['rafael.co.il'],
  },
  {
    id: 'taboola',
    name: 'Taboola',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['taboola.com'],
  },
  {
    id: 'outbrain',
    name: 'Outbrain',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['outbrain.com'],
  },
  {
    id: 'cyberark',
    name: 'CyberArk',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in Newton, Massachusetts.',
    hosts: ['cyberark.com'],
  },
  {
    id: 'sentinelone',
    name: 'SentinelOne',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in Mountain View, California.',
    hosts: ['sentinelone.com'],
  },
  {
    id: 'wiz',
    name: 'Wiz',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['wiz.io'],
  },
  {
    id: 'amdocs',
    name: 'Amdocs',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in St. Louis, Missouri.',
    hosts: ['amdocs.com'],
  },
  {
    id: 'ironsource',
    name: 'ironSource (Unity)',
    tier: 'founded',
    basis: 'Founded in Israel; part of Unity, headquartered in San Francisco.',
    hosts: ['ironsrc.com'],
  },
  {
    id: 'kaltura',
    name: 'Kaltura',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['kaltura.com'],
  },
  {
    id: 'yotpo',
    name: 'Yotpo',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['yotpo.com'],
  },
  {
    id: 'lemonade',
    name: 'Lemonade',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['lemonade.com'],
  },
  {
    id: 'gett',
    name: 'Gett',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in London.',
    hosts: ['gett.com'],
  },
  {
    id: 'payoneer',
    name: 'Payoneer',
    tier: 'founded',
    basis: 'Founded in Israel; headquartered in New York.',
    hosts: ['payoneer.com'],
  },
];

export type BlocklistSettings = {
  /** Which company tiers are enforced. */
  tiers: Record<BlocklistTier, boolean>;
  /** Extra domains blocked everywhere, on top of the tiers. */
  hosts: string[];
  /** Domains from the tiers the user allowed again. */
  allowed: string[];
  /** Also block direct navigation to a blocked domain. */
  blockNavigation: boolean;
};

export const DEFAULT_BLOCKLIST: BlocklistSettings = {
  tiers: { headquarters: true, founded: false },
  hosts: [],
  allowed: [],
  blockNavigation: false,
};

export const MAX_BLOCKED_HOSTS = 500;

/** Domains contributed by the enabled tiers, before user additions/removals. */
export function tierHosts(
  tiers: Record<BlocklistTier, boolean>,
): string[] {
  const hosts = new Set<string>();
  for (const company of BLOCKED_COMPANIES) {
    if (!tiers[company.tier]) continue;
    for (const host of company.hosts) hosts.add(host);
  }
  return [...hosts].sort();
}

/**
 * Every domain to block everywhere: enabled tiers, plus the user's own entries,
 * minus the domains the user allowed again.
 */
export function blockedHosts(blocklist: BlocklistSettings): string[] {
  const allowed = new Set(blocklist.allowed);
  const hosts = new Set<string>();

  for (const host of tierHosts(blocklist.tiers)) hosts.add(host);
  for (const host of blocklist.hosts) hosts.add(host);
  for (const host of allowed) hosts.delete(host);

  return [...hosts].sort();
}

export function blocklistRuleFilter(host: string): string {
  return `||${host}^`;
}

export function isBlocklistedHost(
  blocklist: BlocklistSettings,
  hostname: string,
): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return blockedHosts(blocklist).some(
    (blocked) => host === blocked || host.endsWith(`.${blocked}`),
  );
}

/** Companies matching a blocked domain, for the Settings list. */
export function companiesForHost(host: string): BlockedCompany[] {
  const value = host.toLowerCase();
  return BLOCKED_COMPANIES.filter((company) =>
    company.hosts.some(
      (entry) => value === entry || value.endsWith(`.${entry}`),
    ),
  );
}
