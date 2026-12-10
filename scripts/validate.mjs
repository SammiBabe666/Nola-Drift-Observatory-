#!/usr/bin/env node
// npm run validate — checks every entry and relationship. Exits 1 on any error.
import { loadAll } from '../src/lib/data.mjs';
import { validate } from '../src/validation/validate.mjs';

const data = loadAll();
const { errors, warnings } = validate(data);
for (const w of warnings) console.warn(`  warning  ${w}`);
for (const e of errors) console.error(`  error    ${e}`);
const live = data.entries.filter((e) => ['published', 'in-progress'].includes(e.status)).length;
console.log(`\n${data.entries.length} entries (${live} public), ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
