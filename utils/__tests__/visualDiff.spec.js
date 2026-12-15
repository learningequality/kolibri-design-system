const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setImmediate } = require('node:timers');
const { PNG } = require('pngjs');
const { visualDiff } = require('../visualDiff');

global.setImmediate = setImmediate;

const WIDTH = 100;
const WHITE = [255, 255, 255, 255];
const BLACK = [0, 0, 0, 255];

function page(bands) {
  const height = bands.reduce((total, band) => total + (band.height || 60), 0);
  const png = new PNG({ width: WIDTH, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data.set(WHITE, i);
  }
  const sections = [];
  let top = 0;
  for (const { title, height = 60, blocks = [] } of bands) {
    if (title !== undefined) {
      sections.push({ title, top });
    }
    for (const block of blocks) {
      for (let y = block.y; y < block.y + block.size; y++) {
        for (let x = block.x; x < block.x + (block.width || block.size); x++) {
          png.data.set(BLACK, ((top + y) * WIDTH + x) * 4);
        }
      }
    }
    top += height;
  }
  return { png, sections };
}

const A = { title: 'A', blocks: [{ x: 5, y: 5, size: 10 }] };
const B = { title: 'B', blocks: [{ x: 10, y: 10, size: 10 }] };
const C = { title: 'C', blocks: [{ x: 20, y: 5, size: 10 }] };

describe('visualDiff', () => {
  let root;
  let baselineDir;
  let currentDir;
  let outputDir;
  let rendered;

  async function render(change) {
    rendered.push(change);
    return PNG.sync.write(new PNG({ width: 1, height: 1 }));
  }

  function write(dir, snapshot, bands, { sections = true } = {}) {
    const { png, sections: listed } = page(bands);
    fs.writeFileSync(path.join(dir, `${snapshot}.png`), PNG.sync.write(png));
    if (sections) {
      fs.writeFileSync(path.join(dir, `${snapshot}.json`), JSON.stringify({ sections: listed }));
    }
  }

  function diff() {
    return visualDiff(baselineDir, currentDir, outputDir, render);
  }

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-diff-'));
    baselineDir = path.join(root, 'baseline');
    currentDir = path.join(root, 'current');
    outputDir = path.join(root, 'output');
    fs.mkdirSync(baselineDir);
    fs.mkdirSync(currentDir);
    rendered = [];
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('reports nothing for identical snapshots', async () => {
    write(baselineDir, 'kbutton@375', [A, B]);
    write(currentDir, 'kbutton@375', [A, B]);

    expect(await diff()).toEqual([]);
    expect(rendered).toEqual([]);
    expect(fs.readdirSync(path.join(outputDir, 'changed'))).toEqual([]);
  });

  it('matches sections by title, so removing one leaves the sections below it unchanged', async () => {
    write(baselineDir, 'kbutton@800', [A, B, C]);
    write(currentDir, 'kbutton@800', [A, C]);

    expect(await diff()).toEqual([
      {
        snapshot: 'kbutton@800',
        slug: 'kbutton',
        width: 800,
        image: 'visual--kbutton@800--changed.png',
        status: 'changed',
        sections: [{ title: 'B', status: 'removed' }],
      },
    ]);
    const [removed] = rendered[0].sections;
    expect([removed.before.width, removed.before.height]).toEqual([20 + 24, 20 + 24]);
  });

  it('ignores background below the content of a section', async () => {
    write(baselineDir, 'kbutton@800', [A, { ...B, height: 200 }]);
    write(currentDir, 'kbutton@800', [A, B]);

    expect(await diff()).toEqual([]);
  });

  it('places an added section among the unchanged ones', async () => {
    const D = { title: 'D', blocks: [{ x: 0, y: 0, size: 5 }] };
    write(baselineDir, 'kbutton@800', [A, C]);
    write(currentDir, 'kbutton@800', [A, D, C]);

    const [change] = await diff();

    expect(change.sections).toEqual([{ title: 'D', status: 'added' }]);
    expect(rendered[0].sections[0].after.height).toBe(5 + 24);
  });

  it('orders removed sections after the section that preceded them', async () => {
    write(baselineDir, 'kbutton@800', [A, B, C]);
    write(currentDir, 'kbutton@800', [C, { ...A, blocks: [] }]);

    const [change] = await diff();

    expect(change.sections.map(s => [s.title, s.status])).toEqual([
      ['A', 'changed'],
      ['B', 'removed'],
    ]);
  });

  it('outlines each cluster of differing pixels in a changed section', async () => {
    write(baselineDir, 'kbutton@800', [{ title: 'A' }]);
    write(currentDir, 'kbutton@800', [
      {
        title: 'A',
        blocks: [
          { x: 8, y: 8, size: 8 },
          { x: 64, y: 40, size: 8 },
        ],
      },
    ]);

    const [change] = await diff();

    expect(change.sections).toEqual([{ title: 'A', status: 'changed', diffPixels: 128 }]);
    expect(rendered[0].sections[0].boxes).toEqual([
      { x: 4, y: 4, width: 16, height: 16 },
      { x: 60, y: 36, width: 16, height: 12 },
    ]);
  });

  it('reports a change to a 1px-wide vertical line', async () => {
    write(baselineDir, 'kbutton@800', [{ title: 'A' }]);
    write(currentDir, 'kbutton@800', [
      { title: 'A', blocks: [{ x: 20, y: 10, size: 20, width: 1 }] },
    ]);

    const [change] = await diff();

    expect(change.sections).toEqual([{ title: 'A', status: 'changed', diffPixels: 20 }]);
  });

  it('keys repeated titles by occurrence', async () => {
    write(baselineDir, 'kbutton@800', [A, { ...A, blocks: [{ x: 50, y: 5, size: 10 }] }]);
    write(currentDir, 'kbutton@800', [A]);

    const [change] = await diff();

    expect(change.sections).toEqual([{ title: 'A', status: 'removed' }]);
    expect(rendered[0].sections[0].key).toBe('A (2)');
  });

  it('marks every section of an added or removed snapshot', async () => {
    write(baselineDir, 'kselect@400', [A, B]);
    write(currentDir, 'kbutton@375', [C]);

    const changes = await diff();

    expect(changes.map(c => [c.snapshot, c.status, c.sections.map(s => s.status)])).toEqual([
      ['kbutton@375', 'added', ['added']],
      ['kselect@400', 'removed', ['removed', 'removed']],
    ]);
    expect(fs.readdirSync(path.join(outputDir, 'full')).sort()).toEqual([
      'kbutton@375.pr.png',
      'kselect@400.baseline.png',
    ]);
  });

  it('treats a page without sections as one section', async () => {
    write(baselineDir, 'ktable@800', [{ blocks: [] }], { sections: false });
    write(currentDir, 'ktable@800', [{ blocks: [{ x: 0, y: 0, size: 4 }] }], { sections: false });

    const [change] = await diff();

    expect(change.sections).toEqual([{ title: null, status: 'changed', diffPixels: 16 }]);
  });

  it('writes the rendered image under its artifact name, with the full-size screenshots', async () => {
    write(baselineDir, 'kbutton@800', [A]);
    write(currentDir, 'kbutton@800', [B]);

    await diff();

    expect(fs.readdirSync(path.join(outputDir, 'changed'))).toEqual([
      'visual--kbutton@800--changed.png',
    ]);
    expect(fs.readdirSync(path.join(outputDir, 'full')).sort()).toEqual([
      'kbutton@800.baseline.png',
      'kbutton@800.pr.png',
    ]);
    expect(rendered[0].sections.map(s => [s.title, s.status])).toEqual([
      ['A', 'removed'],
      ['B', 'added'],
    ]);
  });

  it("drops a previous run's output and keeps other files", async () => {
    write(baselineDir, 'kbutton@800', [A]);
    write(currentDir, 'kbutton@800', [B]);
    await diff();
    write(currentDir, 'kbutton@800', [A]);
    fs.writeFileSync(path.join(outputDir, 'notes.txt'), 'mine');

    await diff();

    expect(fs.readdirSync(path.join(outputDir, 'changed'))).toEqual([]);
    expect(fs.readdirSync(path.join(outputDir, 'full'))).toEqual([]);
    expect(fs.readFileSync(path.join(outputDir, 'notes.txt'), 'utf8')).toBe('mine');
  });
});
