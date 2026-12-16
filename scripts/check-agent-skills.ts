import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const DESCRIPTION_MIN_LENGTH = 50;

type Issue = {
	file: string;
	message: string;
};

function field(frontmatter: string, name: string): string | undefined {
	const match = frontmatter.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'));
	if (!match?.[1]) return undefined;

	return match[1].trim().replace(/^['"]|['"]$/g, '');
}

function validateSkill(directory: string, content: string): Issue[] {
	const issues: Issue[] = [];
	const file = path.relative(ROOT, path.join(directory, 'SKILL.md'));
	const lines = content.split(/\r?\n/);

	if (lines[0] !== '---') {
		issues.push({ file, message: 'frontmatter must start with ---' });
		return issues;
	}

	const closing = lines.indexOf('---', 1);
	if (closing < 0) {
		issues.push({ file, message: 'frontmatter must close with ---' });
		return issues;
	}

	const frontmatter = lines.slice(1, closing).join('\n');
	const expectedName = path.basename(directory);
	const name = field(frontmatter, 'name');
	const description = field(frontmatter, 'description');

	if (!name) issues.push({ file, message: 'missing frontmatter.name' });
	else if (name !== expectedName) {
		issues.push({ file, message: `frontmatter.name must equal ${expectedName}` });
	}

	if (!description) issues.push({ file, message: 'missing frontmatter.description' });
	else if (description.length < DESCRIPTION_MIN_LENGTH) {
		issues.push({
			file,
			message: `frontmatter.description must be at least ${DESCRIPTION_MIN_LENGTH} characters`,
		});
	}

	if (lines.slice(closing + 1).every((line) => !line.trim())) {
		issues.push({ file, message: 'skill body must not be empty' });
	}

	return issues;
}

async function run(): Promise<void> {
	const issues: Issue[] = [];
	const rootSkill = path.join(ROOT, 'SKILL.md');
	issues.push(...validateSkill(ROOT, await readFile(rootSkill, 'utf8')));

	const entries = await readdir(SKILLS_DIR, { withFileTypes: true });
	const directories = entries
		.filter((entry) => entry.isDirectory() && entry.name.startsWith('hr-'))
		.map((entry) => path.join(SKILLS_DIR, entry.name))
		.sort();

	for (const directory of directories) {
		const file = path.join(directory, 'SKILL.md');
		try {
			issues.push(...validateSkill(directory, await readFile(file, 'utf8')));
		} catch {
			issues.push({
				file: path.relative(ROOT, file),
				message: 'missing required SKILL.md',
			});
		}
	}

	if (issues.length > 0) {
		for (const issue of issues) console.error(`✖ ${issue.file}: ${issue.message}`);
		process.exitCode = 1;
		return;
	}

	console.log(
		`✓ Agent Skills contract passed for ${directories.length + 1} skill files`,
	);
}

await run();
