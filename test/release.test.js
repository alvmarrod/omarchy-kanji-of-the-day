const test = require("node:test")
const assert = require("node:assert/strict")
const { parseVersion, compareVersions, changelogSection, checkRelease } = require("../scripts/release.js")

const changelog = `# Changelog

## [Unreleased]

### Added

- The next thing.

## [1.1.0] - 2026-12-09

### Fixed

- The card text.

## [1.0.0] - 2026-11-05

### Added

- Initial release.
`

test("compareVersions orders plain x.y.z versions", () => {
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0)
  assert.equal(compareVersions("1.0.1", "1.0.0"), 1)
  assert.equal(compareVersions("1.10.0", "1.9.9"), 1)
  assert.equal(compareVersions("2.0.0", "1.99.99"), 1)
})

test("parseVersion rejects non-plain versions", () => {
  assert.throws(() => parseVersion("v1.0.0"), /not a plain x\.y\.z version/)
  assert.throws(() => parseVersion("1.0"), /not a plain x\.y\.z version/)
})

test("changelogSection returns only the matching dated section", () => {
  assert.equal(changelogSection(changelog, "1.1.0"), "### Fixed\n\n- The card text.")
  assert.equal(changelogSection(changelog, "1.0.0"), "### Added\n\n- Initial release.")
})

test("changelogSection ignores undated and empty sections", () => {
  assert.equal(changelogSection(changelog, "Unreleased"), null)
  assert.equal(changelogSection("# Changelog\n\n## [2.0.0] - 2026-12-09\n\n## [1.0.0] - 2026-11-05\n", "2.0.0"), null)
})

test("checkRelease accepts a greater version with a dated section", () => {
  assert.deepEqual(checkRelease({ version: "1.1.0", baseVersion: "1.0.0", changelog }), [])
})

test("checkRelease rejects equal versions and missing changelog sections", () => {
  assert.deepEqual(checkRelease({ version: "1.0.0", baseVersion: "1.0.0", changelog }), [
    "1.0.0 must be greater than 1.0.0"
  ])
  assert.deepEqual(checkRelease({ version: "1.2.0", baseVersion: "1.1.0", changelog }), [
    'CHANGELOG.md needs a non-empty "## [1.2.0] - YYYY-MM-DD" section'
  ])
})
