const path = require('node:path');

module.exports = path.resolve(
  process.env.VISUAL_OUTPUT_DIR || path.join(__dirname, '..', '.visual-snapshots'),
);
