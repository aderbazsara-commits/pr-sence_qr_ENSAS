import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { PROJECT_ROOT } from '../helpers/jetable.js'

function collectFiles(dir, exts) {
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts))
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full)
    }
  }
  return out
}

describe('Hygiène du bundle et contraintes de sécurité hors ligne', () => {
  it('Aucun identifiant superutilisateur ou secret dans src/, pb_hooks/ et pb_public/', () => {
    const files = [
      ...collectFiles(path.join(PROJECT_ROOT, 'src'), ['.js', '.vue', '.css']),
      ...collectFiles(path.join(PROJECT_ROOT, 'pb_hooks'), ['.js']),
      ...collectFiles(path.join(PROJECT_ROOT, 'pb_public'), ['.js', '.html', '.css']),
    ]

    const interdits = [
      'exploitant@',
      'ExploitantLocal',
      'ChangeMeSuperuser',
      'jetable-su@',
      'JetableSuperUser2026!',
      'PresenceQR2026!',
    ]

    for (const f of files) {
      const content = fs.readFileSync(f, 'utf8')
      for (const motif of interdits) {
        assert.equal(
          content.includes(motif),
          false,
          `Motif interdit "${motif}" trouvé dans ${path.relative(PROJECT_ROOT, f)}`,
        )
      }
    }
  })

  it('Aucune URL externe ni API de contexte sécurisé dans src/ et pb_public/', () => {
    const srcFiles = collectFiles(path.join(PROJECT_ROOT, 'src'), ['.js', '.vue', '.css'])
    const pubFiles = collectFiles(path.join(PROJECT_ROOT, 'pb_public'), ['.js', '.html', '.css'])

    const apisContexteSecurise = [
      'crypto.subtle',
      'crypto.randomUUID',
      'navigator.geolocation',
      'serviceWorker',
      'navigator.clipboard',
      'getUserMedia',
      'new Notification',
    ]

    for (const f of srcFiles) {
      const content = fs.readFileSync(f, 'utf8')
      for (const api of apisContexteSecurise) {
        // Exception voulue : la photo de pointage exige la caméra en direct (servie en HTTPS)
        if (api === 'getUserMedia' && f.endsWith('CameraCapture.vue')) continue
        assert.equal(
          content.includes(api),
          false,
          `API réservée aux contextes sécurisés "${api}" trouvée dans ${path.relative(PROJECT_ROOT, f)}`,
        )
      }
    }

    // Aucune URL externe dans src/ (strict) ni dans pb_public/ (hors chaînes internes des bibliothèques Vue/PocketBase)
    for (const f of srcFiles) {
      const content = fs.readFileSync(f, 'utf8')
      const urls = content.match(/https?:\/\/[^\s"'`)>]+/g) || []
      for (const u of urls) {
        const autorisee = u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')
        assert.equal(
          autorisee,
          true,
          `URL externe non autorisée "${u}" dans ${path.relative(PROJECT_ROOT, f)}`,
        )
      }
    }

    for (const f of pubFiles) {
      const content = fs.readFileSync(f, 'utf8')
      const urls = content.match(/https?:\/\/[^\s"'`)>]+/g) || []
      for (const u of urls) {
        const autorisee =
          u.startsWith('http://localhost') ||
          u.startsWith('http://127.0.0.1') ||
          u.startsWith('http://www.w3.org/') ||
          u.startsWith('https://vuejs.org/error-reference/') ||
          u.startsWith('https://github.com/pocketbase/js-sdk') ||
          u.startsWith('https://pocketbase.io/')
        assert.equal(
          autorisee,
          true,
          `URL externe non autorisée "${u}" dans ${path.relative(PROJECT_ROOT, f)}`,
        )
      }
    }
  })

  it('Module IA installé : modèle exporté, données synthétiques, aucune dépendance ML', () => {
    const modelPath = path.join(PROJECT_ROOT, 'ml/model.json')
    assert.equal(fs.existsSync(modelPath), true)
    const model = JSON.parse(fs.readFileSync(modelPath, 'utf8'))
    assert.equal(model.donnees, 'synthetiques')
    assert.equal(model.w.length, model.noms.length)
    const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'))
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).join(' ')
    assert.equal(/tensorflow|brain\.js|onnx|scikit|ml-/i.test(deps), false)
  })
})