import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

describe('KOverlay', () => {
  it('loads vue2-teleport in Node without a DOM', () => {
    expect(() =>
      execFileSync(process.execPath, ['-e', "require('vue2-teleport')"], {
        cwd: resolve(__dirname, '../../..'),
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });
});
