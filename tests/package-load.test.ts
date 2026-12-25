/**
 * Smoke tests for the published entry points of @editorjs/dom, @editorjs/helpers
 * and @editorjs/caret. They run against the built `dist/` folders (run `yarn build`
 * first, as CI does), and load each package the way a Node consumer would.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import * as path from 'path';
import process from 'process';

const ROOT = path.resolve(__dirname, '..');
const packages = ['dom', 'helpers', 'caret'];
// Node 22.12.0 made require(esm) available without a flag. Earlier 22.x releases
// (including the 22.1.0 pinned in CI) need --experimental-require-module.
const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number);
const requireEsmArgs = nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 12)
  ? []
  : ['--experimental-require-module'];

/**
 * Run node in the repository root and return its trimmed stdout.
 * @param args - node CLI arguments
 */
function runNode(args: string[]): string {
  const options = {
    cwd: ROOT,
    encoding: 'utf-8' as const,
  };

  return execFileSync(process.execPath, args, options).trim();
}

describe('published package entries', () => {
  for (const pkg of packages) {
    it(`@editorjs/${pkg} loads from an ESM import`, () => {
      const out = runNode([
        '--input-type=module',
        '-e',
        `import('@editorjs/${pkg}').then((m) => console.log(Object.keys(m).length));`,
      ]);

      expect(Number(out)).toBeGreaterThan(0);
    });

    it(`@editorjs/${pkg} loads from a CommonJS require`, () => {
      const out = runNode([
        ...requireEsmArgs,
        '-e',
        `console.log(Object.keys(require('@editorjs/${pkg}')).length);`,
      ]);

      expect(Number(out)).toBeGreaterThan(0);
    });
  }
});
