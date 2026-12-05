#!/usr/bin/env node
// Stop: a short hint for the user. Uncommitted changes → /code-review, long session → /compact.
// Each hint comes once per session.

import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { answer, isProject, readInput, run } from './lib.mjs'

const LONG_TRANSCRIPT_BYTES = 3_000_000

// Remembers what was already shown, so the same hint does not come after every answer.
const isNewState = (sessionId, state) => {
  const file = join(tmpdir(), `claude-recommend-${sessionId}`)
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : ''
  if (previous === state) return false
  writeFileSync(file, state)
  return true
}

const hints = (input, cwd) => {
  const hasChanges = Boolean(run('git', ['status', '--porcelain'], cwd).trim())
  const transcript = input.transcript_path
  const isLong = transcript && existsSync(transcript) && statSync(transcript).size > LONG_TRANSCRIPT_BYTES
  return [
    hasChanges ? 'Uncommitted changes: when the work is done, run /code-review.' : '',
    isLong ? 'Long session: after this feature, use /compact or start a new session.' : '',
  ].filter(Boolean)
}

const input = readInput()
const cwd = input.cwd ?? process.cwd()
const found = isProject(cwd) ? hints(input, cwd) : []

if (found.length && isNewState(input.session_id ?? 'unknown', found.join('|'))) {
  answer({ systemMessage: found.join(' ') })
}
