import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { spawn, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import PocketBase from 'pocketbase'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const PROJECT_ROOT = path.resolve(__dirname, '../..')

export function getPocketBaseBinary() {
  const exe = process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'
  const binPath = path.join(PROJECT_ROOT, 'bin', exe)
  if (fs.existsSync(binPath)) return binPath
  return exe
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

async function waitForReady(baseUrl, timeoutMs = 15000) {
  const start = Date.now()
  let lastErr = ''
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/presenceqr/etat-serveur`)
      if (res.ok) return
      lastErr = `HTTP ${res.status} ${await res.text()}`
    } catch (e) {
      lastErr = e.message
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error(`PocketBase n'a pas démarré dans le délai imparti (${baseUrl}): ${lastErr}`)
}

async function stopChildAndClean(child, tmpDir) {
  if (child && child.exitCode === null) {
    await new Promise((resolve) => {
      const t = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // ignore
        }
        resolve()
      }, 3000)
      child.once('exit', () => {
        clearTimeout(t)
        resolve()
      })
      try {
        child.kill()
      } catch {
        clearTimeout(t)
        resolve()
      }
    })
  }
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  } catch {
    // ignore cleanup EPERM on Windows temp dir
  }
}

/**
 * Démarre une instance PocketBase jetable (dossier temporaire, port libre, base vide)
 * pour les tests automatisés d'accès et de charge.
 */
export async function lancerInstanceJetable() {
  const pbBin = getPocketBaseBinary()
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'presenceqr-jetable-'))
  const dataDir = path.join(tmpDir, 'pb_data')
  const port = await getFreePort()
  const baseUrl = `http://127.0.0.1:${port}`

  const migrationsDir = path.join(PROJECT_ROOT, 'pb_migrations')
  const hooksDir = path.join(PROJECT_ROOT, 'pb_hooks')
  const publicDir = path.join(PROJECT_ROOT, 'pb_public')

  const suEmail = 'jetable-su@presenceqr.test'
  const suPass = 'JetableSuperUser2026!'

  execFileSync(
    pbBin,
    ['migrate', 'up', `--dir=${dataDir}`, `--migrationsDir=${migrationsDir}`],
    { cwd: PROJECT_ROOT, stdio: 'pipe' },
  )

  execFileSync(
    pbBin,
    ['superuser', 'upsert', suEmail, suPass, `--dir=${dataDir}`],
    { cwd: PROJECT_ROOT, stdio: 'pipe' },
  )

  const child = spawn(
    pbBin,
    [
      'serve',
      `--http=127.0.0.1:${port}`,
      `--dir=${dataDir}`,
      `--migrationsDir=${migrationsDir}`,
      `--hooksDir=${hooksDir}`,
      `--publicDir=${publicDir}`,
      '--indexFallback=true',
    ],
    {
      cwd: PROJECT_ROOT,
      env: {
        ...process.env,
        PRESENCEQR_TOKEN_SECRET: 'jetable-test-secret-hmac-2026-ok',
        PRESENCEQR_PHOTO_OBLIGATOIRE: 'false',
      },
      stdio: 'pipe',
    },
  )

  let stderrBuf = ''
  let stdoutBuf = ''
  child.stdout.on('data', (d) => {
    stdoutBuf += d.toString()
  })
  child.stderr.on('data', (d) => {
    stderrBuf += d.toString()
  })

  try {
    await waitForReady(baseUrl)
  } catch (err) {
    await stopChildAndClean(child, tmpDir)
    throw new Error(`${err.message}\nSTDOUT:\n${stdoutBuf}\nSTDERR:\n${stderrBuf}`)
  }

  const suClient = new PocketBase(baseUrl)
  suClient.autoCancellation(false)
  await suClient.collection('_superusers').authWithPassword(suEmail, suPass)

  return {
    baseUrl,
    dataDir,
    suClient,
    createClient() {
      const c = new PocketBase(baseUrl)
      c.autoCancellation(false)
      return c
    },
    async stop() {
      await stopChildAndClean(child, tmpDir)
    },
  }
}