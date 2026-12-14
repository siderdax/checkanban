import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

// `PRAGMA data_version` moves when *another* connection commits. A connection that
// never writes therefore sees every change: the app's own writes (web, MCP) and
// the agent process that shares the file.
const POLL_MS = 1000

const listeners = new Set<() => void>()
let watcher: DatabaseSync | undefined
let timer: ReturnType<typeof setInterval> | undefined

function start() {
  if (timer) return
  useRepository() // the file exists and is migrated
  const db = new DatabaseSync(resolve(String(useRuntimeConfig().databasePath)), { readOnly: true })
  const statement = db.prepare('PRAGMA data_version')
  const read = () => Number(statement.get()?.data_version)
  let version = read()
  watcher = db
  timer = setInterval(() => {
    const next = read()
    if (next === version) return
    version = next
    for (const listener of listeners) listener()
  }, POLL_MS)
}

function stop() {
  clearInterval(timer)
  timer = undefined
  watcher?.close()
  watcher = undefined
}

/** Calls `listener` after the database changes. Polls only while somebody listens. */
export function onDatabaseChange(listener: () => void): () => void {
  listeners.add(listener)
  start()
  return () => {
    if (listeners.delete(listener) && !listeners.size) stop()
  }
}
