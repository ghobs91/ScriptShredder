export type BadgeApi = {
  setBadgeText?: (details: { tabId?: number; text: string }) => Promise<void>;
  getBadgeText?: (details?: { tabId?: number }) => Promise<string>;
  setBadgeBackgroundColor?: (details: { color: string }) => Promise<void>;
};

export function badgeText(count: number): string {
  const value = Math.floor(count);
  if (value <= 0) return '';
  return value > 999 ? '999+' : String(value);
}

/**
 * Shows a per-page count on the toolbar icon.
 *
 * Chromium keeps badge text per tab. Browsers that draw a single badge for the
 * whole toolbar item (Safari) accept the per-tab write and store nothing, which
 * used to leave the icon blank. Read the value back and fall back to the global
 * badge so the count is visible everywhere.
 */
export async function applyBadgeCount(
  api: BadgeApi | null | undefined,
  tabId: number,
  count: number,
): Promise<void> {
  if (!api?.setBadgeText) return;

  const text = badgeText(count);
  await api.setBadgeText({ tabId, text });

  // An empty value is the "no count" state, which reads back as '' even when
  // the per-tab write was dropped, so clearing always writes both scopes.
  if (!text) {
    await api.setBadgeText({ text });
    return;
  }

  try {
    const stored = await api.getBadgeText?.({ tabId });
    if (stored === text) return;
  } catch {
    // Reading the badge back is optional in some browsers.
  }

  await api.setBadgeText({ text });
}
