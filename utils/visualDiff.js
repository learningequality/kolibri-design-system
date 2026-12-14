const fs = require('node:fs');
const path = require('node:path');
const consola = require('consola');
const { PNG } = require('pngjs');
const looksSame = require('looks-same');

const SNAPSHOT_FILE = /^([a-z0-9-]+)@(\d+)\.png$/;
const MARGIN = 24;
const BOX_PADDING = 4;

function readPng(file) {
  return PNG.sync.read(fs.readFileSync(file));
}

function writePng(file, png) {
  fs.writeFileSync(file, PNG.sync.write(png));
}

function blank(width, height) {
  const png = new PNG({ width, height });
  png.data.fill(0);
  return png;
}

function crop(png, x, y, width, height) {
  const cropped = blank(width, height);
  const copyWidth = Math.min(width, png.width - x);
  const copyHeight = Math.min(height, png.height - y);
  if (copyWidth > 0 && copyHeight > 0) {
    PNG.bitblt(png, cropped, x, y, copyWidth, copyHeight, 0, 0);
  }
  return cropped;
}

function readSections(dir, snapshot, height) {
  const file = path.join(dir, `${snapshot}.json`);
  const listed = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).sections : [];
  if (listed.length === 0) {
    return [{ key: '', title: null, y: 0, height }];
  }
  const sorted = [...listed].sort((a, b) => a.top - b.top);
  const clamp = top => Math.min(Math.max(top, 0), height);
  const counts = new Map();
  return sorted
    .map((section, index) => {
      const count = (counts.get(section.title) || 0) + 1;
      counts.set(section.title, count);
      const y = index === 0 ? 0 : clamp(section.top);
      const end = index === sorted.length - 1 ? height : clamp(sorted[index + 1].top);
      return {
        key: count === 1 ? section.title : `${section.title} (${count})`,
        title: section.title,
        y,
        height: end - y,
      };
    })
    .filter(section => section.height > 0);
}

function contentExtent(png) {
  const corner = (png.height * png.width - 1) * 4;
  const background = png.data.subarray(corner, corner + 4);
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      if (
        png.data[i] !== background[0] ||
        png.data[i + 1] !== background[1] ||
        png.data[i + 2] !== background[2] ||
        png.data[i + 3] !== background[3]
      ) {
        right = Math.max(right, x + 1);
        bottom = y + 1;
      }
    }
  }
  return { right, bottom };
}

async function compare(baseline, current) {
  const { equal, differentPixels, diffClusters } = await looksSame(
    PNG.sync.write(baseline),
    PNG.sync.write(current),
    { createDiffImage: true, shouldCluster: true, ignoreCaret: false },
  );
  if (equal) {
    return null;
  }
  const width = Math.max(baseline.width, current.width);
  const height = Math.max(baseline.height, current.height);
  const boxes = diffClusters.map(({ left, top, right, bottom }) => {
    const x = Math.max(0, left - BOX_PADDING);
    const y = Math.max(0, top - BOX_PADDING);
    return {
      x,
      y,
      width: Math.min(width, right + 1 + BOX_PADDING) - x,
      height: Math.min(height, bottom + 1 + BOX_PADDING) - y,
    };
  });
  return {
    diffPixels: differentPixels,
    boxes,
    before: crop(baseline, 0, 0, width, height),
    after: crop(current, 0, 0, width, height),
  };
}

function trim(images, boxes = []) {
  const extents = images.map(contentExtent);
  const right = Math.max(...extents.map(e => e.right), ...boxes.map(box => box.x + box.width));
  const bottom = Math.max(...extents.map(e => e.bottom), ...boxes.map(box => box.y + box.height));
  const width = Math.min(Math.max(...images.map(png => png.width)), Math.max(right, 1) + MARGIN);
  const height = Math.min(Math.max(...images.map(png => png.height)), Math.max(bottom, 1) + MARGIN);
  return images.map(png => crop(png, 0, 0, width, height));
}

function band(png, section) {
  return crop(png, 0, section.y, png.width, section.height);
}

function withoutTrailingBackground(...images) {
  const bottom = Math.max(1, ...images.map(png => contentExtent(png).bottom));
  return images.map(png => crop(png, 0, 0, png.width, Math.min(png.height, bottom)));
}

function mergeOrder(baseline, current) {
  const currentKeys = new Set(current.map(section => section.key));
  const order = current.map(section => section.key);
  let previous = null;
  for (const { key } of baseline) {
    if (!currentKeys.has(key)) {
      order.splice(previous === null ? 0 : order.indexOf(previous) + 1, 0, key);
    }
    previous = key;
  }
  return order;
}

async function sectionChanges(before, after, baselineSections, currentSections) {
  const baseline = new Map(baselineSections.map(section => [section.key, section]));
  const current = new Map(currentSections.map(section => [section.key, section]));
  const changes = [];
  for (const key of mergeOrder(baselineSections, currentSections)) {
    const old = baseline.get(key);
    const updated = current.get(key);
    const title = (old || updated).title;
    if (!updated) {
      const [image] = trim([band(before, old)]);
      changes.push({ key, title, status: 'removed', before: image });
    } else if (!old) {
      const [image] = trim([band(after, updated)]);
      changes.push({ key, title, status: 'added', after: image });
    } else {
      const result = await compare(
        ...withoutTrailingBackground(band(before, old), band(after, updated)),
      );
      if (result) {
        const [beforeImage, afterImage] = trim([result.before, result.after], result.boxes);
        changes.push({
          key,
          title,
          status: 'changed',
          diffPixels: result.diffPixels,
          boxes: result.boxes,
          before: beforeImage,
          after: afterImage,
        });
      }
    }
  }
  return changes;
}

function listSnapshots(dir) {
  return fs.readdirSync(dir).filter(file => SNAPSHOT_FILE.test(file));
}

function bySnapshot(a, b) {
  const [, slugA, widthA] = a.match(SNAPSHOT_FILE);
  const [, slugB, widthB] = b.match(SNAPSHOT_FILE);
  return slugA === slugB ? Number(widthA) - Number(widthB) : slugA < slugB ? -1 : 1;
}

async function visualDiff(baselineDir, currentDir, outputDir, render) {
  const baseline = new Set(listSnapshots(baselineDir));
  const current = new Set(listSnapshots(currentDir));
  const changedDir = path.join(outputDir, 'changed');
  const fullDir = path.join(outputDir, 'full');
  for (const own of [changedDir, fullDir, path.join(outputDir, 'changes.json')]) {
    fs.rmSync(own, { recursive: true, force: true });
  }
  fs.mkdirSync(changedDir, { recursive: true });
  fs.mkdirSync(fullDir, { recursive: true });

  const changes = [];
  for (const file of [...new Set([...baseline, ...current])].sort(bySnapshot)) {
    const [, slug, width] = file.match(SNAPSHOT_FILE);
    const snapshot = `${slug}@${width}`;
    const before = baseline.has(file) ? readPng(path.join(baselineDir, file)) : null;
    const after = current.has(file) ? readPng(path.join(currentDir, file)) : null;
    const baselineSections = before ? readSections(baselineDir, snapshot, before.height) : [];
    const currentSections = after ? readSections(currentDir, snapshot, after.height) : [];
    const sections = await sectionChanges(before, after, baselineSections, currentSections);
    if (sections.length === 0) {
      continue;
    }
    const status = !after ? 'removed' : !before ? 'added' : 'changed';
    if (before) {
      writePng(path.join(fullDir, `${snapshot}.baseline.png`), before);
    }
    if (after) {
      writePng(path.join(fullDir, `${snapshot}.pr.png`), after);
    }
    const image = `visual--${snapshot}--${status}.png`;
    fs.writeFileSync(
      path.join(changedDir, image),
      await render({ snapshot, slug, width: Number(width), status, sections }),
    );
    changes.push({
      snapshot,
      slug,
      width: Number(width),
      image,
      status,
      sections: sections.map(section => ({
        title: section.title,
        status: section.status,
        ...(section.diffPixels ? { diffPixels: section.diffPixels } : {}),
      })),
    });
  }
  fs.writeFileSync(path.join(outputDir, 'changes.json'), JSON.stringify(changes, null, 2));
  return changes;
}

module.exports = { visualDiff };

if (require.main === module) {
  const [baselineDir, currentDir, outputDir] = process.argv.slice(2);
  if (!outputDir) {
    consola.error('Usage: node utils/visualDiff.js <baseline dir> <current dir> <output dir>');
    process.exit(2);
  }
  (async () => {
    const { createRenderer } = require('./visualDiffRender');
    const renderer = await createRenderer();
    try {
      const changes = await visualDiff(baselineDir, currentDir, outputDir, renderer.render);
      consola.info(`${changes.length} snapshot(s) changed`);
      for (const { snapshot, status, sections } of changes) {
        consola.info(`  ${status}: ${snapshot}`);
        for (const section of sections) {
          consola.info(`    ${section.status}: ${section.title ?? 'whole page'}`);
        }
      }
    } finally {
      await renderer.close();
    }
  })().catch(error => {
    consola.error(error);
    process.exit(1);
  });
}
