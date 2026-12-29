import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as p from '@clack/prompts';
import { ROOT_DIR } from 'hr-skills-ref/server';
import * as v from 'valibot';
import { getHrSkills } from '../registry/discovery.js';
import { parseSkillMeta } from '../shared/helpers.js';
import { MarketplaceJsonSchema } from '../shared/schema.js';
import type { SkillMeta } from '../shared/types.js';
import { syncRouter } from './router.js';

/**
 * Sync the marketplace.json file.
 *
 * @param metas - Parsed metadata for every skill, used to rebuild the `plugins` list.
 * @param filePath - Path to `marketplace.json`. Defaults to `${ROOT_DIR}/.claude-plugin/marketplace.json`.
 * @returns Whether the file's contents changed.
 */
export async function syncMarketplace(
	metas: SkillMeta[],
	filePath?: string,
): Promise<boolean> {
	const path = filePath ?? join(ROOT_DIR, '.claude-plugin/marketplace.json');

	const raw = await readFile(path, 'utf8');

	let parsed: unknown;

	try {
		parsed = JSON.parse(raw);
	} catch (error) {
		throw new Error(`Invalid marketplace.json: ${String(error)}`);
	}

	const json = v.parse(MarketplaceJsonSchema, parsed);

	json.plugins = metas.map((meta) => ({
		name: meta.name,
		source: './',
		description: meta.description,
		skills: [`./skills/${meta.name}`],
	}));

	const updated = `${JSON.stringify(json, null, 2)}\n`;

	if (updated === raw) {
		return false;
	}

	await writeFile(path, updated);

	return true;
}

/**
 * Keep root `plugin.json` version in sync with root `package.json`.
 *
 * @param packagePath - Path to root `package.json`. Defaults to `${ROOT_DIR}/package.json`.
 * @param pluginPath - Path to root `plugin.json`. Defaults to `${ROOT_DIR}/plugin.json`.
 * @returns Whether `plugin.json` was updated.
 */
export async function syncPluginVersion(
	packagePath?: string,
	pluginPath?: string,
): Promise<boolean> {
	const pkgPath = packagePath ?? join(ROOT_DIR, 'package.json');
	const targetPath = pluginPath ?? join(ROOT_DIR, 'plugin.json');

	const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as { version: string };
	const raw = await readFile(targetPath, 'utf8');
	const plugin = JSON.parse(raw) as { version?: string; [key: string]: unknown };

	if (plugin.version === pkg.version) {
		return false;
	}

	plugin.version = pkg.version;
	await writeFile(targetPath, `${JSON.stringify(plugin, null, '\t')}\n`, 'utf8');
	return true;
}

/**
 * Sync the HR skills project: regenerates `marketplace.json` and the root
 * `SKILL.md` routing table from the skills currently on disk.
 * Does not touch `plugin.json` version — versions only update via changesets (`bun run release`).
 *
 * @returns Resolves once both files have been synced.
 */
export async function sync(): Promise<void> {
	p.intro('Syncing HR skills project...');

	const skillNames = await getHrSkills();
	p.log.info(`Discovered ${skillNames.length} HR skills`);

	const metas = await Promise.all(skillNames.map(parseSkillMeta));
	const marketplaceChanged = await syncMarketplace(metas);

	if (marketplaceChanged) p.log.success('Updated marketplace.json');
	else p.log.info('marketplace.json already in sync');

	const routerResult = await syncRouter();

	if (routerResult.changed) p.log.success('Updated root SKILL.md router');
	else p.log.info('Root SKILL.md router already in sync');

	p.log.success('Sync complete');
	p.outro('Done');
}

if (import.meta.main) {
	if (process.argv.includes('--version-only')) {
		const changed = await syncPluginVersion();
		console.log(
			changed
				? 'Updated plugin.json version'
				: 'plugin.json version already in sync',
		);
	} else {
		await sync();
	}
}
