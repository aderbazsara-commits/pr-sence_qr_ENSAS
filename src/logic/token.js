// Logique pure de génération et vérification de jetons signés (HMAC-SHA256 pur JS)
// Fonctionne en HTTP local sans API réservée aux contextes sécurisés.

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
  while ((bytes.length + 8) % 64 !== 0) {
    bytes.push(0)
  }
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

  let h0 = 0x6a09e667
  let h1 = 0xbb67ae85
  let h2 = 0x3c6ef372
  let h3 = 0xa54ff53a
  let h4 = 0x510e527f
  let h5 = 0x9b05688c
  let h6 = 0x1f83d9ab
  let h7 = 0x5be0cd19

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

    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4
    let f = h5
    let g = h6
    let h = h7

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

export function hmacSha256Hex(secret, message) {
  let keyBytes = utf8ToBytes(String(secret))
  if (keyBytes.length > 64) {
    keyBytes = sha256Bytes(keyBytes)
  }
  const paddedKey = new Array(64).fill(0)
  for (let i = 0; i < keyBytes.length; i++) {
    paddedKey[i] = keyBytes[i]
  }
  const oKeyPad = paddedKey.map((b) => b ^ 0x5c)
  const iKeyPad = paddedKey.map((b) => b ^ 0x36)
  const inner = sha256Bytes(iKeyPad.concat(utf8ToBytes(String(message))))
  const outer = sha256Bytes(oKeyPad.concat(inner))
  return outer.map((b) => b.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false
  }
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

/**
 * Génère un jeton signé avec durée de validité courte (par défaut 20 s).
 */
export function genererJeton(seanceId, secret, maintenantMs = Date.now(), fenetreMs = 20000) {
  if (!seanceId || !secret) {
    throw new Error('seanceId et secret requis')
  }
  const expireLe = Math.floor(maintenantMs + fenetreMs)
  const expireBase36 = expireLe.toString(36)
  const signature = hmacSha256Hex(secret, `${seanceId}:${expireBase36}`).slice(0, 24)
  return {
    jeton: `${expireBase36}.${signature}`,
    expireLe,
  }
}

/**
 * Vérifie la signature et la date d'expiration d'un jeton de pointage.
 */
export function verifierJeton(jeton, seanceId, secret, maintenantMs = Date.now()) {
  if (!jeton || typeof jeton !== 'string' || !seanceId || !secret) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const parts = jeton.trim().split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const [expireBase36, signature] = parts
  const expireLe = parseInt(expireBase36, 36)
  if (!Number.isFinite(expireLe) || expireLe <= 0 || expireLe.toString(36) !== expireBase36) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  const attendu = hmacSha256Hex(secret, `${seanceId}:${expireBase36}`).slice(0, 24)
  if (!constantTimeEqual(signature, attendu)) {
    return { valide: false, motif: 'JETON_INVALIDE' }
  }
  if (maintenantMs > expireLe) {
    return { valide: false, motif: 'JETON_EXPIRE', expireLe }
  }
  return { valide: true, expireLe }
}
