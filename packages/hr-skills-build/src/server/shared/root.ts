import { existsSync } from 'node:fs';
import { join } from 'node:path';

const cwd = process.cwd();
const workspaceRoot = existsSync(join(cwd, 'skills')) ? cwd : join(cwd, '../..');

/** Absolute path to the repository root, whether invoked from the workspace or this package. */
export const ROOT_DIR = workspaceRoot;

/** Absolute path to the canonical skills directory. */
export const SKILLS_DIR = join(ROOT_DIR, 'skills');
