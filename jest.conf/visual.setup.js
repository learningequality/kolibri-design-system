import './setup';

const TESTING_PLAYGROUND_URL = 'http://localhost:4000/testing-playground';

global.beforeAll(async () => {
  await page.goto(TESTING_PLAYGROUND_URL, { waitUntil: 'networkidle2' });
  // carets blink and animations run on, so captures of them differ by timing
  await page.addStyleTag({
    content: `*, *::before, *::after {
      caret-color: transparent !important;
      animation-duration: 0s !important;
      animation-delay: 0s !important;
      transition-duration: 0s !important;
      transition-delay: 0s !important;
    }`,
  });
});
