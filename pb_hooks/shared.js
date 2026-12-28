// Fonctions partagées pour les hooks PocketBase (Goja ES)

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]

function utf8ToBytes(str) {
  const bytes = []
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i)
    if (c < 0x80) {
      bytes.push(c)
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f))
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i)
      const cp = 0x10000 + ((c & 0x3ff) << 10) + (c2 & 0x3ff)
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      )
    } else {
      bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f))
    }
  }
  return bytes
}

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n))
}

function sha256Bytes(msgBytes) {
  const bytes = msgBytes.slice()
  const bitLen = bytes.length * 8
  bytes.push(0x80)
  while ((bytes.length + 8) % 64 !== 0) bytes.push(0)
  const highBits = Math.floor(bitLen / 0x100000000)
  const lowBits = bitLen >>> 0
  bytes.push(
    (highBits >>> 24) & 0xff,
    (highBits >>> 16) & 0xff,
    (highBits >>> 8) & 0xff,
    highBits & 0xff,
    (lowBits >>> 24) & 0xff,
    (lowBits >>> 16) & 0xff,
    (lowBits >>> 8) & 0xff,
    lowBits & 0xff,
  )
  let h0 = 0x6a09e667,
    h1 = 0xbb67ae85,
    h2 = 0x3c6ef372,
    h3 = 0xa54ff53a,
    h4 = 0x510e527f,
    h5 = 0x9b05688c,
    h6 = 0x1f83d9ab,
    h7 = 0x5be0cd19
  const w = new Array(64)
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4
      w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let a = h0,
      b = h1,
      c = h2,
      d = h3,
      e = h4,
      f = h5,
      g = h6,
      h = h7
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
    h5 = (h5 + f) >>> 0
    h6 = (h6 + g) >>> 0
    h7 = (h7 + h) >>> 0
  }
  const out = []
  for (const val of [h0, h1, h2, h3, h4, h5, h6, h7]) {
    out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff)
  }
  return out
}

function sha256Hex(str) {
  return sha256Bytes(utf8ToBytes(String(str)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function hashDeviceId(deviceId) {
  const brut = String(deviceId || '').trim()
  if (!brut || brut.length < 8) return ''
  return sha256Hex('presenceqr-device:' + brut)
}

function hashDeviceCookie(cookieVal) {
  const brut = String(cookieVal || '').trim()
  if (!brut || brut.length < 16) return ''
  return sha256Hex('presenceqr-cookie:' + brut)
}

function lireHeader(e, nom) {
  try {
    if (e.request && e.request.header && typeof e.request.header.get === 'function') {
      const val = e.request.header.get(nom)
      if (val) return String(val)
    }
  } catch {
    // repli vers requestInfo()
  }
  try {
    if (typeof e.requestInfo === 'function') {
      const hdrs = (e.requestInfo() && e.requestInfo().headers) || {}
      const low = String(nom || '').toLowerCase()
      const snake = low.replace(/-/g, '_')
      if (hdrs[snake]) return String(hdrs[snake])
      if (hdrs[low]) return String(hdrs[low])
      if (hdrs[nom]) return String(hdrs[nom])
    }
  } catch {
    return ''
  }
  return ''
}

function lireCookie(e, nom) {
  try {
    const raw = lireHeader(e, 'Cookie')
    if (!raw) return ''
    const parts = raw.split(';')
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i].trim()
      const eq = p.indexOf('=')
      if (eq <= 0) continue
      const k = p.slice(0, eq).trim()
      if (k === nom) return decodeURIComponent(p.slice(eq + 1).trim())
    }
  } catch {
    return ''
  }
  return ''
}

function assurerCookieAppareil(e) {
  const NOM = 'pqr_dev'
  const existant = lireCookie(e, NOM)
  if (existant && existant.length >= 16) {
    return existant
  }
  const nouveau = $security.randomString(32)
  try {
    if (typeof e.setCookie === 'function') {
      e.setCookie(
        new Cookie({
          name: NOM,
          value: nouveau,
          path: '/',
          httpOnly: true,
          sameSite: 2, // http.SameSiteLaxMode
          maxAge: 31536000,
        }),
      )
    } else if (e.response && typeof e.response.header === 'function') {
      e.response
        .header()
        .add(
          'Set-Cookie',
          NOM +
            '=' +
            encodeURIComponent(nouveau) +
            '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000',
        )
    }
  } catch (err) {
    console.error('Erreur Set-Cookie pqr_dev:', err)
  }
  return nouveau
}

function lireAutorisationsAppareil(seance) {
  try {
    const raw = seance.getString('autorisationsAppareil')
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function lireTentativesMasquees(seance) {
  try {
    const raw = seance.getString('tentativesMasquees')
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function normaliserLibelleAppareil(label) {
  return String(label || '')
    .replace(/\uFFFD/g, '-')
    .replace(/\u00B7/g, '-')
    .trim()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+-\s+/g, ' - ')
    .slice(0, 180)
}

function notifierAdmins(titre, message, type, lien) {
  try {
    const admins = $app.findRecordsByFilter(
      'users',
      "role = 'administrateur' && actif = true",
      '',
      50,
      0,
    )
    for (const adm of admins) {
      creerNotification(adm.id, titre, message, type, lien)
    }
  } catch (err) {
    console.error('Erreur notifierAdmins:', err)
  }
}

// Recherche si un appareil (hash X-Device-Id ou hash cookie HttpOnly pqr_dev)
// est déjà associé en tant qu'appareil de confiance à un autre compte étudiant.
// Retourne l'enregistrement du propriétaire (usage strictement interne serveur — ne jamais exposer à un autre étudiant).
function trouverAutreEtudiantParAppareil(deviceHash, cookieHash, exclureUserId) {
  if (deviceHash) {
    try {
      const found = $app.findRecordsByFilter(
        'users',
        "role = 'etudiant' && id != {:eid} && appareilId = {:dh}",
        '',
        1,
        0,
        { eid: exclureUserId || '', dh: deviceHash },
      )
      if (found.length > 0) {
        return { user: found[0], vecteur: 'device_id' }
      }
    } catch {
      // ignorer si champ absent
    }
  }
  if (cookieHash) {
    try {
      const foundC = $app.findRecordsByFilter(
        'users',
        "role = 'etudiant' && id != {:eid} && appareilCookieHash = {:ch}",
        '',
        1,
        0,
        { eid: exclureUserId || '', ch: cookieHash },
      )
      if (foundC.length > 0) {
        return { user: foundC[0], vecteur: 'cookie_httponly' }
      }
    } catch {
      // ignorer si champ absent
    }
  }
  return null
}

function libelleMotifRefusPointage(action) {
  if (action === 'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE') {
    return 'Appareil déjà associé à un autre compte étudiant'
  }
  if (action === 'TENTATIVE_POINTAGE_MEME_APPAREIL') {
    return 'Appareil déjà utilisé par un autre étudiant durant cette séance'
  }
  if (action === 'TENTATIVE_POINTAGE_APPAREIL_DIFERENT') {
    return 'Appareil différent de l’appareil de confiance enregistré'
  }
  return 'Tentative de pointage refusée'
}

function codeMotifRefusPointage(action) {
  if (action === 'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE') {
    return 'APPAREIL_ASSOCIE_AUTRE_COMPTE'
  }
  if (action === 'TENTATIVE_POINTAGE_MEME_APPAREIL') {
    return 'APPAREIL_DEJA_UTILISE'
  }
  if (action === 'TENTATIVE_POINTAGE_APPAREIL_DIFERENT') {
    return 'APPAREIL_NON_RECONNU'
  }
  return 'REFUSE'
}

function hmacSha256Hex(secret, message) {
  let keyBytes = utf8ToBytes(String(secret))
  if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes)
  const paddedKey = new Array(64).fill(0)
  for (let i = 0; i < keyBytes.length; i++) paddedKey[i] = keyBytes[i]
  const oKeyPad = paddedKey.map((b) => b ^ 0x5c)
  const iKeyPad = paddedKey.map((b) => b ^ 0x36)
  const inner = sha256Bytes(iKeyPad.concat(utf8ToBytes(String(message))))
  const outer = sha256Bytes(oKeyPad.concat(inner))
  return outer.map((b) => b.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function genererJeton(seanceId, secret, maintenantMs, fenetreMs) {
  const win = fenetreMs || 20000
  const now = maintenantMs || Date.now()
  const expireLe = Math.floor(now + win)
  const expireBase36 = expireLe.toString(36)
  const signature = hmacSha256Hex(secret, seanceId + ':' + expireBase36).slice(0, 24)
  return { jeton: expireBase36 + '.' + signature, expireLe: expireLe }
}

function verifierJeton(jeton, seanceId, secret, maintenantMs) {
  const now = maintenantMs || Date.now()
  if (!jeton || typeof jeton !== 'string' || !seanceId || !secret) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const parts = jeton.trim().split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const expireBase36 = parts[0]
  const signature = parts[1]
  const expireLe = parseInt(expireBase36, 36)
  if (!Number.isFinite(expireLe) || expireLe <= 0 || expireLe.toString(36) !== expireBase36) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const attendu = hmacSha256Hex(secret, seanceId + ':' + expireBase36).slice(0, 24)
  if (!constantTimeEqual(signature, attendu)) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  if (now > expireLe) {
    return { valide: false, motif: 'JETON_EXPIRE', expireLe: expireLe }
  }
  return { valide: true, expireLe: expireLe }
}

const ALPHABET_CODE_COURT = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function normaliserCodeCourt(saisie) {
  if (typeof saisie !== 'string') return null
  const nettoye = saisie.toUpperCase().replace(/[\s-]+/g, '')
  if (nettoye.length !== 6) return null
  for (let i = 0; i < nettoye.length; i++) {
    if (ALPHABET_CODE_COURT.indexOf(nettoye[i]) === -1) return null
  }
  return nettoye.slice(0, 3) + '-' + nettoye.slice(3, 6)
}

function genererCodeCourt() {
  let brut = ''
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * ALPHABET_CODE_COURT.length) % ALPHABET_CODE_COURT.length
    brut += ALPHABET_CODE_COURT[idx]
  }
  return brut.slice(0, 3) + '-' + brut.slice(3, 6)
}

// Ticket "photo" : expiration.signature, lié à la séance et à l'étudiant (2 minutes)
function creerTicketPhoto(seanceId, userId) {
  const exp = Date.now() + 120000
  const sig = $security.hs256('photo|' + seanceId + '|' + userId + '|' + exp, getTokenSecret())
  return exp + '.' + sig
}

function verifierTicketPhoto(ticket, seanceId, userId) {
  const parts = String(ticket || '').split('.')
  if (parts.length !== 2 || !(Number(parts[0]) >= Date.now())) return false
  const attendu = $security.hs256(
    'photo|' + seanceId + '|' + userId + '|' + parts[0],
    getTokenSecret(),
  )
  return $security.equal(attendu, parts[1])
}

function getTokenSecret() {
  const envSecret = $os.getenv('PRESENCEQR_TOKEN_SECRET')
  if (envSecret && envSecret.length >= 16) return envSecret
  const store = $app.store()
  return store.getOrSet('presenceqr_token_secret', function () {
    return $security.randomString(48)
  })
}

function checkRateLimit(cle, limite, fenetreMs) {
  const store = $app.store()
  const key = 'rl:' + cle
  const now = Date.now()
  let timestamps = store.get(key) || []
  timestamps = timestamps.filter(function (t) {
    return now - t < fenetreMs
  })
  if (timestamps.length >= limite) {
    store.set(key, timestamps)
    return false
  }
  timestamps.push(now)
  store.set(key, timestamps)
  return true
}

function isRateLimited(cle, limite, fenetreMs) {
  const store = $app.store()
  const key = 'rl:' + cle
  const now = Date.now()
  let timestamps = store.get(key) || []
  timestamps = timestamps.filter(function (t) {
    return now - t < fenetreMs
  })
  store.set(key, timestamps)
  return timestamps.length >= limite
}

function recordRateLimitHit(cle, fenetreMs) {
  const store = $app.store()
  const key = 'rl:' + cle
  const now = Date.now()
  let timestamps = store.get(key) || []
  timestamps = timestamps.filter(function (t) {
    return now - t < fenetreMs
  })
  timestamps.push(now)
  store.set(key, timestamps)
}

function clearRateLimit(cle) {
  $app.store().remove('rl:' + cle)
}

function ensureActiveAuth(e) {
  if (!e.auth) {
    return { ok: false, status: 401, code: 'NON_AUTHENTIFIE', message: 'Authentification requise.' }
  }
  if (!e.auth.getBool('actif')) {
    return {
      ok: false,
      status: 401,
      code: 'COMPTE_INACTIF',
      message: 'Votre compte a été désactivé par l’administration.',
    }
  }
  return { ok: true, user: e.auth }
}

function logAudit(action, collection, enregistrementId, avant, apres, authRecord, ip) {
  try {
    const col = $app.findCollectionByNameOrId('audit_logs')
    const rec = new Record(col)
    rec.set('action', action)
    rec.set('collection', collection)
    rec.set('enregistrementId', enregistrementId || '')
    rec.set('avant', avant || null)
    rec.set('apres', apres || null)
    if (authRecord) {
      rec.set('auteur', authRecord.id)
      rec.set('auteurLabel', (authRecord.getString('nom') || '') + ' (' + authRecord.email() + ')')
    } else {
      rec.set('auteurLabel', 'systeme')
    }
    rec.set('ip', ip || '')
    rec.set('ts', new Date().toISOString())
    $app.save(rec)
  } catch (err) {
    console.error('Erreur logAudit:', err)
  }
}

function creerNotification(destinataireId, titre, message, type, lien) {
  try {
    const col = $app.findCollectionByNameOrId('notifications')
    const rec = new Record(col)
    rec.set('destinataire', destinataireId)
    rec.set('titre', titre)
    rec.set('message', message)
    rec.set('type', type)
    rec.set('lien', lien || '')
    rec.set('lu', false)
    rec.set('creeLe', new Date().toISOString())
    $app.save(rec)
  } catch (err) {
    console.error('Erreur notification:', err)
  }
}

function parsePbDateMs(val) {
  if (!val) return NaN
  const s = String(val).trim().replace(' ', 'T')
  const iso = s.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(s) ? s : s + 'Z'
  return Date.parse(iso)
}

function cloturerSiExpiree(seanceRecord, nowMs) {
  const now = nowMs || Date.now()
  if (!seanceRecord.getBool('ouvert')) {
    return false
  }
  const finMs = parsePbDateMs(seanceRecord.getString('fin'))
  if (Number.isFinite(finMs) && now > finMs) {
    seanceRecord.set('ouvert', false)
    seanceRecord.set('statut', 'close')
    seanceRecord.set('jeton', '')
    seanceRecord.set('autorisationsAppareil', '{}')
    $app.save(seanceRecord)
    return true
  }
  return false
}

function genererMotDePasseTemporaire() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$'
  let mdp = ''
  for (let i = 0; i < 12; i++) {
    mdp += chars[Math.floor(Math.random() * chars.length)]
  }
  return mdp
}

function verifierRattachementModule(enseignantId, moduleId) {
  try {
    const recs = $app.findRecordsByFilter(
      'enseignants_modules',
      'enseignant = {:eid} && module = {:mid}',
      '',
      1,
      0,
      { eid: enseignantId, mid: moduleId },
    )
    return recs.length > 0
  } catch {
    return false
  }
}

function sontModuleEtGroupeCompatibles(modRecord, grpRecord) {
  if (!modRecord || !grpRecord) return false
  const modFil = String(modRecord.getString('filiere') || '').trim()
  const grpFil = String(grpRecord.getString('filiere') || '').trim()
  if (modFil && grpFil !== modFil) return false
  if (grpFil && modFil && grpFil !== modFil) return false

  const modAn = modRecord.getInt('annee') || 0
  const grpAn = grpRecord.getInt('annee') || 0
  if (modAn > 0 && grpAn !== modAn) return false

  const modOpt = String(modRecord.getString('option') || '').trim()
  const grpOpt = String(grpRecord.getString('option') || '').trim()
  if (modOpt && grpOpt !== modOpt) return false
  if (modAn === 1 && grpOpt) return false

  return true
}

function verifierAffectationSeance(enseignantId, moduleId, groupeId, verifierProf) {
  let mod
  let grp
  try {
    mod = $app.findRecordById('modules', moduleId)
  } catch {
    return { ok: false, status: 400, code: 'MODULE_INTROUVABLE', message: 'Module introuvable.' }
  }
  try {
    grp = $app.findRecordById('groupes', groupeId)
  } catch {
    return { ok: false, status: 400, code: 'GROUPE_INTROUVABLE', message: 'Groupe introuvable.' }
  }

  if (!sontModuleEtGroupeCompatibles(mod, grp)) {
    return {
      ok: false,
      status: 400,
      code: 'GROUPE_INCOMPATIBLE',
      message:
        'Le groupe « ' +
        grp.getString('nom') +
        ' » est incompatible avec le module « ' +
        mod.getString('code') +
        ' » (filière, année ou option).',
    }
  }

  if (verifierProf) {
    let recs = []
    try {
      recs = $app.findRecordsByFilter(
        'enseignants_modules',
        'enseignant = {:eid} && module = {:mid}',
        '',
        1,
        0,
        { eid: enseignantId, mid: moduleId },
      )
    } catch {
      recs = []
    }
    if (recs.length === 0) {
      return {
        ok: false,
        status: 403,
        code: 'ACCES_REFUSE',
        message: 'Vous n’êtes pas rattaché à ce module.',
      }
    }
    const assignedGroupes = recs[0].getStringSlice('groupes') || []
    if (assignedGroupes.indexOf(groupeId) === -1) {
      return {
        ok: false,
        status: 403,
        code: 'GROUPE_NON_AFFECTE',
        message: 'Vous n’êtes pas affecté au groupe « ' + grp.getString('nom') + ' » pour ce module.',
      }
    }
  }

  return { ok: true, mod: mod, grp: grp }
}

function inferrerMetaGroupe(nomGroupe) {
  const norm = String(nomGroupe || '')
    .trim()
    .toUpperCase()
  const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'
  const FILIERE_GTR = 'Génie des Télécommunications et Réseaux'
  const FILIERE_GATE = 'Génie Aéronautique et Technologies de l’Espace'
  if (norm === 'GIIA') {
    return { filiere: FILIERE_GIIA, annee: 1, option: '', niveau: FILIERE_GIIA + ' — 1re année' }
  }
  if (norm === 'GI-2A') {
    return {
      filiere: FILIERE_GIIA,
      annee: 2,
      option: 'GI',
      niveau: FILIERE_GIIA + ' — 2e année (Option GI)',
    }
  }
  if (norm === 'IDIA-2A') {
    return {
      filiere: FILIERE_GIIA,
      annee: 2,
      option: 'IDIA',
      niveau: FILIERE_GIIA + ' — 2e année (Option IDIA)',
    }
  }
  if (norm === 'GI-3A') {
    return {
      filiere: FILIERE_GIIA,
      annee: 3,
      option: 'GI',
      niveau: FILIERE_GIIA + ' — 3e année (Option GI)',
    }
  }
  if (norm === 'IDIA-3A') {
    return {
      filiere: FILIERE_GIIA,
      annee: 3,
      option: 'IDIA',
      niveau: FILIERE_GIIA + ' — 3e année (Option IDIA)',
    }
  }
  const mGtr = norm.match(/^GTR-([123])A$/)
  if (mGtr) {
    const an = parseInt(mGtr[1], 10)
    return {
      filiere: FILIERE_GTR,
      annee: an,
      option: '',
      niveau: FILIERE_GTR + ' — ' + (an === 1 ? '1re année' : an + 'e année'),
    }
  }
  const mGate = norm.match(/^GATE-([123])A$/)
  if (mGate) {
    const an = parseInt(mGate[1], 10)
    return {
      filiere: FILIERE_GATE,
      annee: an,
      option: '',
      niveau: FILIERE_GATE + ' — ' + (an === 1 ? '1re année' : an + 'e année'),
    }
  }
  return { filiere: '', annee: 0, option: '', niveau: '' }
}

function genererCodeCourtUnique() {
  for (let i = 0; i < 15; i++) {
    const code = genererCodeCourt()
    const existants = $app.findRecordsByFilter('seances', 'codeCourt = {:c}', '', 1, 0, {
      c: code,
    })
    if (existants.length === 0) return code
  }
  return genererCodeCourt()
}

function getQrBaseUrl() {
  return String($os.getenv('PRESENCEQR_QR_BASE_URL') || '')
    .trim()
    .replace(/\/+$/, '')
}

function construireEtatSeance(seance, nowMs, inclureSecrets) {
  const obj = {
    id: seance.id,
    module: seance.getString('module'),
    groupe: seance.getString('groupe'),
    enseignant: seance.getString('enseignant'),
    debut: seance.getString('debut'),
    fin: seance.getString('fin'),
    seuilRetardMin: seance.getInt('seuilRetardMin'),
    ouvert: seance.getBool('ouvert'),
    statut: seance.getString('statut'),
    origineSeanceId: seance.getString('origineSeanceId'),
    serveurMaintenant: new Date(nowMs).toISOString(),
  }
  if (inclureSecrets) {
    obj.codeCourt = seance.getString('codeCourt')
    obj.jeton = seance.getString('jeton')
    obj.jetonExpire = seance.getString('jetonExpire')
    const qrBaseUrl = getQrBaseUrl()
    if (qrBaseUrl) obj.qrBaseUrl = qrBaseUrl
  }
  return obj
}

function requireAdmin(e) {
  const auth = ensureActiveAuth(e)
  if (!auth.ok) {
    return { ok: false, res: e.json(auth.status, { code: auth.code, message: auth.message }) }
  }
  if (auth.user.getString('role') !== 'administrateur') {
    return {
      ok: false,
      res: e.json(403, { code: 'ACCES_REFUSE', message: 'Action réservée aux administrateurs.' }),
    }
  }
  return { ok: true, admin: auth.user }
}

function executerPdf(payload) {
  const idTmp = $security.randomString(16)
  const tmpDir = $os.tempDir()
  const jsonPath = tmpDir + '/presenceqr_' + idTmp + '.json'
  const pdfPath = tmpDir + '/presenceqr_' + idTmp + '.pdf'
  const scriptPath = __hooks + '/../scripts/render_pdf.mjs'

  try {
    $os.writeFile(jsonPath, JSON.stringify(payload), 0o600)
    $os.cmd('node', scriptPath, jsonPath, pdfPath).run()
    return $os.readFile(pdfPath)
  } finally {
    try {
      $os.remove(jsonPath)
    } catch {
      // ignorer
    }
    try {
      $os.remove(pdfPath)
    } catch {
      // ignorer
    }
  }
}

function formatDateFr(iso) {
  if (!iso) return '—'
  const d = new Date(String(iso).replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return String(iso)
  const pad = function (n) {
    return String(n).padStart(2, '0')
  }
  return (
    pad(d.getDate()) +
    '/' +
    pad(d.getMonth() + 1) +
    '/' +
    d.getFullYear() +
    ' ' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes())
  )
}

function csvCell(val) {
  const s = String(val === undefined || val === null ? '' : val)
  return '"' + s.replace(/"/g, '""') + '"'
}

function estEmailEtudiantValide(email) {
  const domaine = '@uca.ac.ma'
  const norm = String(email || '')
    .trim()
    .toLowerCase()
  const at = norm.indexOf('@')
  return at > 0 && norm.endsWith(domaine) && at === norm.length - domaine.length
}

module.exports = {
  creerTicketPhoto,
  verifierTicketPhoto,
  genererJeton: genererJeton,
  verifierJeton: verifierJeton,
  normaliserCodeCourt: normaliserCodeCourt,
  genererCodeCourt: genererCodeCourt,
  getTokenSecret: getTokenSecret,
  checkRateLimit: checkRateLimit,
  isRateLimited: isRateLimited,
  recordRateLimitHit: recordRateLimitHit,
  clearRateLimit: clearRateLimit,
  ensureActiveAuth: ensureActiveAuth,
  logAudit: logAudit,
  creerNotification: creerNotification,
  parsePbDateMs: parsePbDateMs,
  cloturerSiExpiree: cloturerSiExpiree,
  genererMotDePasseTemporaire: genererMotDePasseTemporaire,
  verifierRattachementModule: verifierRattachementModule,
  sontModuleEtGroupeCompatibles: sontModuleEtGroupeCompatibles,
  verifierAffectationSeance: verifierAffectationSeance,
  inferrerMetaGroupe: inferrerMetaGroupe,
  genererCodeCourtUnique: genererCodeCourtUnique,
  getQrBaseUrl: getQrBaseUrl,
  construireEtatSeance: construireEtatSeance,
  requireAdmin: requireAdmin,
  executerPdf: executerPdf,
  formatDateFr: formatDateFr,
  csvCell: csvCell,
  estEmailEtudiantValide: estEmailEtudiantValide,
  sha256Hex: sha256Hex,
  hashDeviceId: hashDeviceId,
  hashDeviceCookie: hashDeviceCookie,
  lireHeader: lireHeader,
  lireCookie: lireCookie,
  assurerCookieAppareil: assurerCookieAppareil,
  lireAutorisationsAppareil: lireAutorisationsAppareil,
  lireTentativesMasquees: lireTentativesMasquees,
  normaliserLibelleAppareil: normaliserLibelleAppareil,
  notifierAdmins: notifierAdmins,
  trouverAutreEtudiantParAppareil: trouverAutreEtudiantParAppareil,
  libelleMotifRefusPointage: libelleMotifRefusPointage,
  codeMotifRefusPointage: codeMotifRefusPointage,
}
