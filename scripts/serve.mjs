import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { demarrerProxyHttps } from './https-proxy.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function loadEnvFile() {
  const envPath = path.join(ROOT, '.env')
  if (!fs.existsSync(envPath)) return
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim()
    if (!(key in process.env)) {
      process.env[key] = val
    }
  }
}

function estIpPrivee(ip) {
  if (ip.startsWith('192.168.')) return 3
  if (ip.startsWith('10.')) return 2
  const m = ip.match(/^172\.(\d+)\./)
  if (m) {
    const o = Number(m[1])
    if (o >= 16 && o <= 31) return 1
  }
  return 0
}

function detecterIpLocale() {
  const ifaces = os.networkInterfaces()
  const candidates = []
  const virtualRe = /virtual|vmware|vbox|hyper-v|vethernet|wsl|docker|tap|tun|loopback|bluetooth/i

  for (const [nom, addrs] of Object.entries(ifaces)) {
    if (!Array.isArray(addrs)) continue
    for (const addr of addrs) {
      const estIpv4 = addr.family === 'IPv4' || addr.family === 4
      if (!estIpv4 || addr.internal) continue
      if (!addr.address || addr.address.startsWith('169.254.')) continue

      let score = estIpPrivee(addr.address) * 10
      if (!virtualRe.test(nom)) score += 100
      if (/wi-?fi|wlan|wireless/i.test(nom)) score += 20
      else if (/ethernet|eth|en\d/i.test(nom)) score += 10
      candidates.push({ nom, ip: addr.address, score })
    }
  }

  candidates.sort((a, b) => b.score - a.score)
  return candidates[0] || null
}

loadEnvFile()

const host = process.env.PB_HOST || '0.0.0.0'
const port = process.env.PB_PORT || '8090'
const overrideQrBase = String(process.env.PRESENCEQR_QR_BASE_URL || '').trim().replace(/\/+$/, '')
const detected = overrideQrBase ? null : detecterIpLocale()
const qrBaseUrl =
  overrideQrBase ||
  (host === '127.0.0.1' || host === 'localhost'
    ? ''
    : detected
      ? `http://${detected.ip}:${port}`
      : '')

if (qrBaseUrl) {
  process.env.PRESENCEQR_QR_BASE_URL = qrBaseUrl
}

console.log('--- PrésenceQR / PocketBase ---')
console.log(`Écoute serveur : ${host}:${port}`)
console.log(`Accès PC local : http://localhost:${port}`)
// HTTPS en plus du HTTP : permet la caméra en direct sur les autres PC
const portHttps = process.env.PRESENCEQR_HTTPS_PORT || '8443'
const ipPc = detecterIpLocale()?.ip
if (ipPc) console.log(`Autres PC      : https://${ipPc}:${portHttps}`)
if (qrBaseUrl) {
  const source = overrideQrBase
    ? 'configuré via PRESENCEQR_QR_BASE_URL (.env)'
    : `détecté automatiquement sur « ${detected.nom} »`
  console.log(`URL QR mobile  : ${qrBaseUrl} (${source})`)
} else {
  console.warn(
    'URL QR mobile  : aucune adresse IPv4 locale détectée (repli sur window.location.origin).',
  )
}
console.log('-------------------------------')

const exe = process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'
const binPath = path.join(ROOT, 'bin', exe)
const cmd = fs.existsSync(binPath) ? binPath : exe

const args = [
  'serve',
  `--http=${host}:${port}`,
  `--dir=${path.join(ROOT, 'pb_data')}`,
  `--migrationsDir=${path.join(ROOT, 'pb_migrations')}`,
  `--hooksDir=${path.join(ROOT, 'pb_hooks')}`,
  `--publicDir=${path.join(ROOT, 'pb_public')}`,
  '--indexFallback=true',
  '--automigrate=false',
]

const child = spawn(cmd, args, {
  cwd: ROOT,
  env: process.env,
  stdio: 'inherit',
})

demarrerProxyHttps({
  dossier: path.join(ROOT, '.certs'),
  ip: ipPc,
  port: Number(portHttps),
  portCible: Number(port),
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})