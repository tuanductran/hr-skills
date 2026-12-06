import { describe, expect, it } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SkillValidationIssue } from '../../src/client/shared/types.js';
import { first, makeKeyPromptsContent } from '../../src/server/shared/helpers.js';
import {
	validateAuthor,
	validateBlankLines,
	validateContentLength,
	validateFrontmatter,
	validateLineCount,
	validatePromptStructure,
	validateRequiredSections,
	validateRouterConsistency,
	validateSubdirectoryContents,
	validateSupportedTasks,
	validateTips,
} from '../../src/server/validation/validate.js';

function createErrors(): SkillValidationIssue[] {
	return [];
}

const validContent = `---
name: hr-test
description: This is a sufficiently long description for validation purposes.
metadata:
  author: Tuan Duc Tran
  version: "1.0.0"
---

# HR Test

## Supported tasks

- Task 1
- Task 2
- Task 3
- Task 4
- Task 5
- Task 6
- Task 7
- Task 8

## Key prompts

Some prompt content.

## Tips

- Tip 1
- Tip 2
- Tip 3
- Tip 4

${'Lorem ipsum '.repeat(300)}
`;

const tooFewTasks = `---
name: hr-test
description: This is a sufficiently long description for validation purposes.
metadata:
  author: Tuan Duc Tran
  version: "1.0.0"
---

# HR Test

## Supported tasks

- Task 1
- Task 2
- Task 3

## Key prompts

Some prompt content.

## Tips

- Tip 1
- Tip 2
- Tip 3
- Tip 4

${'Lorem ipsum '.repeat(300)}
`;

const tooFewTips = `---
name: hr-test
description: This is a sufficiently long description for validation purposes.
metadata:
  author: Tuan Duc Tran
  version: "1.0.0"
---

# HR Test

## Supported tasks

- Task 1
- Task 2
- Task 3
- Task 4
- Task 5
- Task 6
- Task 7
- Task 8

## Key prompts

Some prompt content.

## Tips

- Tip 1

${'Lorem ipsum '.repeat(300)}
`;

describe('validateFrontmatter()', () => {
	it('accepts valid frontmatter', () => {
		const errors = createErrors();

		validateFrontmatter('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('rejects mismatched skill name', () => {
		const errors = createErrors();

		validateFrontmatter(
			'hr-test',
			validContent.replace('name: hr-test', 'name: hr-other'),
			errors,
		);

		expect(errors.some((e) => e.message.includes('Frontmatter name mismatch'))).toBe(
			true,
		);
	});

	it('requires metadata.version', () => {
		const errors = createErrors();

		validateFrontmatter(
			'hr-test',
			validContent.replace('version: "1.0.0"', ''),
			errors,
		);

		expect(errors.some((e) => e.message.includes('Missing metadata.version'))).toBe(
			true,
		);
	});
});

describe('validateAuthor()', () => {
	it('accepts a normalized author name', () => {
		const errors = createErrors();

		validateAuthor('hr-test', 'Tuan Duc Tran', errors);

		expect(errors).toEqual([]);
	});

	it('rejects missing author', () => {
		const errors = createErrors();

		validateAuthor('hr-test', undefined, errors);

		expect(errors.some((e) => e.message.includes('Missing metadata.author'))).toBe(
			true,
		);
	});

	it('rejects incorrect capitalization', () => {
		const errors = createErrors();

		validateAuthor('hr-test', 'tuan duc tran', errors);

		expect(errors.some((e) => e.message.includes('Title Case'))).toBe(true);
	});
});

describe('validateRequiredSections()', () => {
	it('accepts required sections', () => {
		const errors = createErrors();

		validateRequiredSections('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('reports missing sections', () => {
		const errors = createErrors();

		validateRequiredSections(
			'hr-test',
			validContent.replace('## Tips', '## Notes'),
			errors,
		);

		expect(errors.some((e) => e.message.includes('Missing required section'))).toBe(
			true,
		);
	});
});

describe('validateSupportedTasks()', () => {
	it('accepts between 8 and 12 tasks', () => {
		const errors = createErrors();

		validateSupportedTasks('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('rejects fewer than 8 tasks', () => {
		const errors = createErrors();

		validateSupportedTasks('hr-test', tooFewTasks, errors);

		expect(errors).toHaveLength(1);
		expect(first(errors).message).toContain('expected 8-12 tasks');
	});
});

describe('validateTips()', () => {
	it('accepts 4-6 tips', () => {
		const errors = createErrors();

		validateTips('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('rejects too few tips', () => {
		const errors = createErrors();

		validateTips('hr-test', tooFewTips, errors);

		expect(errors).toHaveLength(1);
		expect(first(errors).message).toContain('expected 4-6 tips');
	});
});

describe('validateLineCount()', () => {
	it('accepts files under 500 lines', () => {
		const errors = createErrors();

		validateLineCount('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('rejects files over 500 lines', () => {
		const errors = createErrors();

		const longContent = Array.from({ length: 501 }, (_, i) => `Line ${i + 1}`).join(
			'\n',
		);

		validateLineCount('hr-test', longContent, errors);

		expect(errors).toHaveLength(1);
		expect(first(errors).message).toContain('maximum 500 lines');
	});
});

describe('validateContentLength()', () => {
	it('accepts sufficiently long content', () => {
		const errors = createErrors();

		validateContentLength('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});
});

describe('validateBlankLines()', () => {
	it('accepts blank lines before lists', () => {
		const errors = createErrors();

		validateBlankLines('hr-test', validContent, errors);

		expect(errors).toEqual([]);
	});

	it('detects missing blank line before a list', () => {
		const errors = createErrors();

		validateBlankLines(
			'hr-test',
			`## Heading
- Item`,
			errors,
		);

		expect(errors).toHaveLength(1);
		expect(first(errors).message).toContain('Missing blank line');
	});
});

describe('validatePromptStructure()', () => {
	it('accepts 3 subtopics with 4 prompts each', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(3, 4), errors);

		expect(errors).toEqual([]);
	});

	it('accepts 6 subtopics with 7 prompts each', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(6, 7), errors);

		expect(errors).toEqual([]);
	});

	it('rejects fewer than 3 subtopics', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(2, 4), errors);

		expect(errors.some((e) => e.message.includes('expected 3-6'))).toBe(true);
	});

	it('rejects more than 6 subtopics', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(7, 4), errors);

		expect(errors.some((e) => e.message.includes('expected 3-6'))).toBe(true);
	});

	it('rejects fewer than 4 prompts in a subtopic', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(3, 3), errors);

		expect(errors.some((e) => e.message.includes('expected 4-7'))).toBe(true);
	});

	it('rejects more than 7 prompts in a subtopic', () => {
		const errors = createErrors();

		validatePromptStructure('hr-test', makeKeyPromptsContent(3, 8), errors);

		expect(errors.some((e) => e.message.includes('expected 4-7'))).toBe(true);
	});
});

describe('validateSubdirectoryContents()', () => {
	it('accepts non-existent or populated subdirectories', async () => {
		const errors = createErrors();

		// Use existing valid skill path
		await validateSubdirectoryContents(
			'hr-recruiting',
			'skills/hr-recruiting',
			errors,
		);

		expect(errors).toHaveLength(0);
	});
});

describe('validateRouterConsistency()', () => {
	it('validates the root router without requiring a platform marketplace manifest', async () => {
		const rootDir = await mkdtemp(join(tmpdir(), 'hr-skills-router-'));

		try {
			await writeFile(
				join(rootDir, 'SKILL.md'),
				'# HR Skills\n\n[hr-test](skills/hr-test)\n',
				'utf8',
			);
			const errors = createErrors();

			await validateRouterConsistency(['hr-test'], errors, rootDir);

			expect(errors).toEqual([]);
		} finally {
			await rm(rootDir, { recursive: true, force: true });
		}
	});

	it('reports both missing and dangling router entries', async () => {
		const rootDir = await mkdtemp(join(tmpdir(), 'hr-skills-router-'));

		try {
			await writeFile(
				join(rootDir, 'SKILL.md'),
				'# HR Skills\n\n[hr-dangling](skills/hr-dangling)\n',
				'utf8',
			);
			const errors = createErrors();

			await validateRouterConsistency(['hr-missing'], errors, rootDir);

			expect(errors).toHaveLength(2);
			expect(
				errors.some((error) =>
					error.message.includes('missing from root SKILL.md'),
				),
			).toBe(true);
			expect(
				errors.some((error) => error.message.includes('dead link in router')),
			).toBe(true);
		} finally {
			await rm(rootDir, { recursive: true, force: true });
		}
	});
});
