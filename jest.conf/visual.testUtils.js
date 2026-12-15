import fs from 'node:fs';
import path from 'node:path';
import outputDir from './visual.outputDir';

const DEFAULT_WIDTHS = [375, 1280];
const DEFAULT_MIN_HEIGHT = 1024;
const MAX_SLUG_LENGTH = 80;

/**
 * Renders a Vue component within the VisualTestingPlayground.
 *
 * @param {string} component - The name of the Vue component to render.
 * @param {Object} props - The props to pass to the component.
 * @param {Object} [slots={}] - An object representing the slots to pass to the component.
 * The structure of the `slots` object should be as follows:
 *
 * Example:
 * {
 *   default: {
 *     element: "div", // or any Vue component like KIcon
 *     elementProps: { class: "some-class" },
 *     innerHTML: "<div> Some nested <a>content</a> </div>"
 *   },
 *   menu: {
 *     element: "KDropdownMenu", // named slot content as a Vue component
 *     elementProps: { options: ['Option 1', 'Option 2'] },
 *   }
 * }
 *
 * `default` is for the default slot content, which can be raw HTML or another component.
 * Other keys correspond to named slots.
 */
export async function renderComponentForVisualTest(component, props, slots = {}) {
  // the mouse stays where the previous test left it, hovering the new component
  await page.mouse.move(0, 0);
  const beforeRenderState = await page.evaluate(() => {
    const testing_playground = document.querySelector('#testing-playground');
    return testing_playground ? testing_playground.innerHTML : '';
  });

  // Clean up the previous rendered component
  await page.evaluate(() => {
    window.postMessage({ type: 'RENDER_COMPONENT', component: 'div' }, '*');
  });

  await page.evaluate(
    ({ component, props, slots }) => {
      window.postMessage(
        {
          type: 'RENDER_COMPONENT',
          component,
          props,
          slots,
        },
        '*',
      );
    },
    { component, props, slots },
  );
  await page.waitForSelector('#testing-playground');

  // Wait until the innerHTML of the testing playground changes,
  // indicating that the component has been rendered.
  await page.waitForFunction(
    initialState => {
      const testing_playground = document.querySelector('#testing-playground');
      return testing_playground && testing_playground.innerHTML !== initialState;
    },
    {},
    beforeRenderState,
  );

  // Check if the component has been rendered by comparing the initial state with the current state.
  const isComponentRendered = await page.evaluate(initialState => {
    const testing_playground = document.querySelector('#testing-playground');
    return testing_playground && testing_playground.innerHTML !== initialState;
  }, beforeRenderState);

  global.expect(isComponentRendered).toBe(true);
}

/**
 * Saves a screenshot of the current state of the page at each width, as
 * `<slug>@<width>.png` in the visual output directory, with the title and top of
 * each `VisualTestExample` in `<slug>@<width>.json`. The viewport is
 * `minHeight` tall, or as tall as the page when the page is taller. A viewport
 * already at the width and at least that tall is kept.
 *
 * Resizing the viewport hides open dropdowns, so a test that snapshots one sets
 * a viewport that fits before opening it.
 *
 * @param {string} name - The name of the snapshot, unique across all visual tests.
 * @param {Object} [options={}]
 * @param {number[]} [options.widths=[375, 1280]] - Viewport widths to capture.
 * @param {number} [options.minHeight=1024]
 */
export async function takeSnapshot(name, options = {}) {
  if (process.env.VISUAL_TESTING == 'true') {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug || slug.length > MAX_SLUG_LENGTH) {
      throw new Error(
        `Snapshot name "${name}" must give a slug of 1 to ${MAX_SLUG_LENGTH} characters`,
      );
    }
    await waitForPageToSettle();
    const viewport = page.viewport();
    let resized = false;
    const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
    const resize = async (width, height) => {
      const current = page.viewport();
      if (!current || current.width !== width || current.height !== height) {
        await page.setViewport({ width, height });
        resized = true;
        await waitForPageToSettle();
        // responsive components re-lay out after a debounced resize listener
        let previous;
        let measured = await pageHeight();
        for (let polls = 0; measured !== previous && polls < 20; polls++) {
          await delay(250);
          previous = measured;
          measured = await pageHeight();
        }
      }
    };
    try {
      for (const width of options.widths || DEFAULT_WIDTHS) {
        const minHeight = options.minHeight || DEFAULT_MIN_HEIGHT;
        const current = page.viewport();
        const fits =
          current &&
          current.width === width &&
          current.height >= Math.max(minHeight, await pageHeight());
        if (!fits) {
          await resize(width, minHeight);
          await resize(width, Math.max(minHeight, await pageHeight()));
        }
        // `fullPage` and `captureBeyondViewport` resize the page while capturing,
        // which hides open dropdowns
        const screenshot = await page.screenshot({ captureBeyondViewport: false });
        const sections = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-visual-section]'), element => ({
            title: element.dataset.visualSection,
            top: Math.round(element.getBoundingClientRect().top),
          })),
        );
        const file = path.join(outputDir, `${slug}@${width}.png`);
        try {
          fs.writeFileSync(file, screenshot, { flag: 'wx' });
          fs.writeFileSync(file.replace(/\.png$/, '.json'), JSON.stringify({ sections }));
        } catch (error) {
          if (error.code === 'EEXIST') {
            throw new Error(`Snapshot "${name}" duplicates the slug of another: ${file}`);
          }
          throw error;
        }
      }
    } finally {
      if (resized) {
        await page.setViewport(viewport);
      }
    }
  }
}

async function waitForPageToSettle() {
  // the dev server keeps a live reload connection open, so in-flight requests never
  // reach 0. `concurrency: 2` matches `networkidle2` in `visual.setup.js`.
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 10000, concurrency: 2 });
  // `complete` is true for a failed image too, so a broken src cannot hang this
  await page.waitForFunction(() => Array.from(document.images).every(img => img.complete), {
    timeout: 10000,
  });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

export async function delay(time) {
  return new Promise(function (resolve) {
    setTimeout(resolve, time);
  });
}

export const click = async selector => {
  await page.locator(selector).click();
};

export const hover = async selector => {
  await page.locator(selector).hover();
};

export const scrollToPos = async (selector, scrollOptions) => {
  await page.locator(selector).scroll(scrollOptions);
};

export const waitFor = async selector => {
  await page.locator(selector).wait();
};
