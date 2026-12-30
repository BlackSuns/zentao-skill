# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.12.0] - 2026-12-30

### Added
- `zentao bug tostory`: convert an active bug into a story via the classic web `story-create-...-{bugID}` flow (REST v1 has no such endpoint). Inherits bug title/steps/pri, reads the instance's form defaults (grade/reviewer/uid), supports `--title/--spec/--verify/--pri/--estimate/--category/--grade/--reviewer/--assigned-to me/--plan/--module`, accepts a bug-view URL as `--id`, and verifies success by reading back `bug.toStory` and `story.fromBug`. Refuses already-converted or non-active bugs.

### Fixed
- `zentao story get` falls back to the classic `story-view-{id}.json` when the REST story entry is broken (e.g. ZenTao 21.5 `api/v1/entries/story.php` fatal on null), so story read-back works on those instances.

## [0.11.0] - 2026-12-24

### Added
- `zentao search`: global full-text search across tasks, bugs, stories, cases, test tasks, docs, projects, and executions with `--type`, `--page`, `--limit`, and `--json`.

### Changed
- Renamed package to `zentao-skill` and switched default CLI installation/update docs to `npm i -g github:BlackSuns/zentao-skill` (removed stale upstream `@leeguoo/zentao-mcp` install instructions and `zentao-mcp` bin alias).
- `zentao self-update` now prints GitHub reinstall or `git pull` instructions by default instead of querying upstream `@leeguoo/zentao-mcp` (still supports private registries via `ZENTAO_UPDATE_REGISTRY`).
- Made `npm publish` opt-in (`--publish-npm`) in `zentao release` and `scripts/release.sh`, and switched `.github/workflows/publish-npm.yml` to manual `workflow_dispatch` so GitHub-first releases work without npm credentials while keeping npm publishing one flag away.
- Replaced example internal URLs and sample module names in docs/tests with generic placeholders.

## [0.10.0] - 2026-11-13

### Added
- `zentao task create|edit`: support `--est-started` / `--deadline` (including `today` / `今天` / `tomorrow` / `明天`), `--story` link, `--assigned-to me`, and ZenTao browser URLs for `--execution` and `--id`.

## [0.9.0] - 2026-11-06

### Added
- `zentao testtask get|cases|case|run`: select test tasks by id, URL, or name; paginate all cases; filter by result, keyword, priority, case id, assignee, and last runner; submit pass/fail/blocked/n/a results and confirm by reading back.
- `zentao testtasks list`: search by keyword, product, status, and owner.
- Subcommand `--help` now prints that subcommand's own usage.

## [0.8.2] - 2026-10-14

### Changed
- Merged upstream `zentao self-update` and `--version`, and aligned README documentation.

## [0.8.1] - 2026-09-29

### Changed
- Switched `zentao bugs mine` to ZenTao's native dashboard JSON route with shadow product support and detailed default list display.
- Updated `zentao bugs stats --product-ids` and `zentao bugs mine --product` to resolve shadow products.

## [0.8.0] - 2026-09-20

### Added
- `zentao bug images` and `zentao bug get --download-images` for authenticated screenshot/attachment downloading.
- Compact JSON output and `--status`, `--assigned-to`, `--opened-by`, `--keyword` filters for `zentao bugs list`.
- Upstream `zentao self-update` (alias `upgrade`) and `zentao --version`.

### Fixed
- Commands no longer call `process.exit()` synchronously, fixing a libuv assertion on Windows (#1).
- Bug status changes read back the actual state instead of reporting no-ops as success.

## [0.2.1] - 2024-XX-XX

### Added
- Initial release
- ZenTao products list tool
- ZenTao bugs list tool
- ZenTao bugs stats tool
