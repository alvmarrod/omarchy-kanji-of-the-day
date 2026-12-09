#!/usr/bin/env node
// Release helpers: the PR gate reads manifest.json + CHANGELOG.md, the release
// workflow extracts the same changelog section for the GitHub Release notes.

const fs = require("node:fs")

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/

function parseVersion(value) {
  const match = SEMVER.exec(String(value || "").trim())
  if (!match) throw new Error(`not a plain x.y.z version: ${value}`)
  return match.slice(1).map(Number)
}

function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1
  }
  return 0
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function changelogSection(text, version) {
  const lines = String(text || "").split(/\r?\n/)
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\] - \\d{4}-\\d{2}-\\d{2}$`)
  let start = -1
  for (let i = 0; i < lines.length; i++) {
    if (heading.test(lines[i])) {
      start = i
      break
    }
  }
  if (start === -1) return null

  const body = []
  for (let i = start + 1; i < lines.length; i++) {
    if (/^## \[/.test(lines[i])) break
    body.push(lines[i])
  }
  const section = body.join("\n").trim()
  return section || null
}

function checkRelease({ version, baseVersion, changelog }) {
  const errors = []
  try {
    parseVersion(version)
  } catch (error) {
    return [error.message]
  }
  if (compareVersions(version, baseVersion) <= 0) {
    errors.push(`${version} must be greater than ${baseVersion}`)
  }
  if (!changelogSection(changelog, version)) {
    errors.push(`CHANGELOG.md needs a non-empty "## [${version}] - YYYY-MM-DD" section`)
  }
  return errors
}

function run(argv) {
  const [command, ...args] = argv
  const changelog = fs.readFileSync("CHANGELOG.md", "utf8")

  if (command === "notes") {
    const version = args[0]
    const section = changelogSection(changelog, version)
    if (!section) throw new Error(`CHANGELOG.md has no section for ${version}`)
    process.stdout.write(`${section}\n`)
    return
  }

  if (command === "check") {
    const baseVersion = args[0]
    if (!baseVersion) throw new Error("usage: node scripts/release.js check <base-version>")
    const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"))
    const errors = checkRelease({ version: manifest.version, baseVersion, changelog })
    if (errors.length) {
      for (const error of errors) console.error(`release gate: ${error}`)
      process.exitCode = 1
      return
    }
    console.log(`release gate: ${manifest.version} is a valid bump`)
    return
  }

  throw new Error("usage: node scripts/release.js check <base-version> | notes <version>")
}

if (require.main === module) {
  try {
    run(process.argv.slice(2))
  } catch (error) {
    console.error(`release: ${error.message}`)
    process.exitCode = 1
  }
}

module.exports = { parseVersion, compareVersions, changelogSection, checkRelease }
