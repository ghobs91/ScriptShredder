import { describe, expect, it, vi } from 'vitest';
import { applyBadgeCount, badgeText, type BadgeApi } from './badge';

function fakeBadgeApi(options: {
  perTabSupported: boolean;
  getBadgeTextThrows?: boolean;
  withoutReadback?: boolean;
}): BadgeApi & { perTab: string[]; global: string[] } {
  const perTab: string[] = [];
  const global: string[] = [];

  const api: BadgeApi & { perTab: string[]; global: string[] } = {
    perTab,
    global,
    setBadgeText: vi.fn(async (details: { tabId?: number; text: string }) => {
      if (details.tabId === undefined) {
        global.push(details.text);
        return;
      }
      if (options.perTabSupported) perTab.push(details.text);
    }),
  };

  if (!options.withoutReadback) {
    api.getBadgeText = vi.fn(async (details?: { tabId?: number }) => {
      if (options.getBadgeTextThrows) throw new Error('not supported');
      if (details?.tabId === undefined) return global.at(-1) ?? '';
      return options.perTabSupported ? (perTab.at(-1) ?? '') : '';
    });
  }

  return api;
}

describe('badgeText', () => {
  it('hides zero and floors fractions', () => {
    expect(badgeText(0)).toBe('');
    expect(badgeText(-3)).toBe('');
    expect(badgeText(2.9)).toBe('2');
  });

  it('caps long counts', () => {
    expect(badgeText(999)).toBe('999');
    expect(badgeText(1000)).toBe('999+');
  });
});

describe('applyBadgeCount', () => {
  it('keeps the per-tab badge when the browser supports it', async () => {
    const api = fakeBadgeApi({ perTabSupported: true });

    await applyBadgeCount(api, 42, 7);

    expect(api.perTab).toEqual(['7']);
    expect(api.global).toEqual([]);
  });

  it('falls back to the global badge when per-tab text is not stored', async () => {
    // Safari accepts the per-tab write, stores nothing, and draws one badge
    // for the whole toolbar item.
    const api = fakeBadgeApi({ perTabSupported: false });

    await applyBadgeCount(api, 42, 7);

    expect(api.perTab).toEqual([]);
    expect(api.global).toEqual(['7']);
  });

  it('falls back when the badge cannot be read back', async () => {
    const api = fakeBadgeApi({
      perTabSupported: true,
      getBadgeTextThrows: true,
    });

    await applyBadgeCount(api, 42, 3);

    expect(api.global).toEqual(['3']);
  });

  it('falls back when the browser has no read-back API', async () => {
    const api = fakeBadgeApi({ perTabSupported: true, withoutReadback: true });

    await applyBadgeCount(api, 42, 3);

    expect(api.global).toEqual(['3']);
  });

  it('clears both badges at zero', async () => {
    const api = fakeBadgeApi({ perTabSupported: false });

    await applyBadgeCount(api, 42, 0);

    expect(api.global).toEqual(['']);
  });

  it('clears the global badge too when the tab badge went away', async () => {
    const api = fakeBadgeApi({ perTabSupported: true });

    await applyBadgeCount(api, 42, 0);

    expect(api.perTab).toEqual(['']);
    expect(api.global).toEqual(['']);
  });

  it('ignores browsers without a badge API', async () => {
    await expect(applyBadgeCount(null, 42, 5)).resolves.toBeUndefined();
    await expect(applyBadgeCount(undefined, 42, 5)).resolves.toBeUndefined();
    await expect(applyBadgeCount({}, 42, 5)).resolves.toBeUndefined();
  });
});
