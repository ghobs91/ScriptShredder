import { useState } from 'react';
import { browser } from 'wxt/browser';
import { ShieldIcon } from '../../components/icons';
import { Toggle } from '../../components/Toggle';
import {
  ALLOW_CATEGORIES,
  type AllowCategoryId,
} from '../../lib/categories';
import { requestRuleSync } from '../../lib/messaging';
import { updateSettings, type Settings } from '../../lib/settings';
import { useSettings } from '../../lib/useSettings';

type Message = {
  tone: 'error' | 'success';
  text: string;
};

function formatHost(host: string): string {
  return host.endsWith('/') ? `${host.slice(0, -1)}*` : host;
}

export function App() {
  const [settings, setSettings] = useSettings();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [finished, setFinished] = useState(false);

  if (!settings) {
    return (
      <main className="onboarding">
        <p className="note">Loading ScriptShredder…</p>
      </main>
    );
  }

  const commit = async (
    change: (current: Settings) => Settings,
  ): Promise<Settings | null> => {
    setBusy(true);
    setMessage(null);

    try {
      const next = await updateSettings(change);
      setSettings(next);
      await requestRuleSync();
      return next;
    } catch {
      setMessage({
        tone: 'error',
        text: 'Could not save that choice. Try again.',
      });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const toggleCategory = async (id: AllowCategoryId) => {
    if (busy) return;

    await commit((current) => ({
      ...current,
      categories: {
        ...current.categories,
        [id]: !current.categories[id],
      },
    }));
  };

  const finish = async () => {
    if (busy) return;

    const next = await commit((current) => ({ ...current, onboarded: true }));
    if (next) setFinished(true);
  };

  const openSettings = () => {
    void browser.tabs.create({
      url: browser.runtime.getURL('/options.html'),
    });
    window.close();
  };

  if (finished) {
    return (
      <main className="onboarding">
        <header className="onboarding-header">
          <span className="brand-mark" aria-hidden="true">
            <ShieldIcon />
          </span>
          <div>
            <h1>ScriptShredder</h1>
            <p>Setup complete</p>
          </div>
        </header>

        <section className="intro">
          <p className="eyebrow">You’re protected</p>
          <h2>Third-party scripts stay blocked everywhere.</h2>
          <p className="lede">
            {enabledLabels(settings).length === 0
              ? 'No categories are allowed across sites. If a checkout or sign-in breaks, allow that category in Settings — or allow a single host from the popup on that site.'
              : `${formatList(enabledLabels(settings))} may load on every site. Everything else is still blocked until you allow it.`}
          </p>
        </section>

        <div className="onboarding-actions">
          <button type="button" className="primary" onClick={openSettings}>
            Open settings
          </button>
          <button type="button" className="secondary" onClick={() => window.close()}>
            Done
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="onboarding">
      <header className="onboarding-header">
        <span className="brand-mark" aria-hidden="true">
          <ShieldIcon />
        </span>
        <div>
          <h1>ScriptShredder</h1>
          <p>First-run setup</p>
        </div>
        <span className="build-tag">Local only · no accounts</span>
      </header>

      <section className="intro">
        <p className="eyebrow">Choose what may load everywhere</p>
        <h2>Block third-party scripts, keep the parts that break.</h2>
        <p className="lede">
          ScriptShredder blocks scripts that come from another site. Some
          widgets are third-party everywhere they appear, so blocking them
          breaks the page. Captchas, library CDNs, maps, and site-builder
          assets are on already, because ordinary pages depend on them.
          Payment and sign-in widgets start off — allow them if you want
          checkout and login to work on every site. Generic file CDNs such as
          jsDelivr and CloudFront also start off: they host arbitrary uploads,
          so allowing them allows anti-adblock and tracking bundles too.
          Anything you leave off stays blocked, and you can change this later
          in Settings.
        </p>
      </section>

      {message ? (
        <p
          className={`message is-${message.tone}`}
          role={message.tone === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      ) : null}

      <div className="choices">
        {ALLOW_CATEGORIES.map((category) => {
          const checked = settings.categories[category.id];

          return (
            <section className="choice" key={category.id}>
              <div className="choice-main">
                <div className="choice-copy">
                  <h3>
                    {category.label}
                    <span className="choice-count">
                      {category.hosts.length} hosts
                    </span>
                    {category.defaultEnabled ? (
                      <span className="choice-flag">on by default</span>
                    ) : null}
                  </h3>
                  <p className="note">{category.rationale}</p>
                </div>
                <Toggle
                  checked={checked}
                  onChange={() => void toggleCategory(category.id)}
                  disabled={busy}
                  label={`${checked ? 'Stop allowing' : 'Allow'} ${category.label.toLowerCase()} on every site`}
                />
              </div>

              <details className="choice-hosts">
                <summary>
                  {checked ? 'Allowed on every site' : 'Blocked'}
                </summary>
                <ul className="host-list">
                  {category.hosts.map((host) => (
                    <li key={host} className="mono">
                      {formatHost(host)}
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          );
        })}
      </div>

      <section className="choice choice-static">
        <div className="choice-copy">
          <h3>Everything else stays blocked</h3>
          <p className="note">
            Analytics, ad, session-replay, tag-manager, and other third-party
            scripts are not part of these categories and remain blocked on
            every site. Pause a site or allow a host from the popup when
            something else breaks.
          </p>
        </div>
      </section>

      <div className="onboarding-actions">
        <button
          type="button"
          className="primary"
          onClick={() => void finish()}
          disabled={busy}
        >
          Save and finish
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => window.close()}
          disabled={busy}
        >
          Skip for now
        </button>
      </div>
    </main>
  );
}

function enabledLabels(settings: Settings): string[] {
  return ALLOW_CATEGORIES.filter(
    (category) => settings.categories[category.id],
  ).map((category) => category.label.toLowerCase());
}

function formatList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';

  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}
