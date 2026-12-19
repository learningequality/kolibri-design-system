# QA guide for agents

Start the docs site with `agent-containers serve` and open the URL it prints. It reports ready once `/` renders.

## Where to look

- Open the changed component's documentation page. Its route is the component name in lower case: `/kbutton` for `KButton`. The "Code library components" section of the side navigation links every page.
- Check every example on that page, not only the one the change targets, and the console for errors.
- For a component without its own page, find the pages that use it: `grep -rl '<KComponentName' docs/pages`.

## Playground

Edit `docs/pages/playground/index.vue` (served at `/playground`) only to reach a state no documentation page shows. Revert it afterwards with `git checkout docs/pages/playground/index.vue`, and never commit it.
