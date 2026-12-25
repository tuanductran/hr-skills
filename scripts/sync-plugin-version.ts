#!/usr/bin/env bun
/**
 * Keep root plugin.json version in sync with root package.json version.
 * Intended to run right after `changeset version` inside `bun run release`
 * so changesets/action commits the updated plugin.json into the Version PR.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_JSON_PATH = path.join(ROOT, 'package.json');
const PLUGIN_JSON_PATH = path.join(ROOT, 'plugin.json');

const pkg = JSON.parse(await readFile(PACKAGE_JSON_PATH, 'utf8')) as { version: string };
const plugin = JSON.parse(await readFile(PLUGIN_JSON_PATH, 'utf8')) as {
	version?: string;
	[key: string]: unknown;
};

if (plugin.version === pkg.version) {
	console.log(`plugin.json version is already ${pkg.version}`);
} else {
	plugin.version = pkg.version;
	await writeFile(PLUGIN_JSON_PATH, `${JSON.stringify(plugin, null, '\t')}\n`, 'utf8');
	console.log(`Updated plugin.json version to ${pkg.version}`);
}
