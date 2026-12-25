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
 * Sync the marketplace.json file without changing release versions.
 *
 * Existing plugin versions are preserved by plugin name. Release versions are
 * updated only by the explicit release metadata sync command after Changesets
 * has versioned the root package.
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
	const existingVersions = new Map(
		json.plugins.flatMap((plugin) =>
			plugin.version ? [[plugin.name, plugin.version] as const] : [],
		),
	);

	json.plugins = metas.map((meta) => ({
		name: meta.name,
		source: './',
		description: meta.description,
		...(existingVersions.has(meta.name)
			? { version: existingVersions.get(meta.name) }
			: {}),
		skills: [`./skills/${meta.name}`],
	}));

	const updated = `${JSON.stringify(json, null, 2)}\n`;
	if (updated === raw) return false;
	await writeFile(path, updated);
	return true;
}

/**
 * Synchronize Claude plugin versions from the Changesets-versioned root
 * package. This function is intentionally excluded from ordinary `sync`.
 */
export async function syncReleaseVersions(
	packagePath?: string,
	pluginPath?: string,
	marketplacePath?: string,
): Promise<boolean> {
	const pkgPath = packagePath ?? join(ROOT_DIR, 'package.json');
	const manifestPath = pluginPath ?? join(ROOT_DIR, 'plugin.json');
	const catalogPath =
		marketplacePath ?? join(ROOT_DIR, '.claude-plugin/marketplace.json');

	const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as { version: string };
	const version = pkg.version;
	const semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
	const prerelease = semverPattern.exec(version)?.[4];
	const invalidNumericPrerelease = prerelease
		?.split('.')
		.some((identifier) => /^\d+$/.test(identifier) && identifier.length > 1 && identifier.startsWith('0'));
	if (!semverPattern.test(version) || invalidNumericPrerelease) {
		throw new Error(`Invalid root package version: ${version}`);
	}

	let changed = false;
	const manifestRaw = await readFile(manifestPath, 'utf8');
	const manifest = JSON.parse(manifestRaw) as {
		version?: string;
		[key: string]: unknown;
	};
	if (manifest.version !== version) {
		manifest.version = version;
		await writeFile(
			manifestPath,
			`${JSON.stringify(manifest, null, '\t')}\n`,
			'utf8',
		);
		changed = true;
	}

	const catalogRaw = await readFile(catalogPath, 'utf8');
	const catalog = v.parse(MarketplaceJsonSchema, JSON.parse(catalogRaw));
	let catalogChanged = false;
	if (catalog.version !== version) {
		catalog.version = version;
		catalogChanged = true;
	}
	for (const plugin of catalog.plugins) {
		if (plugin.version !== version) {
			plugin.version = version;
			catalogChanged = true;
		}
	}
	if (catalogChanged) {
		await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
	}
	changed ||= catalogChanged;
	return changed;
}

/**
 * Sync source-derived marketplace entries and the root SKILL.md router.
 * Release version metadata is deliberately not changed here.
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

if (import.meta.main) await sync();
