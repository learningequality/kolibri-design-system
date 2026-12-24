# Kolibri Design System guide for coding agents

## Run KDS through agent-containers

A sandboxed agent can't start containers. Run every install, test, lint and serve command through [`agent-containers`](https://github.com/learningequality/agent-containers), which runs it in the `docs` service of `docker-compose.yml`:

```bash
agent-containers run -- yarn test                                      # Jest tests
agent-containers run -- sh -c 'yarn run pregenerate && yarn run lint'  # Lint, as CI runs it
agent-containers run -- yarn lint-fix                                  # Fix lint and formatting
agent-containers serve                                                 # Docs site; prints the URL to open
agent-containers run -- yarn install                                   # After package.json or yarn.lock changes mid-session
```

- `agent-containers install` must be run once outside the sandbox, with the checkout under one of its roots. If a command reports it isn't installed, stop and ask for that.
- Run git on the host, not in the container.
- To QA a change in the browser, follow [`dev_docs/09_qa_guide.md`](dev_docs/09_qa_guide.md).

Engineers set up their host with [`dev_docs/01_getting_started.md`](dev_docs/01_getting_started.md).
