# Aerojet Academy - Project Background

This folder contains background material for the Aerojet Aviation Training Academy project.

The Academy supports aviation maintenance learning and the people who guide it. Documents in this folder provide additional context for the project and its development. Some materials are intended for contributors and may describe work in progress.

For a general introduction, see the project README at the repository root.

## Using these documents

- [Setup](./guides/setup.md)
- [Deployment](./guides/deployment.md)

Plans, audits, and dated status notes describe the project at the time they were written. Check current source and rerun relevant checks before relying on their implementation or verification claims.

New files in the audit, compliance, operations, and plan folders are ignored by Git unless they are explicitly added.
Some additional local documentation is excluded by this repository’s Git ignore rules and may not be present in a fresh checkout.

## Regenerate the HTML

Run `bun run docs:html` from the repository root after changing Markdown. Generated HTML is not edited by hand.
