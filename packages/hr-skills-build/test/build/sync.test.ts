import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SkillMeta } from '../../src/client/shared/types.js';
import {
	syncMarketplace,
	syncReleaseVersions,
} from '../../src/server/build/sync.js';

describe('syncMarketplace()', () => {
	let tempDir: string;
	let tempMarketplacePath: string;

	beforeEach(() => {
		tempDir = join(tmpdir(), `sync-test-${Date.now()}`);
		mkdirSync(tempDir, { recursive: true });
		tempMarketplacePath = join(tempDir, 'marketplace.json');
		const initialJson = {
			$schema: 'https://json.schemastore.org/claude-code-marketplace.json',
			name: 'Test Plugin',
			description: 'A test plugin.',
			owner: { name: 'Test Owner', email: 'test@example.com' },
			plugins: [],
		};
		writeFileSync(tempMarketplacePath, JSON.stringify(initialJson, null, 2), 'utf8');
	});

	afterEach(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	const metas: SkillMeta[] = [{
		name: 'hr-test-one',
		description: 'First test description',
		coverage: 'Test coverage',
		scopeSentence: 'Test scope sentence',
		triggerPhrases: [],
		supportedTasks: [],
	}];

	it('updates plugin entries while preserving marketplace metadata', async () => {
		const changed = await syncMarketplace(metas, tempMarketplacePath);
		expect(changed).toBe(true);
		const updatedJson = JSON.parse(await readFile(tempMarketplacePath, 'utf8'));
		expect(updatedJson.$schema).toBe('https://json.schemastore.org/claude-code-marketplace.json');
		expect(updatedJson.owner).toEqual({ name: 'Test Owner', email: 'test@example.com' });
		expect(updatedJson.plugins).toEqual([{
			name: 'hr-test-one',
			source: './',
			description: 'First test description',
			skills: ['./skills/hr-test-one'],
		}]);
	});

	it('returns false when entries are already in sync', async () => {
		await syncMarketplace(metas, tempMarketplacePath);
		expect(await syncMarketplace(metas, tempMarketplacePath)).toBe(false);
	});

	it('preserves plugin versions during ordinary sync', async () => {
		const initial = JSON.parse(await readFile(tempMarketplacePath, 'utf8'));
		initial.plugins = [{ name: 'hr-test-one', source: './', description: 'First test description', version: '1.4.0', skills: ['./skills/hr-test-one'] }];
		writeFileSync(tempMarketplacePath, JSON.stringify(initial, null, 2), 'utf8');
		await syncMarketplace(metas, tempMarketplacePath);
		const updated = JSON.parse(await readFile(tempMarketplacePath, 'utf8'));
		expect(updated.plugins[0].version).toBe('1.4.0');
	});

	it('throws for invalid marketplace schema', async () => {
		writeFileSync(tempMarketplacePath, JSON.stringify({
			name: 'Test Plugin',
			description: 'A test plugin.',
			owner: { name: 'Test Owner', email: 'not-an-email' },
			plugins: 'invalid',
		}), 'utf8');
		await expect(syncMarketplace([], tempMarketplacePath)).rejects.toThrow();
	});

	it('throws for invalid marketplace JSON', async () => {
		writeFileSync(tempMarketplacePath, '{ invalid json', 'utf8');
		await expect(syncMarketplace([], tempMarketplacePath)).rejects.toThrow();
	});
});

describe('syncReleaseVersions()', () => {
	let tempDir: string;
	let packagePath: string;
	let pluginPath: string;
	let marketplacePath: string;

	beforeEach(() => {
		tempDir = join(tmpdir(), `release-sync-test-${Date.now()}`);
		mkdirSync(tempDir, { recursive: true });
		packagePath = join(tempDir, 'package.json');
		pluginPath = join(tempDir, 'plugin.json');
		marketplacePath = join(tempDir, 'marketplace.json');
		writeFileSync(packagePath, JSON.stringify({ version: '2.0.0' }));
		writeFileSync(pluginPath, JSON.stringify({ name: 'hr-skills', version: '1.4.0' }));
		writeFileSync(marketplacePath, JSON.stringify({
			$schema: 'https://json.schemastore.org/claude-code-marketplace.json',
			name: 'hr-skills',
			description: 'Test marketplace',
			owner: { name: 'Test Owner', email: 'test@example.com' },
			plugins: [{ name: 'hr-test-one', source: './', description: 'Test', skills: ['./skills/hr-test-one'] }],
		}));
	});

	afterEach(() => rmSync(tempDir, { recursive: true, force: true }));

	it('updates plugin and marketplace versions from the versioned root package', async () => {
		expect(await syncReleaseVersions(packagePath, pluginPath, marketplacePath)).toBe(true);
		const plugin = JSON.parse(await readFile(pluginPath, 'utf8'));
		const marketplace = JSON.parse(await readFile(marketplacePath, 'utf8'));
		expect(plugin.version).toBe('2.0.0');
		expect(marketplace.version).toBe('2.0.0');
		expect(marketplace.plugins[0].version).toBe('2.0.0');
	});

	it('is idempotent when release versions already match', async () => {
		writeFileSync(packagePath, JSON.stringify({ version: '1.4.0' }));
		writeFileSync(pluginPath, JSON.stringify({ name: 'hr-skills', version: '1.4.0' }));
		const marketplace = JSON.parse(await readFile(marketplacePath, 'utf8'));
		marketplace.version = '1.4.0';
		marketplace.plugins[0].version = '1.4.0';
		writeFileSync(marketplacePath, JSON.stringify(marketplace));
		expect(await syncReleaseVersions(packagePath, pluginPath, marketplacePath)).toBe(false);
	});

	it('rejects invalid SemVer versions', async () => {
		for (const version of ['01.2.3', '1.2.3-', '1.2.3+', '1.2', '1.2.3-alpha.01']) {
			writeFileSync(packagePath, JSON.stringify({ version }));
			await expect(
				syncReleaseVersions(packagePath, pluginPath, marketplacePath),
			).rejects.toThrow(`Invalid root package version: ${version}`);
		}
	});
});
