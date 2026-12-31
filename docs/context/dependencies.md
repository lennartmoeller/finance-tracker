# Dependencies

Why some dependencies stay on a version with known advisories.

## `domutils` 3 stays despite its advisories

**Id:** 68304f66-bb90-4e4a-9232-f96b93c859c2
**Type:** constraint
**Status:** active
**Evidence:** inferred
**Source:** conversation, 2026-12-31; domutils 4.0.0 release notes; an override tried in a scratch copy, 2026-12-31
**Verification:** corroborated — domutils 4.1.2 exports no `isTag`, and the add-on linter crashed on its absence
**Revisit when:** `cheerio` releases a version that accepts `domutils` 4.1.0 or later

`domutils` 3.2.2 has six known advisories, fixed only in 4.1.0, and stays in the lockfile without an override.

**Reason:** `domutils` 4 removed the deprecated function `isTag`, which `cheerio-select` 2.1.0 and `css-select` 5.2.2 still call, both dependencies of `cheerio` 1.2.0, the latest release.

**Considered:** an override to `domutils` 4, as `pnpm-workspace.yaml` has for `cheerio`'s other two outdated dependencies, `parse5` and `css-what`; it installed without an error, but `web-ext lint` crashed and most selectors failed.

**Consequence:** the six Dependabot alerts stay open; `domutils` 3 reaches only the browser extension's development tools, through `web-ext` and `wxt`.
