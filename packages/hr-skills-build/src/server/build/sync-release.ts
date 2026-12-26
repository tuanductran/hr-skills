import * as p from '@clack/prompts';
import { syncReleaseVersions } from './sync.js';

p.intro('Syncing release metadata...');
const changed = await syncReleaseVersions();
if (changed) p.log.success('Updated Claude plugin release versions');
else p.log.info('Claude plugin release versions already match package.json');
p.outro('Done');
