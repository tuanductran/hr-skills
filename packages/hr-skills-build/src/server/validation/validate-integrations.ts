import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import * as p from '@clack/prompts';
import { type CliUsage, runCli } from '../build/cli-bootstrap.js';
import { buildRegistry, loadRelevanceSignalTable } from '../registry/registry.js';
import { SKILL_LINK_REGEX } from '../shared/constants.js';
import { discoverSkills } from '../shared/helpers.js';
import { ROOT_DIR } from '../shared/root.js';
import type { SkillValidationIssue } from '../shared/types.js';
import {
	validateRegistryConsistency,
	validateRelatedSkillsAgainstSignals,
} from './validate-registry.js';

const USAGE: CliUsage = {
	title: 'Validate HR Skills Integrations',
	usage: 'bun run validate:integrations',
	example: 'bun run validate:integrations',
};

/**
 * Validate the Claude marketplace manifest against the filesystem and root router.
 * This is deliberately separate from core Markdown skill validation.
 */
async function validateMarketplaceConsistency(
	skillNames: string[],
	errors: SkillValidationIssue[],
): Promise<void> {
	const marketplacePath = join(ROOT_DIR, '.claude-plugin', 'marketplace.json');
	const routerPath = join(ROOT_DIR, 'SKILL.md');
	let marketplaceNames: string[];
	let routerContent: string;

	try {
		const raw = await readFile(marketplacePath, 'utf8');
		const parsed = JSON.parse(raw) as { plugins?: Array<{ name?: string }> };
		marketplaceNames = (parsed.plugins ?? [])
			.map((plugin) => plugin.name ?? '')
			.filter(Boolean);
	} catch (error) {
		errors.push({
			skill: '(marketplace)',
			message: `Could not read or parse .claude-plugin/marketplace.json: ${String(error)}`,
		});
		return;
	}

	try {
		routerContent = await readFile(routerPath, 'utf8');
	} catch (error) {
		errors.push({
			skill: '(router)',
			message: `Could not read root SKILL.md: ${String(error)}`,
		});
		return;
	}

	const routerNames = [...routerContent.matchAll(SKILL_LINK_REGEX)]
		.map((match) => match[1])
		.filter((name): name is string => Boolean(name));
	const filesystem = new Set(skillNames);
	const marketplace = new Set(marketplaceNames);
	const router = new Set(routerNames);

	for (const name of filesystem) {
		if (!marketplace.has(name)) {
			errors.push({
				skill: name,
				message:
					'Missing from .claude-plugin/marketplace.json; run the platform metadata sync',
			});
		}
		if (!router.has(name)) {
			errors.push({
				skill: name,
				message: 'Missing from root SKILL.md router',
			});
		}
	}

	for (const name of marketplace) {
		if (!filesystem.has(name)) {
			errors.push({
				skill: name,
				message: 'Marketplace entry has no matching skills/ directory',
			});
		}
	}

	for (const name of router) {
		if (!filesystem.has(name)) {
			errors.push({
				skill: name,
				message: 'Root router link has no matching skills/ directory',
			});
		}
	}
}

async function validateIntegrations(): Promise<void> {
	p.intro(USAGE.title);
	const skillNames = await discoverSkills();

	if (skillNames.length === 0) {
		p.log.error('No HR skill directories were found');
		p.outro('Integration validation failed');
		process.exit(1);
	}

	const errors: SkillValidationIssue[] = [];
	const warnings: SkillValidationIssue[] = [];

	await Promise.all([
		validateMarketplaceConsistency(skillNames, errors),
		validateRegistryConsistency(errors),
	]);

	const signalTable = await loadRelevanceSignalTable();
	const registry = await buildRegistry(signalTable);
	validateRelatedSkillsAgainstSignals(registry, signalTable, warnings);

	const sortIssues = (a: SkillValidationIssue, b: SkillValidationIssue) =>
		a.skill.localeCompare(b.skill) || a.message.localeCompare(b.message);
	errors.sort(sortIssues);
	warnings.sort(sortIssues);

	for (const warning of warnings) {
		p.log.warn(`${warning.skill}: ${warning.message}`);
	}

	if (errors.length > 0) {
		for (const error of errors) {
			p.log.error(`${error.skill}: ${error.message}`);
		}
		p.outro(`Integration validation failed — ${errors.length} error(s)`);
		process.exit(1);
	}

	p.outro(
		`Platform integration metadata is consistent for ${skillNames.length} skills`,
	);
}

if (import.meta.main) runCli(validateIntegrations, USAGE);
