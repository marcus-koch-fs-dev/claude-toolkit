// Small helpers shared by the hooks. No dependencies.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_MARKERS = ['.git', 'package.json', 'pyproject.toml', 'go.mod', 'Cargo.toml']
const FEATURE_BRANCH_PREFIX = 'feature-'

/** Reads the JSON that Claude Code sends to a hook on stdin. */
export const readInput = () => {
  try {
    return JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    return {}
  }
}

/** Prints the hook answer for Claude Code. */
export const answer = (output) => console.log(JSON.stringify(output))

export const readText = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '')

/** Runs a command and returns its output, or '' when it fails. */
export const run = (command, args, cwd) => {
  try {
    return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return ''
  }
}

export const isProject = (cwd) => PROJECT_MARKERS.some((marker) => existsSync(join(cwd, marker)))

/** Returns the body of a `## <title>` section of a Markdown text, or ''. */
export const section = (markdown, title) => {
  const lines = markdown.split('\n')
  const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${title.toLowerCase()}`)
  if (start === -1) return ''
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith('## '))
  return (end === -1 ? rest : rest.slice(0, end)).join('\n').trim()
}

export const blueprintPath = (cwd) => join(cwd, 'docs', 'blueprint.md')

/** The feature name from a branch like `feature-swipe`, or '' on other branches. */
export const currentFeature = (cwd) => {
  const branch = run('git', ['branch', '--show-current'], cwd).trim()
  return branch.startsWith(FEATURE_BRANCH_PREFIX) ? branch.slice(FEATURE_BRANCH_PREFIX.length) : ''
}
