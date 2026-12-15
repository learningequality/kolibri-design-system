const { PNG } = require('pngjs');
const puppeteer = require('puppeteer');
const { launch } = require('../jest-puppeteer.config');

const BADGES = {
  changed: { label: 'CHANGED', color: '#000000', background: '#FFD700' },
  added: { label: 'ADDED', color: '#FFFFFF', background: '#006100' },
  removed: { label: 'REMOVED', color: '#FFFFFF', background: '#8B0000' },
};

const STYLE = `
  body { margin: 0; background: #ffffff; width: max-content; }
  #composite {
    padding: 16px;
    color: #1f2328;
    font-family: 'Noto Sans', 'DejaVu Sans', 'Segoe UI', sans-serif;
  }
  header { display: flex; gap: 12px; align-items: center; margin-bottom: 16px; }
  h1 { margin: 0; font-size: 20px; }
  h2 { display: flex; gap: 8px; align-items: center; margin: 24px 0 8px; font-size: 16px; }
  .badge {
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 14px;
    font-weight: bold;
    letter-spacing: 0.05em;
  }
  .rows {
    display: grid;
    grid-template-columns: max-content max-content;
    column-gap: 16px;
    align-items: center;
  }
  .rows > h2 { grid-column: 1 / -1; }
  .before { justify-self: end; }
  .after { justify-self: start; }
  .caption { margin-bottom: 4px; font-size: 13px; }
  .panel { position: relative; border: 1px solid #57606a; }
  .panel img { display: block; }
  .box {
    position: absolute;
    border: 2px solid #E000E0;
    box-shadow: 0 0 0 1px #ffffff;
  }
  .empty {
    display: flex;
    align-items: center;
    justify-content: center;
    align-self: stretch;
    justify-self: stretch;
    font-weight: bold;
  }
`;

function escape(text) {
  return text.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);
}

function badge(status) {
  const { label, color, background } = BADGES[status];
  return `<span class="badge" style="color: ${color}; background: ${background}">${label}</span>`;
}

function panel(side, png, boxes = []) {
  const src = `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
  const outlines = boxes
    .map(
      ({ x, y, width, height }) =>
        `<div class="box" style="left: ${x - 2}px; top: ${y - 2}px; width: ${width}px; height: ${height}px"></div>`,
    )
    .join('');
  return `<div class="panel ${side}"><img src="${src}" width="${png.width}" height="${png.height}">${outlines}</div>`;
}

function emptyPanel(png, symbol, color) {
  const size = Math.max(24, Math.min(96, Math.round(png.height * 0.6)));
  return `<div class="empty" style="color: ${color}; font-size: ${size}px">${symbol}</div>`;
}

function row(section) {
  let before;
  let after;
  if (section.status === 'added') {
    before = emptyPanel(section.after, '+', BADGES.added.background);
    after = panel('after', section.after);
  } else if (section.status === 'removed') {
    before = panel('before', section.before);
    after = emptyPanel(section.before, '&minus;', BADGES.removed.background);
  } else {
    before = panel('before', section.before, section.boxes);
    after = panel('after', section.after, section.boxes);
  }
  const title = section.title === null ? 'Whole page' : escape(section.title);
  return `
    <h2>${badge(section.status)}<span>${title}</span></h2>
    <div class="caption before">Before</div>
    <div class="caption after">After</div>
    ${before}
    ${after}`;
}

function html({ slug, width, status, sections }) {
  return `<!DOCTYPE html>
    <html><head><meta charset="utf-8"><style>${STYLE}</style></head>
    <body><div id="composite">
      <header>${badge(status)}<h1>${escape(slug)} @ ${width}px</h1></header>
      <div class="rows">${sections.map(row).join('')}</div>
    </div></body></html>`;
}

async function createRenderer() {
  const browser = await puppeteer.launch(launch);
  const page = await browser.newPage();
  return {
    async render(change) {
      await page.setContent(html(change), { waitUntil: 'load' });
      const composite = await page.$('#composite');
      return Buffer.from(await composite.screenshot());
    },
    close: () => browser.close(),
  };
}

module.exports = { createRenderer };
