# ScriptShredder

Block **third-party JavaScript** on every site — without turning off all JavaScript.

Most script blockers are all-or-nothing: run every script, or run none of them. ScriptShredder sits in the middle. It uses the Manifest V3 `declarativeNetRequest` API to block only `script` requests that come from a different registrable domain than the page making the request. Each site keeps its own JavaScript, while cross-site scripts are stopped before they reach the page.

## What it does

- Blocks third-party `<script>`, dynamic `import()`, and other network-level script requests by default.
- Keeps first-party scripts, including subdomains such as `cdn.example.com` on `www.example.com`, working.
- Asks on first run — and again from Settings — which categories of third-party scripts may run on every site. There are six: payment widgets, sign-in providers, captchas, content CDNs, maps, and hosted site builders. Captchas, content CDNs, maps, and site builders ship on, because blocking them breaks ordinary pages; payment and sign-in widgets ship off. Nothing outside a category is allowed.
- Keeps only the hosts in the categories you have enabled: `challenges.cloudflare.com`, jsDelivr, unpkg, reCAPTCHA, Google Maps, Shopify assets, Stripe, PayPal, the Google and Apple sign-in script hosts, and the rest of the documented list. No host is allowed implicitly.
- Lists the third-party scripts detected on the current page in the popup, grouped by host, with one **Allow all** action per host on that site (or **Allow** for a single path) and an **Everywhere** action that allows the host on every site.
- Adds a per-site pause list for sites that break, stored locally.
- Lets you add or remove always-allowed hosts in Settings, and turn any category on or off there.
- Keeps a local counter of the most frequently blocked third-party scripts.
- Adds a **Balanced hardening** layer:
  - blocks third-party `ping`/beacon and CSP report requests;
  - strips known tracking parameters before navigation (with a content-script fallback);
  - optionally removes the third-party `Referer`;
  - removes third-party DNS-prefetch/preconnect/prefetch/prerender links;
  - reduces third-party Client Hints and Chrome's `X-Client-Data`, and sends `Sec-GPC: 1`;
  - replaces third-party iframes with a click-to-load placeholder and remembers allowed embeds per site.
- Includes a global on/off switch and a per-page badge count of distinct blocked and modified items in Chromium-based browsers (raw request totals appear in the popup).
- Runs on Chrome, Firefox, and Safari from one codebase with Manifest V3.
- Has no accounts, analytics, telemetry, or network services.

## Allow categories everywhere

Every category is a switch. The first run opens a setup page listing all seven, and the same switches live in Settings under **Allow categories everywhere**, where **Run setup again** reopens the setup page.

| Category | On by default | Hosts |
| --- | --- | --- |
| Payment widgets | No | `js.stripe.com`, `m.stripe.network`, `hooks.stripe.com`, `www.paypal.com/sdk/`, `www.paypalobjects.com`, `checkoutshopper-live.adyen.com`, `js.braintreegateway.com`, `js.squareup.com`, `js.squarecdn.com`, `web.squarecdn.com`, `x.klarnacdn.net`, `cdn-assets.affirm.com`, `static-na.payments-amazon.com`, `js.authorize.net`, `applepay.cdn-apple.com`, `pay.google.com/gp/p/js/` |
| Sign-in providers | No | `cdn.auth0.com`, `alcdn.msauth.net`, `accounts.google.com/gsi/`, `appleid.cdn-apple.com` |
| Captchas and bot challenges | Yes | `challenges.cloudflare.com`, `hcaptcha.com`, `www.google.com/recaptcha/`, `www.gstatic.com/recaptcha/`, `recaptcha.net` |
| Library CDNs | Yes | `cdnjs.cloudflare.com`, `ajax.googleapis.com`, `code.jquery.com`, `stackpath.bootstrapcdn.com`, `cdn.tailwindcss.com`, `cdn.ampproject.org` |
| Generic file CDNs | No | `cloudfront.net`, `jsdelivr.net`, `unpkg.com`, `esm.sh`, `cdn.skypack.dev` |
| Maps | Yes | `maps.googleapis.com`, `maps.gstatic.com` |
| Hosted site builders | Yes | `cdn.shopify.com`, `static1.squarespace.com` |

Every entry covers `script` and third-party `sub_frame` requests, so both the widget script and its hosted frame load. Turning a category on adds exactly those hosts; turning it off removes them everywhere. Analytics, tag managers, ad networks, social SDKs, and identity domains stay blocked whether or not a category is on.

The four enabled-on-first-run categories are the challenge and content plumbing whose absence breaks ordinary pages: a login form with a Turnstile or reCAPTCHA widget, a docs site loading jQuery from cdnjs, a page with a Google Map, a Shopify storefront. Payment and sign-in widgets start off because they only appear at checkout or login, so a break there is easy to attribute and to fix by turning one switch on.

Generic file CDNs start off for the same reason, only in reverse: they host arbitrary third-party uploads, so allowing the host allows whatever is published there. jsDelivr serves any GitHub repository (`/gh/<owner>/<repo>@<ref>/…`), which is how anti-adblock bundles such as `cdn.jsdelivr.net/gh/ad-shield/e/index.js` reach pages; an extension that allowed the whole host would load the script that exists to defeat it. Library CDNs stay on because they serve published library builds rather than arbitrary uploads. If a specific site needs jsDelivr, either turn the category on or add one path under **Always-allowed hosts** (for example `https://cdn.jsdelivr.net/npm/`), which keeps `/gh/` blocked.

An origin entry (host plus `/`) covers the host, its subdomains, and every path. A deeper path ending in `/` covers every script below that path on the exact host: `accounts.google.com/gsi/` keeps the Google sign-in button working while `accounts.google.com` itself and the rest of that host stay blocked, `pay.google.com/gp/p/js/` does the same for Google Pay, and `www.google.com/recaptcha/` allows reCAPTCHA without allowing every Google script. `appleid.cdn-apple.com` and `cdn.auth0.com` are dedicated script hosts, not the providers' whole identity domains.

`cloudfront.net` matches any CloudFront distribution (`d111111abcdef8.cloudfront.net`), so it belongs with the generic file CDNs rather than the library CDNs — a site that loads its assets from CloudFront needs that category turned on.

Deliberately excluded from every category: `googletagmanager.com`, `google-analytics.com`, `doubleclick.net`, `connect.facebook.net`, `static.cloudflareinsights.com`, `cdn.segment.com`, `cdn.mxpnl.com`, `static.hotjar.com`, `cdn.onesignal.com`, and similar advertising, analytics, session-replay, and push-notification hosts. Settings also holds your own extra always-allowed hosts, which are added on top of the enabled categories.

## Blocked companies

Settings has a **Blocked companies** card. It blocklists whole companies by domain, ahead of every allow rule:

- **Headquartered in Israel** — on by default, 17 companies / 21 domains.
- **Founded in Israel, based elsewhere** — off by default, 12 companies / 12 domains.

Each entry names the company, its domains, and the reason it is listed (head office location, or founded in Israel with its legal home elsewhere), so the list can be audited. The list lives in [`src/lib/blocklist.ts`](src/lib/blocklist.ts).

A block rule matches every resource type except top-level navigation, first-party requests included, and it carries priority 5 — above every allow rule: an enabled allow category (3), a paused site (2), and the ordinary third-party block (1). Turning a category on therefore cannot re-enable a blocklisted domain, and pausing a site does not unblock one. `||wixstatic.com^` blocks a Wix site's own assets on that Wix site.

If you need one of those domains, add it under **Allow again** for that host; the rest of the company stays blocked. **Block everywhere** adds your own domains to the same list, and **Also block direct navigation** makes typing or clicking a blocked domain show the browser's blocked-page error instead of loading the page.

The user-visible consequence worth stating plainly: an enabled-on-default tier blocks these companies' scripts on every site, including their own sites, and the domains are also removed from the allow categories. Wix is not in any allow category.

## Browser support

| Browser | Minimum | Notes |
| --- | --- | --- |
| Chrome / Edge | Chrome 120 | Uses `declarativeNetRequest` with `domainType: "thirdParty"`. |
| Firefox | 140 | Manifest V3 event page. Firefox for Android requires 142. |
| Safari | 26 | Per-site pause uses `allowAllRequests`; per-script exceptions and embeds use `initiatorDomains`. |

Safari builds go through a generated Xcode project. The project generated by `safari-web-extension-packager` targets the installed macOS SDK; lower its deployment target only if you are not using per-script exceptions, since those require Safari 26+.

Header modification, query-transform redirects, and some resource types vary across browser versions. The extension is designed to fail soft: if a browser rejects those hardening rules, it retries with a reduced rule set and the content-script fallback still cleans the address bar and link clicks.

## Development

```bash
npm install
npm run dev            # Chrome dev build with HMR
npm run dev:firefox    # Firefox dev build
npm run dev:safari     # Safari MV3 dev build
```

To load a production build manually:

```bash
npm run build:chrome
# chrome://extensions -> Developer mode -> Load unpacked -> .output/chrome-mv3

npm run build:firefox
# about:debugging#/runtime/this-firefox -> Load Temporary Add-on
# -> .output/firefox-mv3/manifest.json

npm run build:safari
# then follow the Safari packaging steps below
```

## Build and test

```bash
npm run build:all      # Chrome, Firefox, and Safari MV3 builds
npm test               # unit tests (domains, rules, page classification, counters)
npm run test:e2e       # Playwright end-to-end test in Chromium
```

The first end-to-end run needs a Playwright browser:

```bash
npx playwright install chromium
```

The e2e server maps `site.test`, `api.site.test`, `cdn.test`, `widget.test`, `shop.test`, `wixstatic.com`, and `js.stripe.com` to `127.0.0.1` inside Chromium, and serves `js.stripe.com` over TLS because Chromium refuses plain HTTP for that HSTS-preloaded host. It verifies that:

1. A script from `cdn.test` is blocked on `site.test`.
2. The toolbar badge matches the page's blocked/modified action list.
3. A script from `api.site.test` (same registrable domain) still loads.
4. The page collector reports the page's script URLs to the extension.
5. Blocked scripts are counted locally and appear in the settings page.
6. Pausing `site.test` through the settings UI lets its third-party script load and stops its counters.
7. Turning protection off lets every script load.
8. Allowing a single script on `site.test` lets it load, and removing that exception blocks it again.
9. Allowing a whole script origin on `site.test` lets every path on that host load, and removing that exception blocks it again.
10. Allowing a host everywhere lets it load on every site, and removing it blocks it everywhere again.
11. A payment script stays blocked, and the payment server is never contacted, while the payment category is off.
12. Turning on the payment category in Settings loads that script on two different sites and keeps it loading across reloads, while the page's other third-party script stays blocked and the sign-in hosts stay out of the rule set.
13. On a fresh profile the shipped defaults allow the captcha, library-CDN, maps, and site-builder hosts and nothing else: a cdnjs script really loads from the CDN host while the tracker beside it is blocked, and turning the library-CDN category off blocks it again on the next load.
14. The setup page lists every category, saves a toggle, and makes the allowed script load afterwards.
15. Removing a paused site blocks it again.
16. Tracking parameters are removed from the initial navigation and from link clicks.
17. Third-party speculation links and `ping`/`attributionsrc` attributes are removed.
18. A third-party iframe loads only after clicking its placeholder, and the embed exception can be removed.
19. `Sec-GPC` is sent and toggling Referer removal removes the header from third-party requests.
20. A blocklisted company's script never reaches its server on any site, and stays blocked after that site is paused.
21. Turning the blocked-companies tier off removes that rule and lets the script load again.
22. An anti-adblock bundle at `cdn.jsdelivr.net/gh/ad-shield/e/index.js` never reaches its server on a fresh profile, and loads only after generic file CDNs are turned on.

## How it works

All behavior is expressed as declarative rules in [`src/lib/rules.ts`](src/lib/rules.ts), plus a small top-frame content script for DOM-level cleanup and click-to-load placeholders.

The core block rule covers scripts, and optionally beacons/reports and third-party subframes:

```json
{
  "id": 1,
  "priority": 1,
  "action": { "type": "block" },
  "condition": {
    "domainType": "thirdParty",
    "resourceTypes": ["script", "ping", "csp_report", "sub_frame"]
  }
}
```

For every paused site, a higher-priority rule allows the whole top-level frame hierarchy:

```json
{
  "id": 1000,
  "priority": 2,
  "action": { "type": "allowAllRequests" },
  "condition": {
    "urlFilter": "||example.com^",
    "resourceTypes": ["main_frame"]
  }
}
```

For every individual script or iframe exception, the highest-priority rule allows one normalized script URL or iframe origin when that site initiates it:

```json
{
  "id": 2000,
  "priority": 3,
  "action": { "type": "allow" },
  "condition": {
    "urlFilter": "|https://cdn.other.test/tracker.js",
    "initiatorDomains": ["example.com"],
    "resourceTypes": ["script"]
  }
}
```

An origin exception stores the origin with a trailing slash (`https://cdn.other.test/`). Because `urlFilter` is a prefix match, the same rule shape covers every script path on that host:

```json
{
  "id": 2000,
  "priority": 3,
  "action": { "type": "allow" },
  "condition": {
    "urlFilter": "|https://cdn.other.test/",
    "initiatorDomains": ["example.com"],
    "resourceTypes": ["script"]
  }
}
```

Always-allowed hosts use the same priority but omit `initiatorDomains`, so they apply on every site. Origin entries use the `||host^` domain anchor to cover subdomains, while path entries use a URL prefix. They cover scripts and third-party embeds, so captcha widgets and content iframes are not replaced by click-to-load:

```json
{
  "id": 6000,
  "priority": 3,
  "action": { "type": "allow" },
  "condition": {
    "urlFilter": "||cloudfront.net^",
    "resourceTypes": ["script", "sub_frame"]
  }
}
```

Hardening adds:
- redirect rules for known tracking parameters on `main_frame`/`sub_frame` GET navigations, split into small regex chunks to stay under browser regex limits;
- `modifyHeaders` rules for third-party `Referer`, third-party Client Hints, `X-Client-Data`, and `Sec-GPC`;
- iframe allow rules (`id` starting at `3000`) for click-to-load embeds.

The background rebuilds rules whenever settings change, after install, and when the background starts. If a browser rejects header or redirect rules, it retries with a reduced rule set and the content-script fallback continues to clean links and the current URL.

A lightweight content script runs on `http`/`https` pages. It reports script `src` values (plus `modulepreload` and `preload as=script` links) from the top frame, observes resource URLs through Resource Timing, captures `ping`/`attributionsrc` values before removing them, and applies the DOM half of Balanced hardening: click-to-load iframe placeholders, tracking-parameter cleanup, speculative-link removal, and `ping`/`attributionsrc` attribute removal. It does not read page text, form data, cookies, or request bodies. The background compares reported URLs against the current settings:

- the popup lists the third-party scripts and marks each as blocked or allowed;
- the settings page increments a local counter for each blocked script, once per page load.
- the content script builds the per-page **Blocked & modified** list from observable actions; only the total count is sent to the background for the toolbar badge, while action URLs are shared with the extension's popup.

“Third-party” follows the browser's definition: the request's registrable domain (eTLD+1) differs from the domain of the frame that initiated it. This means:

- `cdn.example.com` on `www.example.com` is **first-party** and loads.
- `cdn.other.test` on `example.com` is **third-party** and is blocked.
- A third-party **iframe** is replaced by a click-to-load placeholder by default; its own scripts do not load until you click **Load**. If click-to-load is disabled, the iframe and its own scripts are frame-relative first-party content.
- Inline scripts, `eval`, and JavaScript fetched as data and then executed are outside a declarative network blocker's reach.
- Domain-based detection is blind to CNAME cloaking and scripts proxied through the site's own domain. A tracker served from `tracker.example.com` looks first-party to the browser.
- Dynamic `import()` and worker scripts are blocked but are not represented as `<script>` elements, so they may not appear in the page list or counters.
- The page list and counters cover the top frame. A third-party script inside a third-party iframe is first-party to that iframe and is not counted.
- The list and counters are inferred from script URLs plus the current rules. They cannot see the browser's final network outcome, so a script that fails for another reason may still be labeled or counted as blocked.
- The toolbar badge and the popup's **Blocked & modified** list are inferred from what the page can observe: script elements, DOM `ping`/`attributionsrc` attributes, replaced iframes, Resource Timing entries, and URL cleanups. The badge counts the same actions as the list, so the two always agree. Requests the page cannot see — `sendBeacon`, CSP reports, dynamic `import()`, workers, and requests inside cross-origin iframes — are not counted.
- Header/redirect hardening depends on the browser's `declarativeNetRequest` implementation. Unsupported header or navigation-redirect rules are dropped, while the content-script fallback still cleans the address bar and link clicks.

## Safari packaging

```bash
npm run package:safari
```

This builds `.output/safari-mv3`, runs `safari-web-extension-packager`, and writes an Xcode project to `.output/safari/ScriptShredder/ScriptShredder.xcodeproj`. Then:

1. Open the project in Xcode.
2. Choose your development team under **Signing & Capabilities**.
3. Run the `ScriptShredder` scheme.
4. Enable the extension in **Safari → Settings → Extensions**.

The bundle identifier in `scripts/package-safari.sh` is a placeholder. Change it before publishing; the extension target is generated as `<bundle identifier>.Extension` and must stay prefixed by the app's identifier or Xcode rejects the embedded binary.

### iOS Safari (iPhone / iPad)

```bash
npm run package:safari:ios
# optional: npm run package:safari:ios -- com.yourname.scriptshredder
```

This writes an iOS-only Xcode project to `.output/safari-ios/ScriptShredder/ScriptShredder.xcodeproj` and sets the deployment target to iOS 26. The extension manifest also requires Safari 26, so older iOS versions are not supported without lowering both.

A Safari extension on iOS is delivered inside a containing app. It cannot be loaded unpacked or run from a dev server; the app must be signed and installed. Once installed it runs independently of the Mac.

**Free Apple ID (simplest, expires after 7 days)**

1. On the iPhone, enable **Settings → Privacy & Security → Developer Mode**, then restart and confirm.
2. Connect the iPhone, open the Xcode project, and select your personal team under **Signing & Capabilities** for both `ScriptShredder` and `ScriptShredder Extension`.
3. Choose the iPhone as the destination and press **Run**.
4. Trust the app on the iPhone under **Settings → General → VPN & Device Management**.
5. Open the ScriptShredder app once, then enable it in **Settings → Apps → Safari → Extensions** (or **Settings → Safari → Extensions** on older iOS).
6. Set **Website Access** to **Allow** so the content script and counters can run on every site. With **Ask**, Safari prompts per site and the page list may stay empty until you allow it.
7. You can disconnect the iPhone after the first install. The app stops launching when the free provisioning profile expires after 7 days; run it from Xcode again to renew.

**Paid Apple Developer Program**

- A normal development install is valid for about a year and can still be installed once from Xcode, then used untethered.
- **TestFlight** is the best option for installing or updating without a cable. Create an App Store Connect app record, archive and upload the build, add yourself as an internal tester, then install through the TestFlight app. Internal builds do not need App Review; builds expire after 90 days.
- **Ad Hoc** distribution (register the iPhone UDID, export an Ad Hoc IPA, install with Apple Configurator or an OTA manifest) is valid for about a year and needs no App Review, but has more setup than TestFlight.

To debug on the iPhone, enable **Safari → Develop** on the Mac and use **Develop → [your iPhone]** while the phone is connected or paired wirelessly.

## Project structure

```
src/
  entrypoints/
    background.ts        # Reconciles DNR rules, filters reported scripts, updates counters
    collector.content.ts # Top-frame script collector (no page text)
    popup/               # Toolbar popup (React)
    options/             # Full settings page (React)
    onboarding/          # First-run choice of allow categories (React)
  lib/
    domain.ts            # URL -> registrable domain and URL/origin normalization
    blocklist.ts         # Blocked companies, their domains, tiers, and user allow-again list
    categories.ts        # "Allow everywhere" categories, their hosts, and which ship on
                         #   (library CDNs on, generic file CDNs off)
    globalScripts.ts     # Always-allowed host matching and declarativeNetRequest filters
    pageScripts.ts       # Third-party classification and blocked-script filtering
    rules.ts             # DNR builder: blocking, pause, exceptions, headers, redirects
    settings.ts          # Settings, hardening policy, script/iframe/global exceptions
    stats.ts             # Local most-blocked-script counters
    tracking.ts          # Tracking-parameter list and URL cleanup
    messaging.ts         # Extension message types and helpers
    time.ts              # Count and relative-time formatting
    useSettings.ts       # React settings subscription hook
    useStats.ts          # React counters subscription hook
  components/            # Shared switch, icon, and script list
public/icon/             # Generated PNG icons
scripts/
  package-safari.sh      # Build + Xcode project generation
  render-icons.mjs       # Regenerates PNGs from icon.svg
tests/e2e/               # Playwright test and local test server
```

## Permissions

- `declarativeNetRequest` — block, allow, redirect, and modify headers on network requests without reading them.
- `storage` — store the on/off flag, paused sites, per-site script and embed exceptions, always-allowed hosts, enabled allow categories, hardening policy, and local counters.
- `activeTab` — read the current tab's domain when the popup opens and reload it after a change.
- Host access to `http`/`https` pages — the content script reads script/script-preload URLs and applies DOM hardening (iframe placeholders, tracking-parameter cleanup, speculative-link and ping-attribute removal). It does not read page text, form data, cookies, or request bodies.

The host permission is explicit because header modification and redirect rules require host access. Header and redirect support varies by browser; the extension retries with a reduced rule set when needed.

## Privacy

Everything runs locally. The only persisted data is the global on/off flag, paused domains, per-site script and iframe exceptions, always-allowed hosts, which allow categories are on, hardening toggles, and aggregate blocked-script counters, all in `browser.storage.local`. The content script sends script URLs and page context requests to the extension's own background worker, never to a server. ScriptShredder makes no network requests of its own and has no analytics, telemetry, accounts, or remote configuration. Removing tracking parameters and Referer/Client Hints is done at the browser request layer or in the page DOM, not by a proxy.

## Packaging

```bash
npm run zip            # Chrome and Firefox ZIPs in .output
npm run package:safari # Safari Xcode project
```

For Firefox, replace the placeholder Gecko ID in [`wxt.config.ts`](wxt.config.ts) and register it on AMO. The Firefox data-collection manifest declares `required: ["none"]`.

## License

GPL-3.0. See [LICENSE](LICENSE).
