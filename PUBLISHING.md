# Publishing the plugin

This repository ships one plugin to five ecosystems. Each has its own directory, its own
review, and its own account requirement. This page records the route for each, what is
already done, and what is left for a maintainer to do by hand.

Every route installs from a public Git repository, so the first step in all five is the same:
merge the release branch to `main` in `catalystbyzoho/agent-skills` so `.github/workflows/release.yml`
tags the version in `manifest.source.json`. Submit the tag, not a branch.

## Before any submission

```bash
node tools/gen-mcp.js --check
node tools/sync-manifests.js --check
node tools/gen-skills-manifest.js --check
scripts/check-versions.sh origin/main
claude plugin validate . --profile directory --strict
agy plugin validate --strict .
```

`agy plugin validate --strict` reports one warning that is expected and safe to leave:
`AGENTS.md: never loaded`. The root `AGENTS.md` is this repository's contributor guide, not a
plugin rule; the plugin's rule is `rules/AGENTS.md`, which does load. Warnings do not block the
Antigravity loader — only errors do.

## Claude — Anthropic's directory

Users browse the directory on claude.ai and in Cowork, and a plugin added there reaches Claude
Code through account sync. Submit from the developer portal at `claude.ai/directory/manage`:
choose **Submit new → Plugin bundle**, give `catalystbyzoho/agent-skills` as the repository and
the release tag as the tracked ref, then run the portal's **Validate** step, answer the data
handling question, and submit.

Requirements met in the repo: `.claude-plugin/plugin.json` with `icon`, `privacyPolicyUrl` and
the eight `network.hosts` the MCP server reaches; an Apache-2.0 `LICENSE`; a README that
documents setup. `claude plugin validate . --profile directory --strict` passes.

Requirements a maintainer must supply: a paid claude.ai plan (Pro, Max, Ultra, Team or
Enterprise — free accounts cannot submit), a connected GitHub account with push access to the
repository, and an Owner role if submitting from a Team or Enterprise organization. The first
organization to submit a given repository folder owns the listing permanently, so submit from
the organization that should hold it long term.

Anthropic also runs a safety scan and a policy review that the local validator does not, and
re-checks the bundle on every new version.

## Cursor — curated marketplace and cursor.directory

Two separate queues, and a plugin may be in both.

The curated marketplace is the right one here, because this is a company shipping a plugin for
its own product. Sign in to a Cursor account, open `cursor.com/marketplace/publish` and submit
the repository link. Review is manual and slow — community reports put it at weeks — with no
confirmation mail and no status page. After a later change, request a re-index rather than
submitting again.

`cursor.directory/plugins/new` is the community directory. It accepts a GitHub repo, lists
within about a day, and Cursor staff point most plugins there.

Requirements met in the repo: `.cursor-plugin/plugin.json` and `.cursor-plugin/marketplace.json`,
a permissive license (Apache-2.0, which the publisher terms allow, unlike GPL/AGPL/LGPL), a
README documenting usage and how to enable the `zcatalyst-<dc>` server for a data center, and a
logo committed at a relative path.

Requirements a maintainer must supply: a Cursor account for the form, and a privacy policy and
terms of service linked from the README and from the manifest's `homepage`. Check the form's
**Owner** field — it may file the submission under the individual rather than Zoho; the
manifest's `author.name` already says Catalyst by Zoho, and the form's description should state
that it is a company submission. The plugin must stay free to install; the publisher terms bar
charging for access through the marketplace.

## Codex — the OpenAI plugin directory

Published plugins land in the universal directory shared by ChatGPT and Codex. Package the
plugin as a ZIP, upload it at `developers.openai.com/plugins/deploy/submission`, connect the
remote MCP server and complete its domain-verification challenge, let the automated tool scan
finish, then submit for review with test cases and a walkthrough. Publishing is a separate,
explicit step after approval.

Note the two-speed update model: once published, changes to the MCP server are picked up
automatically, but changes to plugin metadata or skills need a new ZIP.

Requirements met in the repo: `.codex-plugin/plugin.json` pointing at eight literal `zcatalyst-<dc>`
MCP servers (`zcatalyst-in` enabled, the other seven disabled), `privacyPolicyURL`, a logo and a
composer icon.

Requirements a maintainer must supply: an OpenAI organization with completed individual or
business verification, the Apps Management Write permission (organization owners have it), and
control of the MCP server's domain for the verification challenge. Reviewers need a way to sign
in, so include test credentials or an account path in the review information.

Without review, the repo marketplace at `.agents/plugins/marketplace.json` already works:
`codex plugin marketplace add catalystbyzoho/agent-skills --ref <tag>`.

## GitHub Copilot — awesome-copilot

`github/awesome-copilot` is a default marketplace in both Copilot CLI and VS Code, so a listing
there needs no setup on the user's side. External plugins — ones hosted outside that repo, as
this one is — are submitted through its external plugin issue form, not by a pull request that
edits `plugins/external.json`. The form asks for `owner/repo`, a release tag, the full 40-character
commit SHA, version, license, author and keywords. Automated intake and quality gates run before
a maintainer approves.

One caveat worth checking before spending time on it: awesome-copilot's stated policy restricts
external plugins to repositories from Microsoft and GitHub organizations and selected partners.
If Zoho does not qualify, the alternative is to contribute the skills into that repository
directly, or to stay on this repo's own marketplace.

The repo's own marketplace already works and needs no approval. Verified locally against the
GitHub repository:

```
copilot plugin marketplace add catalystbyzoho/agent-skills
copilot plugin install catalyst-by-zoho@catalyst-by-zoho
```

## Antigravity — the Plugin Marketplace

Official integrations go through a partner intake form linked from the Antigravity marketplace
blog post and the "Extending Antigravity" docs page, not a self-serve portal. Validate the
bundle first, then submit the plugin's details through that form.

Requirements met in the repo: `.antigravity-plugin/plugin.json` with `name`, `displayName`,
`description`, `version`, `logo`, `suggestedPrompts` and `author`; a README for the pre-install
marketplace page; `mcp_config.json`, `hooks.json`, `skills/`, `agents/` and `rules/` at the
plugin root where the loader reads them.

Requirements a maintainer must supply: the partner intake form, submitted as a technology
partner.

Without the marketplace, `agy plugin install <repo>` works from the public repository today.
