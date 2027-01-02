import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const appVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version
let commit = 'unversioned'
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() } catch {}
// Vite evaluates its bundled config separately. Share the exact build clock
// through the process environment so JS, single HTML, SW and version.json agree.
const builtAt = process.env.QR_BUILD_TIME || (process.env.QR_BUILD_TIME = new Date().toISOString())
const fingerprint = crypto.createHash('sha256').update(builtAt)
for (const dir of ['src', 'public', '../qrcode-web-shared']) {
  for (const name of fs.readdirSync(path.join(root, dir)).sort()) {
    const full = path.join(root, dir, name)
    if (fs.statSync(full).isFile()) fingerprint.update(fs.readFileSync(full))
  }
}
export const buildInfo = {
  appVersion, buildId: appVersion + '-' + commit.slice(0, 8) + '-' + fingerprint.digest('hex').slice(0, 10),
  protocolVersions: ['QRT/1', 'large-qrcode-transfer/1.0', 'plain'], commit, builtAt,
}
