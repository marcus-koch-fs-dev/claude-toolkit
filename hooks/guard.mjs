#!/usr/bin/env node
// PreToolUse on Write: blocks a NEW file outside the folders listed in docs/blueprint.md.
// Changing existing files is always allowed. Without a blueprint or a "## Folders" list, nothing is blocked.

import { existsSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { answer, blueprintPath, readInput, readText, section } from './lib.mjs'

// Paths in backticks, e.g. `apps/web/src/features`
const allowedFolders = (cwd) =>
  [...section(readText(blueprintPath(cwd)), 'Folders').matchAll(/`([^`]+)`/g)].map(([, path]) =>
    path.replace(/^\.\//, '').replace(/\/+$/, ''),
  )

const isInside = (path, folder) => path === folder || path.startsWith(`${folder}/`)

const blockReason = (cwd, filePath) => {
  if (!filePath || existsSync(filePath)) return ''
  const path = relative(cwd, resolve(cwd, filePath))
  const isRootFile = !path.includes('/')
  if (path.startsWith('..') || isAbsolute(path) || isRootFile) return ''
  const folders = allowedFolders(cwd)
  if (!folders.length || folders.some((folder) => isInside(path, folder))) return ''
  return `New file ${path} is outside the folders in docs/blueprint.md (## Folders). Do not work around this. Ask the user: if they agree, add the folder to docs/blueprint.md first (and draw it with /flow or /blueprint), then write the file.`
}

const input = readInput()
const cwd = input.cwd ?? process.cwd()
const reason = blockReason(cwd, input.tool_input?.file_path)

if (reason) {
  answer({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  })
}
