#!/usr/bin/env node
/**
 * Patch a generated Safari Web Extension Xcode project.
 *
 * `safari-web-extension-packager` emits either the legacy OpenStep
 * `project.pbxproj` (KEY = value;) or the newer JSON `project.xcproj`
 * ("KEY": "value",) depending on the Xcode version. A patch written for one
 * format silently does nothing on the other, which is how a project ends up
 * signed with the wrong bundle identifier or deployment target.
 *
 * Usage:
 *   node scripts/patch-ios-project.mjs <project-file> [options]
 *
 * Options:
 *   --app-id <id>              App bundle identifier. The extension target gets
 *                              `<id>.Extension`, as Xcode requires for embedded
 *                              binaries.
 *   --deployment-target <ver>  IPHONEOS_DEPLOYMENT_TARGET for every target.
 *   --team-id <id>             DEVELOPMENT_TEAM for every target.
 *   --build-number <n>         CURRENT_PROJECT_VERSION for every target.
 *   --marketing-version <ver>  MARKETING_VERSION for every target.
 */
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const [projectPath, ...rest] = argv;
  const options = {};
  for (let i = 0; i < rest.length; i += 2) {
    const key = rest[i];
    const value = rest[i + 1];
    if (!key?.startsWith('--') || value === undefined) {
      throw new Error(`Unexpected argument: ${key ?? '(missing)'}`);
    }
    options[key.slice(2)] = value;
  }
  return { projectPath, options };
}

/** Locate the project file, whichever format this Xcode writes. */
export function resolveProjectFile(projectPath) {
  const candidates = ['project.pbxproj', 'project.xcproj'].map((name) =>
    path.join(projectPath, name),
  );
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error(
      `No project.pbxproj or project.xcproj in ${projectPath}; the project ` +
        'was not generated correctly.',
    );
  }
  return found;
}

/** Which target owns the build settings at `offset`. */
function targetAt(source, offset) {
  // INFOPLIST_FILE comes immediately before PRODUCT_BUNDLE_IDENTIFIER inside a
  // target's build settings, in both formats.
  const window = source.slice(Math.max(0, offset - 4000), offset);
  const matches = [...window.matchAll(/INFOPLIST_FILE"?\s*[:=]\s*"?([^";,]+)/g)];
  const infoplist = (matches.at(-1)?.[1] ?? '').toLowerCase();
  return infoplist.includes('extension') ? 'extension' : 'application';
}

/**
 * Rewrite one build setting in both formats. `value` may be a function of
 * (currentValue, target) so per-target keys can differ.
 */
function setSetting(source, key, value) {
  const patterns = [
    new RegExp(`(${key} = )("[^"]*"|[^;]*)(;)`, 'g'),
    new RegExp(`("${key}": )("[^"]*")(,)`, 'g'),
  ];
  let changed = 0;

  let next = source;
  for (const pattern of patterns) {
    next = next.replace(pattern, (match, prefix, current, suffix, offset) => {
      changed += 1;
      const quoted = current.startsWith('"');
      const raw = quoted ? current.slice(1, -1) : current;
      const updated =
        typeof value === 'function' ? value(raw, targetAt(source, offset)) : value;
      return `${prefix}${quoted ? `"${updated}"` : updated}${suffix}`;
    });
  }
  return { source: next, changed };
}

function addTeam(source, teamId) {
  if (/"?DEVELOPMENT_TEAM"?\s*[:=]/.test(source)) {
    return setSetting(source, 'DEVELOPMENT_TEAM', teamId).source;
  }
  const json = /"build-settings"\s*:/.test(source);
  const pattern = json
    ? /(\n(\s*)"CODE_SIGN_STYLE": "[^"]*",)/g
    : /(\n(\s*)CODE_SIGN_STYLE = [^;]*;)/g;
  return source.replace(pattern, (match, _settings, indent) =>
    json
      ? `${match}\n${indent}"DEVELOPMENT_TEAM": "${teamId}",`
      : `${match}\n${indent}DEVELOPMENT_TEAM = ${teamId};`,
  );
}

function main() {
  const { projectPath, options } = parseArgs(process.argv.slice(2));
  if (!projectPath) throw new Error('Missing project path argument');

  const projectFile = resolveProjectFile(path.resolve(projectPath));
  const source = fs.readFileSync(projectFile, 'utf8');
  let next = source;
  const applied = [];

  const appId = options['app-id'];
  if (appId) {
    const result = setSetting(next, 'PRODUCT_BUNDLE_IDENTIFIER', (_current, target) =>
      target === 'extension' ? `${appId}.Extension` : appId,
    );
    if (result.changed < 2) {
      throw new Error(
        `Expected an app and an extension PRODUCT_BUNDLE_IDENTIFIER in ` +
          `${projectFile}, found ${result.changed}.`,
      );
    }
    next = result.source;
    applied.push(`bundle ids: ${appId} + ${appId}.Extension`);
  }

  for (const [option, key, label] of [
    ['deployment-target', 'IPHONEOS_DEPLOYMENT_TARGET', 'deployment target'],
    ['build-number', 'CURRENT_PROJECT_VERSION', 'build number'],
    ['marketing-version', 'MARKETING_VERSION', 'marketing version'],
  ]) {
    const value = options[option];
    if (!value) continue;
    const result = setSetting(next, key, value);
    if (result.changed === 0) {
      throw new Error(`No ${key} found in ${projectFile}`);
    }
    next = result.source;
    applied.push(`${label}: ${value}`);
  }

  if (options['team-id']) {
    next = addTeam(next, options['team-id']);
    applied.push(`development team: ${options['team-id']}`);
  }

  if (next === source) throw new Error(`Nothing was patched in ${projectFile}`);

  fs.writeFileSync(projectFile, next);
  console.log(`Patched ${projectFile}`);
  for (const line of applied) console.log(`  · ${line}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
