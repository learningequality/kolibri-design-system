# Visual Testing

KDS has a visual testing system that takes screenshots of KDS components in Chrome and compares them with the screenshots of the pull request's base commit. This enables you to quickly see visual differences resulting from changes in a pull request.

> **Note:** The original approach to structuring visual tests is now deprecated. For reference, you can find the archived documentation [here](./08_deprecated_visual_testing_guide.md).

## Prerequisites

- Ensure Node.js version is >= 20.x and all dependencies from package.json are installed.
- Make sure nothing is running on `port:4000`

## Run tests locally

1. **Setup:**

   - Install dependencies:

     ```bash
     yarn install
     ```

2. **Run visual tests:**

   - Execute the tests:

     ```bash
     yarn test:visual
     ```

   - Each snapshot is saved as `<name>@<width>.png` in `.visual-snapshots`, or in the directory `VISUAL_OUTPUT_DIR` names, with the title and position of each `VisualTestExample` in `<name>@<width>.json`. A run first deletes the files a previous run left there.

3. **Compare with another run:**

   - Save the first run's screenshots elsewhere, make your change, run the tests again, and compare:

     ```bash
     node utils/visualDiff.js <first run's directory> .visual-snapshots <output directory>
     ```

   - Snapshots are compared section by section: a section runs from one `VisualTestExample`'s title to the next, and sections are matched by title, so adding or removing one example does not mark those below it as changed. A page without examples is one section.
   - `changes.json` in the output directory lists the snapshots that changed, were added or were removed, and the sections of each. `changed/` holds one image per snapshot, `visual--<name>@<width>--<status>.png`, with a row for each section that differs, labelled CHANGED, ADDED or REMOVED: a changed section before (left) and after (right) with the differing areas outlined, an added one beside a +, a removed one beside a −. `full/` holds the full-size screenshots. Each comparison first deletes the `changed/`, `full/` and `changes.json` a previous one left there.

## Create visual tests for a component

Most commonly, each visual test scenario for a given component is placed as a `.vue` file in the [`/examples`](../examples) directory—a shared location for visual examples used in both documentation and visual testing. These example files are then imported into a single test page, `ComponentVisualTest.vue`, which is snapshotted by the component's Jest test suite.

A visual test page for a component typically includes (1) examples from the documentation website that are suitable for visual testing and (2) additional scenarios, such as edge cases. **Always check if there are existing `/examples` that can be imported into visual tests instead of duplicating scenarios.**

Let's see how this works in practice by writing visual tests for `KTextbox`:

1. **Create a page to contain all visual tests** for `KTextbox` in [`/lib/KTextbox/__tests__/components/KTextboxVisualTest.vue`](../lib/KTextbox/__tests__/components/KTextboxVisualTest.vue). This is the page that will be later snapshotted.

2. **For each scenario you wish to test, check if there is a visual example in the `/examples` directory, or add a new one.** For example, [`/examples/KTextbox/WithLabel.vue`](../examples/KTextbox/WithLabel.vue) shows a simple textbox with label, and [`/examples/KTextbox/Validation.vue`](../examples/KTextbox/Validation.vue) shows textbox with validation.

3. **Load the examples files** into `KTextboxVisualTest.vue` via `VisualTestExample`'s `loadExample` - the example file path relative to the `/examples` directory. Wrap all examples with `VisualTestLayout`. 

```html
<template>
  <VisualTestLayout>
    <VisualTestExample
      title="Label"
      width="400px"
      loadExample="KTextbox/WithLabel.vue"
    />

    <VisualTestExample
      title="Validation"
      width="400px"
      loadExample="KTextbox/Validation.vue"
    />

    ...

  </VisualTestLayout>
</template
```

4. **Register** `KTextboxVisualTest.vue` in [`/jest.conf/visual.load-test-components.js`](../jest.conf/visual.load-test-components.js).
   
```javascript
import KTextboxVisualTest from '~~/lib/KTextbox/__tests__/components/KTextboxVisualTest.vue';

Vue.component('KTextboxVisualTest', KTextboxVisualTest);
```

5. **Add `visual.spec.js`** for `KTextbox` ([`/lib/KTextbox/__tests__/visual.spec.js`](../lib/KTextbox/__tests__/visual.spec.js)). Use `renderComponentForVisualTest` and `takeSnapshot` to capture the `KTextboxVisualTest` snapshot. **Be sure to use `describe.visual` or `it.visual` instead of the default Jest notations.** `takeSnapshot` takes `widths` (default `[375, 1280]`) and `minHeight`, the viewport height (default `1024`); the viewport grows to the page's height when the page is taller. Snapshot names must be unique across all visual tests. Resizing the viewport hides open dropdowns, so a test that snapshots an open one first sets the viewport with `page.setViewport` to the snapshot's width and at least `minHeight` and the page's height; `takeSnapshot` keeps a viewport that already fits.
   
```javascript
import { renderComponentForVisualTest, takeSnapshot } from '../../../jest.conf/visual.testUtils';

describe.visual('KTextbox visual tests', () => {
  const snapshotOptions = { widths: [800], minHeight: 512 };
  it('renders', async () => {
    await renderComponentForVisualTest('KTextboxVisualTest');
    await takeSnapshot('KTextbox visual tests', snapshotOptions);
  });
});

```

6. **Run the tests and preview the screenshots** in `.visual-snapshots`.

```bash
yarn test:visual
```

7. If everything looks good, open a pull request. The _Visual tests_ workflow captures the pull request and compares it with the screenshots that the _Visual baseline_ workflow saved for the base commit, or captures the base commit when they have expired. A comment on the pull request then lists each changed, added or removed snapshot with a link to its image, which shows each section that differs as described in step 3. The links need a GitHub login. The run's `visual-changes-full-size` artifact holds the changed snapshots at full size, and `visual-snapshots` every screenshot of the pull request.

## Simulate interactions

You can use utility functions to simulate user interactions. Let's add a new scenario to the `KTextbox` test page we created above that checks the active state of the textbox.

If there is no suitable example for visual testing interactions, add a new one. In this case, we can reuse the `WithLabel.vue` example, and add an `id` attribute to it so that the click target can be located. Finally, import `click` from the visual testing utilities in the Jest file and await it before taking the snapshot.

```html
<!-- lib/KTextbox/__tests__/components/KTextboxVisualTest.vue -->
<template>
  <VisualTestLayout>
    <VisualTestExample
      title="Label"
      width="400px"
      loadExample="KTextbox/WithLabel.vue"
    />

    <VisualTestExample
      id="active-textbox"
      title="Active textbox"
      width="400px"
      loadExample="KTextbox/WithLabel.vue"
    />

    ...

  </VisualTestLayout>
</template
```

```javascript
// lib/KTextbox/__tests__/KTextbox.spec.js

import {
  click,
  renderComponentForVisualTest,
  takeSnapshot,
} from '../../../jest.conf/visual.testUtils';

describe.visual('KTextbox visual tests', () => {
  const snapshotOptions = { widths: [800], minHeight: 512 };
  it('renders', async () => {
    await renderComponentForVisualTest('KTextboxVisualTest');

    // Prepares active textbox test case
    await click('#active-textbox input');

    await takeSnapshot('KTextbox visual tests', snapshotOptions);
  });
});
```

Besides `click`, you can import other utilities for simulating user interactions from [`visual.testUtils.js`](../jest.conf/visual.testUtils.js):

- `click(selector)`
- `hover(selector)` (note that hover may not function properly)
- `scrollToPos(selector, scrollOptions)`
- `waitFor(selector)`
- `delay(time)`

## Development preview

When developing visual tests, it is more efficient to preview them locally rather than wait for the visual tests each time.

You can use the [playground page](../docs/pages/playground/index.vue). Simply import `ComponentVisualTest.vue`, run the KDS development server with `yarn dev`, and navigate to [http://localhost:4000/playground](http://localhost:4000/playground). There, you will see the page that will later be snapshotted.

```html
<!-- /docs/pages/playground/index.vue -->

<template>

  <KTextboxVisualTest />

</template>
```

```javascript
import KTextboxVisualTest from '~~/lib/KTextbox/__tests__/components/KTextboxVisualTest';

export default {
  name: 'Playground',
  components: {
    KTextboxVisualTest,
  },
};
```

---

<details>
<summary>Implementation details</summary>

## Implementation details

The visual testing mechanism uses the following dependencies to ensure components render correctly under various conditions:

- **Puppeteer:** for interacting with the testing environment and the rendered components.
- **Jest-Puppeteer:** to provide all required configuration to run tests using Puppeteer.
- **looks-same** and **pngjs:** to compare screenshots ([_visualDiff.js_](../utils/visualDiff.js)).

The key parts of the mechanism include:

1. **Configuration Files**: Since we are using Jest for both unit and visual tests, there are two separate configuration files for visual tests apart from the ones being used for unit tests so as to ensure separation of logic needed for running both types of tests.

   - [**_visual.index.js_**](../jest.conf/visual.index.js): Configures Jest-Puppeteer and includes server checks to ensure the visual testing playground is up and running.
   - [**_visual.setup.js_**](../jest.conf/visual.setup.js): Sets up global functions and constants needed for visual tests.
   - [**_visual.globalSetup.js_**](../jest.conf/visual.globalSetup.js): Deletes the previous run's screenshots before each run, `--watch` runs included.

2. **Utility Functions** [**_(visual.testUtils.js)_**](../jest.conf/visual.testUtils.js): We are also using a separate file that contains all the utility functions that are needed for writing visual tests.

3. **Visual Testing Playground** ([**_testing-playground.vue_**](../docs/pages/testing-playground.vue)):
   - A dedicated page rendered by the devserver for component visual testing, ensuring expected visual behavior under various conditions.
   - The visual test command runs the devserver and once the server is up and the testing playground page is loaded, the visual tests are executed and the required components are rendered dynamically based on messages received from the test runner.

4. **Workflows**:
   - [_visual_baseline.yml_](../.github/workflows/visual_baseline.yml) captures every commit pushed to `develop` or a `release-v*` branch and keeps its screenshots as the `visual-baseline` artifact for 90 days.
   - [_visual_tests.yml_](../.github/workflows/visual_tests.yml) captures a pull request's merge commit, compares it with the baseline of the merge commit's base parent, uploads each changed snapshot's image as its own unzipped artifact, `visual--<name>@<width>--<changed|added|removed>.png`, and uploads all its screenshots as `visual-snapshots`.
   - [_visual_tests_comment.yml_](../.github/workflows/visual_tests_comment.yml) runs from the default branch after each pull request run and comments links to those artifacts. It trusts nothing from the run but the artifact names.

</details>