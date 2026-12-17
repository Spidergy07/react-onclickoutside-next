// Make the package importable by name from test/types, so the type tests
// resolve through package.json "exports" exactly like a consumer would.
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const pkg = JSON.parse(await import('node:fs').then(fs => fs.readFileSync('package.json', 'utf8')));
const dir = resolve('test/types/node_modules');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
symlinkSync(resolve('.'), resolve(dir, pkg.name), 'junction');
