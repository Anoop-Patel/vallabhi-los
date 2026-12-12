/**
 * In-browser "database" for the mock API.
 * State lives in memory and is persisted to localStorage, so demo data
 * survives page reloads. `resetDb()` restores the seed.
 */
import { buildSeed } from './seed'
import type { DbState } from './types'

const STORAGE_KEY = 'loanflow.mockdb.v2'

let state: DbState = load()

function load(): DbState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (raw) return JSON.parse(raw) as DbState
  } catch {
    // Corrupt storage: fall through to a fresh seed
  }
  return buildSeed(new Date())
}

function persist() {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota exceeded is not fatal for a demo
  }
}

export const db = {
  get state(): Readonly<DbState> {
    return state
  },
  /**
   * Apply a change atomically: the mutator works on a copy, and the copy only
   * replaces the state if it finishes without throwing (like a DB transaction).
   */
  transaction<T>(mutate: (draft: DbState) => T): T {
    const draft = structuredClone(state)
    const result = mutate(draft)
    state = draft
    persist()
    return result
  },
}

export function resetDb() {
  state = buildSeed(new Date())
  persist()
}

/** Uploaded file contents, kept only in memory (not persisted across reloads). */
export const fileStore = new Map<string, Blob>()

export function newId(): string {
  return crypto.randomUUID()
}
