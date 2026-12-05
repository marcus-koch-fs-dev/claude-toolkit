#!/usr/bin/env node
// Gives Claude the rules fresh, so they do not fade in a long session.
// SessionStart (also after /compact): standards + blueprint + flow of the current feature.
// UserPromptSubmit: only the "Top rules", short.

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  answer,
  blueprintPath,
  currentFeature,
  isProject,
  PLUGIN_ROOT,
  readInput,
  readText,
  run,
  section,
} from './lib.mjs'

const STANDARDS = join(PLUGIN_ROOT, 'rules', 'standards.md')
const DRAW_SCRIPT = join(PLUGIN_ROOT, 'scripts', 'excalidraw.mjs')

// `feature-swipe-undo` still finds `swipe.excalidraw`: the longest flow name the branch starts with.
const flowFiles = (cwd, feature) => {
  const folder = join(cwd, 'docs', 'features')
  const files = existsSync(folder) ? readdirSync(folder) : []
  const name = files
    .filter((file) => file.endsWith('.excalidraw') && !file.endsWith('-proposal.excalidraw'))
    .map((file) => file.replace('.excalidraw', ''))
    .filter((candidate) => feature === candidate || feature.startsWith(`${candidate}-`))
    .sort((a, b) => b.length - a.length)
    .at(0)
  if (!name) return []
  return [`${name}.excalidraw`, `${name}-proposal.excalidraw`]
    .filter((file) => files.includes(file))
    .map((file) => join(folder, file))
}

const featureText = (cwd) => {
  const feature = currentFeature(cwd)
  if (!feature) return ''
  const flows = flowFiles(cwd, feature)
  if (!flows.length) {
    return `You work on the feature "${feature}" (from the branch name). It has no flow yet: use /flow before it changes its structure.`
  }
  return [
    `You work on the feature "${feature}" (from the branch name). Its flow:`,
    ...flows.map((file) => `\n${file.split('/').at(-1)}:\n${run('node', [DRAW_SCRIPT, 'read', file], cwd).trim()}`),
  ].join('\n')
}

const sessionContext = (cwd) => {
  const blueprint = readText(blueprintPath(cwd))
  return [
    readText(STANDARDS).trim(),
    blueprint
      ? `# Project blueprint (docs/blueprint.md)\n\n${blueprint.trim()}`
      : 'This project has no docs/blueprint.md yet. Recommend /blueprint to the user once.',
    featureText(cwd),
    'For a new feature or a larger change, recommend /feature.',
  ]
    .filter(Boolean)
    .join('\n\n')
}

const input = readInput()
const cwd = input.cwd ?? process.cwd()
const event = input.hook_event_name

if (isProject(cwd) && event === 'SessionStart') {
  answer({ hookSpecificOutput: { hookEventName: event, additionalContext: sessionContext(cwd) } })
}

if (isProject(cwd) && event === 'UserPromptSubmit') {
  const top = section(readText(STANDARDS), 'Top rules')
  answer({ hookSpecificOutput: { hookEventName: event, additionalContext: `Top rules:\n${top}` } })
}
