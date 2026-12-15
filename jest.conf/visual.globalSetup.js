const fs = require('node:fs');
const path = require('node:path');
const puppeteerPreset = require('jest-puppeteer/jest-preset');
const outputDir = require('./visual.outputDir');

module.exports = async globalConfig => {
  fs.mkdirSync(outputDir, { recursive: true });
  for (const file of fs.readdirSync(outputDir)) {
    if (/^[a-z0-9-]+@\d+\.(png|json)$/.test(file)) {
      fs.rmSync(path.join(outputDir, file));
    }
  }
  await require(puppeteerPreset.globalSetup)(globalConfig);
};
