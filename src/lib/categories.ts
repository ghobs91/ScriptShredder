/**
 * "Allow everywhere" categories.
 *
 * Nothing is allowed by a category the user has not enabled. The two widget
 * categories that break loudly (payments, sign-in) start off, so a fresh
 * install blocks them until the user chooses. The infrastructure categories
 * (challenges, content CDNs, maps, site builders) start on, because they are
 * the content and challenge plumbing whose absence breaks ordinary pages.
 *
 * Enabling a category allows exactly the hosts listed here on every site — no
 * other host, and no host from a category that is still off.
 *
 * Entries use the same normalized form as `globalScriptExceptions`: an origin
 * (`https://host/`) covers the host, its subdomains, and every path; a deeper
 * path ending in `/` is an exact-host prefix.
 */
export type AllowCategoryId =
  | 'payments'
  | 'auth'
  | 'challenges'
  | 'cdn'
  | 'filecdn'
  | 'maps'
  | 'builders';

export type GlobalResourceType = 'script' | 'sub_frame';

export type AllowCategory = {
  id: AllowCategoryId;
  label: string;
  /** Short description used in onboarding and Settings. */
  summary: string;
  /** Why the hosts are needed, shown under the host list. */
  rationale: string;
  hosts: readonly string[];
  /** Whether a fresh install starts with this category allowed. */
  defaultEnabled: boolean;
  /**
   * Payments render checkout fields in iframes (Stripe Elements, PayPal
   * buttons, 3-D Secure), identity providers render One Tap in iframes, and
   * challenge widgets render their puzzle in iframes, so those categories
   * need `sub_frame` as well as `script`. The content categories keep both
   * types too, because sites embed documents from the same CDNs.
   */
  resourceTypes: readonly GlobalResourceType[];
};

export const ALLOW_CATEGORIES: readonly AllowCategory[] = [
  {
    id: 'payments',
    label: 'Payment widgets',
    summary: 'Checkout, wallets, and buy-now buttons',
    defaultEnabled: false,
    rationale:
      'Checkout breaks completely when these are blocked, and the hosts are dedicated payment infrastructure rather than ad or analytics networks.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      // Stripe (Elements, Checkout, 3-D Secure).
      'https://js.stripe.com/',
      'https://m.stripe.network/',
      'https://hooks.stripe.com/',
      // PayPal.
      'https://www.paypal.com/sdk/',
      'https://www.paypalobjects.com/',
      // Adyen.
      'https://checkoutshopper-live.adyen.com/',
      // Braintree.
      'https://js.braintreegateway.com/',
      // Square.
      'https://js.squareup.com/',
      'https://js.squarecdn.com/',
      'https://web.squarecdn.com/',
      // Klarna.
      'https://x.klarnacdn.net/',
      // Affirm.
      'https://cdn-assets.affirm.com/',
      // Amazon Pay.
      'https://static-na.payments-amazon.com/',
      // Authorize.net Accept.js.
      'https://js.authorize.net/',
      // Wallet buttons.
      'https://applepay.cdn-apple.com/',
      'https://pay.google.com/gp/p/js/',
    ],
  },
  {
    id: 'auth',
    label: 'Sign-in providers',
    summary: 'Hosted login and social sign-in buttons',
    defaultEnabled: false,
    rationale:
      'These load the sign-in button or hosted login form. Only the script and frame hosts are allowed, not the provider’s whole identity domain.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      // Auth0.
      'https://cdn.auth0.com/',
      // Microsoft MSAL / Entra ID.
      'https://alcdn.msauth.net/',
      // Google Identity Services (One Tap, Sign in with Google).
      'https://accounts.google.com/gsi/',
      // Sign in with Apple.
      'https://appleid.cdn-apple.com/',
    ],
  },
  {
    id: 'challenges',
    label: 'Captchas and bot challenges',
    summary: 'Turnstile, hCaptcha, and reCAPTCHA',
    defaultEnabled: true,
    rationale:
      'Challenge widgets are how sites decide whether a form submission is human. Blocking them silently breaks login, signup, and contact forms.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      // Cloudflare Turnstile and challenges.
      'https://challenges.cloudflare.com/',
      // hCaptcha.
      'https://hcaptcha.com/',
      // reCAPTCHA (the widget loader, its assets, and the regional fallback).
      'https://www.google.com/recaptcha/',
      'https://www.gstatic.com/recaptcha/',
      'https://recaptcha.net/',
    ],
  },
  {
    id: 'cdn',
    label: 'Library CDNs',
    summary: 'Hosted copies of common libraries',
    defaultEnabled: true,
    rationale:
      'These serve published libraries (jQuery, Bootstrap, the AMP runtime) rather than arbitrary uploads. Blocking them leaves pages unstyled or half-working.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      // cdnjs.
      'https://cdnjs.cloudflare.com/',
      // Google-hosted libraries.
      'https://ajax.googleapis.com/',
      // jQuery CDN.
      'https://code.jquery.com/',
      // BootstrapCDN.
      'https://stackpath.bootstrapcdn.com/',
      // Tailwind browser build.
      'https://cdn.tailwindcss.com/',
      // AMP runtime.
      'https://cdn.ampproject.org/',
    ],
  },
  {
    id: 'filecdn',
    label: 'Generic file CDNs',
    summary: 'Any file from jsDelivr, unpkg, or CloudFront',
    defaultEnabled: false,
    rationale:
      'These host arbitrary third-party files, including anti-adblock scripts, so allowing the host allows whatever is published there. They start off; turn this on if a site you use needs them, or allow one path under Always-allowed hosts instead.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      // Amazon CloudFront distributions.
      'https://cloudfront.net/',
      // jsDelivr, including its GitHub mirror (`/gh/owner/repo@ref/file`).
      'https://jsdelivr.net/',
      // unpkg.
      'https://unpkg.com/',
      // esm.sh.
      'https://esm.sh/',
      // Skypack.
      'https://cdn.skypack.dev/',
    ],
  },
  {
    id: 'maps',
    label: 'Maps',
    summary: 'Google Maps tiles and static maps',
    defaultEnabled: true,
    rationale:
      'Map embeds load their tiles and libraries from a second host. Blocking it leaves an empty grey box where the map should be.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: ['https://maps.googleapis.com/', 'https://maps.gstatic.com/'],
  },
  {
    id: 'builders',
    label: 'Hosted site builders',
    summary: 'Shopify and Squarespace assets',
    defaultEnabled: true,
    rationale:
      'Sites built on these platforms serve their own storefront and layout scripts from the platform CDN. Without them the site does not render.',
    resourceTypes: ['script', 'sub_frame'],
    hosts: [
      'https://cdn.shopify.com/',
      'https://static1.squarespace.com/',
    ],
  },
];

export type CategorySettings = Record<AllowCategoryId, boolean>;

export const DEFAULT_CATEGORY_SETTINGS: CategorySettings = Object.fromEntries(
  ALLOW_CATEGORIES.map((category) => [category.id, category.defaultEnabled]),
) as CategorySettings;

export type GlobalAllowEntry = {
  host: string;
  resourceTypes: GlobalResourceType[];
};

export function normalizeCategorySettings(value: unknown): CategorySettings {
  const record =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const next: CategorySettings = { ...DEFAULT_CATEGORY_SETTINGS };
  for (const category of ALLOW_CATEGORIES) {
    if (typeof record[category.id] === 'boolean') {
      next[category.id] = record[category.id] as boolean;
    }
  }
  return next;
}

export function findCategory(id: AllowCategoryId): AllowCategory {
  return ALLOW_CATEGORIES.find((category) => category.id === id) as AllowCategory;
}

/**
 * Merges the user's own always-allowed hosts with the hosts of every enabled
 * category. A host listed in both places keeps the union of resource types.
 */
export function globalAllowEntries(
  userHosts: readonly string[],
  categories: CategorySettings,
): GlobalAllowEntry[] {
  const merged = new Map<string, Set<GlobalResourceType>>();

  const add = (host: string, types: readonly GlobalResourceType[]) => {
    const current = merged.get(host) ?? new Set<GlobalResourceType>();
    for (const type of types) current.add(type);
    merged.set(host, current);
  };

  for (const host of userHosts) add(host, ['script', 'sub_frame']);

  for (const category of ALLOW_CATEGORIES) {
    if (!categories[category.id]) continue;
    for (const host of category.hosts) add(host, category.resourceTypes);
  }

  return [...merged.entries()]
    .map(([host, types]) => ({
      host,
      resourceTypes: [...types].sort() as GlobalResourceType[],
    }))
    .sort((a, b) => a.host.localeCompare(b.host));
}

/** Hosts contributed by the enabled categories, without user entries. */
export function categoryHosts(categories: CategorySettings): string[] {
  const hosts = new Set<string>();
  for (const category of ALLOW_CATEGORIES) {
    if (!categories[category.id]) continue;
    for (const host of category.hosts) hosts.add(host);
  }
  return [...hosts].sort();
}

/**
 * The full host list an "allow everywhere" decision should consider: the
 * user's list plus every enabled category.
 */
export function effectiveGlobalScriptExceptions(
  userHosts: readonly string[],
  categories: CategorySettings,
): string[] {
  return [...new Set([...userHosts, ...categoryHosts(categories)])].sort();
}

/** Which enabled category, if any, contributes this host. */
export function categoryForHost(
  host: string,
  categories: CategorySettings,
): AllowCategory | null {
  for (const category of ALLOW_CATEGORIES) {
    if (!categories[category.id]) continue;
    if (category.hosts.includes(host)) return category;
  }
  return null;
}
