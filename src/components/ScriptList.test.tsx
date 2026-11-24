import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { describePageScripts, type PageScript } from '../lib/pageScripts';
import { DEFAULT_BLOCKLIST } from '../lib/blocklist';
import { DEFAULT_CATEGORY_SETTINGS } from '../lib/categories';
import { DEFAULT_HARDENING, type Settings } from '../lib/settings';
import { ScriptList } from './ScriptList';

const pageUrl = 'https://github.com/';
const rawScripts = [
  'https://github.githubassets.com/assets/a.js',
  'https://github.githubassets.com/assets/b.js',
  'https://cdn.other.test/tracker.js',
];

function settings(patch: Partial<Settings> = {}): Settings {
  return {
    enabled: true,
    pausedSites: [],
    scriptExceptions: [],
    iframeExceptions: [],
    globalScriptExceptions: [],
    categories: { ...DEFAULT_CATEGORY_SETTINGS },
  blocklist: { ...DEFAULT_BLOCKLIST, tiers: { ...DEFAULT_BLOCKLIST.tiers }, hosts: [], allowed: [] },
    onboarded: false,
    hardening: { ...DEFAULT_HARDENING },
    ...patch,
  };
}

function renderScripts(scripts: PageScript[]) {
  return renderToStaticMarkup(
    <ScriptList
      scripts={scripts}
      loading={false}
      error={false}
      disabled={false}
      busy={false}
      onToggle={() => {}}
      onToggleHost={() => {}}
      onAllowEverywhere={() => {}}
      onRefresh={() => {}}
      onReload={() => {}}
    />,
  );
}

function render(value: Settings) {
  return renderScripts(describePageScripts(pageUrl, rawScripts, value));
}

describe('ScriptList', () => {
  it('groups scripts by host behind one Allow all action', () => {
    const html = render(settings());

    expect(html).toContain('github.githubassets.com');
    expect(html).toContain('2 scripts');
    expect(html.match(/Allow all/g)).toHaveLength(2);
    expect(html.match(/Everywhere/g)).toHaveLength(2);
    expect(html).toContain('Paths (2)');
    expect(html).not.toContain('Block all');
  });

  it('marks globally allowed hosts and hides per-site actions', () => {
    const html = render(
      settings({
        globalScriptExceptions: ['https://github.githubassets.com/'],
      }),
    );

    expect(html).toContain('All sites');
    // Only the non-global cdn.other.test group keeps per-site actions.
    expect(html.match(/Everywhere/g)).toHaveLength(1);
    expect(html.match(/Allow all/g)).toHaveLength(1);
  });

  it('offers Block all and hides per-path controls for an allowed host', () => {
    const html = render(
      settings({
        scriptExceptions: [
          {
            site: 'github.com',
            script: 'https://github.githubassets.com/',
          },
        ],
      }),
    );

    expect(html.match(/Block all/g)).toHaveLength(1);
    expect(html.match(/>Allow all</g)).toHaveLength(1);
    expect(html.match(/>Allow</g)).toBeNull();
  });

  // The host used to share one flex row with the badge and both buttons, which
  // left roughly a third of the card for it and truncated most hosts. It now has
  // a row of its own; the path shares the second row with the buttons.
  it('puts the host and badge on their own row above path and actions', () => {
    const html = render(settings());
    const rowOpen = '<div class="script-row">';
    const firstRow = html.indexOf(rowOpen);
    const secondRow = html.indexOf(rowOpen, firstRow + 1);
    const headerEnd = Math.min(
      ...[html.indexOf('<details', secondRow), html.indexOf('</li>', secondRow)].filter(
        (index) => index !== -1,
      ),
    );

    const hostRow = html.slice(firstRow, secondRow);
    const pathRow = html.slice(secondRow, headerEnd);

    expect(hostRow).toContain('class="script-host"');
    expect(hostRow).toContain('script-badge');
    expect(hostRow).not.toContain('script-toggle');

    expect(pathRow).toContain('class="script-path"');
    expect(pathRow).toContain('script-toggle');
    expect(pathRow).not.toContain('class="script-host"');
  });
});
