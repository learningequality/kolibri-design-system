module.exports = {
  launch: {
    headless: true,
    timeout: 180000,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      // Chrome drew glyph edges 8-16 colour levels apart on different CI runners;
      // these four flags make them identical
      '--font-render-hinting=none',
      '--disable-font-subpixel-positioning',
      '--disable-lcd-text',
      '--disable-gpu',
    ],
  },
  browserContext: 'default',
};
