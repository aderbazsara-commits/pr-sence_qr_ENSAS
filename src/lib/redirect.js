// Utilitaires sûrs pour conserver intégralement une destination interne
// (chemin + query string, ex. /p/:id?j=:jeton) à travers les redirections
// /connexion et /profil (changement obligatoire de mot de passe).

function decoderUneFoisSiEncode(valeur) {
  const s = String(valeur || '').trim()
  if (!s) return ''
  // Cas où le navigateur ou un scanner a ré-encodé le paramètre redirect
  // (ex. "%2Fp%2Fabc123%3Fj%3Dtok").
  if (/^%2f/i.test(s)) {
    try {
      return decodeURIComponent(s)
    } catch {
      return s
    }
  }
  return s
}

export function extraireRedirect(rawRedirect) {
  const brut = Array.isArray(rawRedirect) ? rawRedirect[0] : rawRedirect
  if (typeof brut !== 'string') return ''
  const nettoye = decoderUneFoisSiEncode(brut).trim()
  // Refuser les URLs externes, schémas javascript: et URLs relatives au protocole (//evil.com)
  if (!nettoye.startsWith('/') || nettoye.startsWith('//') || nettoye.startsWith('/\\')) {
    return ''
  }
  // Éviter toute boucle de redirection vers /connexion
  try {
    const u = new URL(nettoye, 'http://localhost')
    if (u.origin !== 'http://localhost') return ''
    if (u.pathname === '/connexion') return ''
    return `${u.pathname}${u.search}${u.hash}`
  } catch {
    return ''
  }
}

export function construireLocationRedirect(rawRedirect, fallback = '/') {
  const chemin = extraireRedirect(rawRedirect)
  if (!chemin) return fallback
  try {
    const u = new URL(chemin, 'http://localhost')
    const query = {}
    for (const [k, v] of u.searchParams.entries()) {
      query[k] = v
    }
    return {
      path: u.pathname,
      ...(Object.keys(query).length > 0 ? { query } : {}),
      ...(u.hash ? { hash: u.hash } : {}),
    }
  } catch {
    return fallback
  }
}
