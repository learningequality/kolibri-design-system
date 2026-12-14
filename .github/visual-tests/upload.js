const fs = require('node:fs');
const path = require('node:path');

module.exports = async function uploadChangedSnapshots({ context, core, diffDir }) {
  const { DefaultArtifactClient } = await import('@actions/artifact');
  const client = new DefaultArtifactClient();
  const changes = JSON.parse(fs.readFileSync(path.join(diffDir, 'changes.json'), 'utf8'));
  const changedDir = path.join(diffDir, 'changed');
  const runUrl = `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;

  const rows = [];
  for (const change of changes) {
    const { id } = await client.uploadArtifact(
      change.image,
      [path.join(changedDir, change.image)],
      changedDir,
      { skipArchive: true },
    );
    rows.push([
      change.slug,
      String(change.width),
      change.status,
      `<a href="${runUrl}/artifacts/${id}">${change.image}</a>`,
    ]);
  }

  core.summary.addHeading('Visual changes', 2);
  if (rows.length === 0) {
    core.summary.addRaw('No visual changes.', true);
  } else {
    core.summary.addTable([
      [
        { data: 'Snapshot', header: true },
        { data: 'Width', header: true },
        { data: 'Status', header: true },
        { data: 'Image', header: true },
      ],
      ...rows,
    ]);
  }
  await core.summary.write();
};
