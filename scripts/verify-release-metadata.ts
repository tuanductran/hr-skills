import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

interface PackageManifest {
	version: string;
}

interface PluginManifest {
	version?: string;
}

interface MarketplaceManifest {
	version?: string;
	plugins: Array<{
		name: string;
		version?: string;
		skills: string[];
	}>;
}

export interface ReleaseMetadataSummary {
	version: string;
	pluginCount: number;
}

function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(message);
}

/**
 * Verify version and skill inventory consistency for a repository checkout.
 * The function intentionally uses only filesystem APIs so it also works
 * before workspace packages have been built (for example, on a release tag).
 */
export async function verifyReleaseMetadata(
	rootDir = resolve(import.meta.dir, '..'),
): Promise<ReleaseMetadataSummary> {
	const packageJson = JSON.parse(
		await readFile(join(rootDir, 'package.json'), 'utf8'),
	) as PackageManifest;
	const pluginJson = JSON.parse(
		await readFile(join(rootDir, 'plugin.json'), 'utf8'),
	) as PluginManifest;
	const marketplace = JSON.parse(
		await readFile(join(rootDir, '.claude-plugin/marketplace.json'), 'utf8'),
	) as MarketplaceManifest;

	const version = packageJson.version;
	assert(typeof version === 'string' && version.length > 0, 'Root package.json has no version');
	if (process.env['GITHUB_REF_TYPE'] === 'tag') {
		const tagName = process.env['GITHUB_REF_NAME'] ?? '';
		assert(
			tagName === `v${version}`,
			`Pushed tag ${tagName} does not match root package version v${version}`,
		);
	}
	assert(
		pluginJson.version === version,
		`plugin.json version ${String(pluginJson.version)} does not match root version ${version}`,
	);
	assert(
		marketplace.version === version,
		`Marketplace version ${String(marketplace.version)} does not match root version ${version}`,
	);

	const entries = marketplace.plugins;
	assert(Array.isArray(entries), 'Marketplace plugins must be an array');
	const names = entries.map((entry) => entry.name);
	const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
	assert(
		duplicates.length === 0,
		`Marketplace contains duplicate plugin names: ${[...new Set(duplicates)].join(', ')}`,
	);

	const versionMismatches = entries
		.filter((entry) => entry.version !== version)
		.map((entry) => entry.name);
	assert(
		versionMismatches.length === 0,
		`Marketplace entries have missing or mismatched versions: ${versionMismatches.join(', ')}`,
	);

	const pathMismatches = entries
		.filter((entry) => !Array.isArray(entry.skills) || entry.skills.length !== 1 || entry.skills[0] !== `./skills/${entry.name}`)
		.map((entry) => entry.name);
	assert(
		pathMismatches.length === 0,
		`Marketplace entries have unexpected skill paths: ${pathMismatches.join(', ')}`,
	);

	const skillNames = (await readdir(join(rootDir, 'skills'), { withFileTypes: true }))
		.filter((entry) => entry.isDirectory() && entry.name.startsWith('hr-'))
		.map((entry) => entry.name)
		.sort();
	const marketplaceNames = [...names].sort();
	const missingEntries = skillNames.filter((name) => !marketplaceNames.includes(name));
	const staleEntries = marketplaceNames.filter((name) => !skillNames.includes(name));
	assert(
		missingEntries.length === 0 && staleEntries.length === 0,
		`Marketplace inventory mismatch. Missing entries: ${missingEntries.join(', ') || 'none'}. Stale entries: ${staleEntries.join(', ') || 'none'}.`,
	);

	return { version, pluginCount: entries.length };
}

if (import.meta.main) {
	const summary = await verifyReleaseMetadata();
	console.log(
		`Release metadata verified: v${summary.version}, ${summary.pluginCount} marketplace entries.`,
	);
}
