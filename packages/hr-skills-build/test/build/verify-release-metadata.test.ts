import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyReleaseMetadata } from '../../../../scripts/verify-release-metadata.js';

describe('verifyReleaseMetadata()', () => {
	let rootDir: string;

	beforeEach(() => {
		rootDir = join(tmpdir(), `verify-release-metadata-${crypto.randomUUID()}`);
		mkdirSync(join(rootDir, 'skills/hr-test-one'), { recursive: true });
		mkdirSync(join(rootDir, '.claude-plugin'), { recursive: true });
		writeFileSync(join(rootDir, 'package.json'), JSON.stringify({ version: '1.4.0' }));
		writeFileSync(join(rootDir, 'plugin.json'), JSON.stringify({ version: '1.4.0' }));
		writeFileSync(
			join(rootDir, '.claude-plugin/marketplace.json'),
			JSON.stringify({
				version: '1.4.0',
				plugins: [{
					name: 'hr-test-one',
					version: '1.4.0',
					skills: ['./skills/hr-test-one'],
				}],
			}),
		);
	});

	afterEach(() => rmSync(rootDir, { recursive: true, force: true }));

	it('accepts matching versions and marketplace inventory', async () => {
		expect(await verifyReleaseMetadata(rootDir)).toEqual({
			version: '1.4.0',
			pluginCount: 1,
		});
	});

	it('rejects a stale root plugin manifest version', async () => {
		writeFileSync(join(rootDir, 'plugin.json'), JSON.stringify({ version: '1.3.0' }));
		await expect(verifyReleaseMetadata(rootDir)).rejects.toThrow(
			'plugin.json version 1.3.0 does not match root version 1.4.0',
		);
	});

	it('rejects a missing marketplace entry version', async () => {
		const path = join(rootDir, '.claude-plugin/marketplace.json');
		const marketplace = JSON.parse(await Bun.file(path).text());
		delete marketplace.plugins[0].version;
		writeFileSync(path, JSON.stringify(marketplace));
		await expect(verifyReleaseMetadata(rootDir)).rejects.toThrow(
			'Marketplace entries have missing or mismatched versions',
		);
	});

	it('rejects marketplace entries that do not match skill directories', async () => {
		const path = join(rootDir, '.claude-plugin/marketplace.json');
		const marketplace = JSON.parse(await Bun.file(path).text());
		marketplace.plugins[0].name = 'hr-removed-skill';
		marketplace.plugins[0].skills = ['./skills/hr-removed-skill'];
		writeFileSync(path, JSON.stringify(marketplace));
		await expect(verifyReleaseMetadata(rootDir)).rejects.toThrow(
			'Marketplace inventory mismatch',
		);
	});

	it('rejects an unexpected skill component path', async () => {
		const path = join(rootDir, '.claude-plugin/marketplace.json');
		const marketplace = JSON.parse(await Bun.file(path).text());
		marketplace.plugins[0].skills = ['./skills/not-the-plugin'];
		writeFileSync(path, JSON.stringify(marketplace));
		await expect(verifyReleaseMetadata(rootDir)).rejects.toThrow(
			'Marketplace entries have unexpected skill paths',
		);
	});
});
