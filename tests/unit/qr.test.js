import { afterEach, describe, expect, it } from 'vitest'
import { construireUrlPointage, estHoteLocal, resoudreBaseUrlQr } from '@/lib/qr.js'

const origWindow = globalThis.window

afterEach(() => {
  if (origWindow === undefined) {
    delete globalThis.window
  } else {
    globalThis.window = origWindow
  }
})

function simulerWindow(origin) {
  const url = new URL(origin)
  globalThis.window = {
    location: {
      origin: url.origin,
      hostname: url.hostname,
    },
  }
}

describe('Génération des URL de pointage QR', () => {
  it('identifie correctement les hôtes locaux', () => {
    expect(estHoteLocal('localhost')).toBe(true)
    expect(estHoteLocal('127.0.0.1')).toBe(true)
    expect(estHoteLocal('::1')).toBe(true)
    expect(estHoteLocal('[::1]')).toBe(true)
    expect(estHoteLocal('192.168.254.59')).toBe(false)
    expect(estHoteLocal('presence.ensas.ma')).toBe(false)
  })

  it('remplace localhost par l’URL LAN fournie par le serveur', () => {
    simulerWindow('http://localhost:8090')
    expect(resoudreBaseUrlQr('http://192.168.254.59:8090/')).toBe('http://192.168.254.59:8090')
    expect(construireUrlPointage('abc123', 'tok.sig', 'http://192.168.254.59:8090')).toBe(
      'http://192.168.254.59:8090/p/abc123?j=tok.sig',
    )
  })

  it('remplace aussi 127.0.0.1 par l’URL LAN fournie par le serveur', () => {
    simulerWindow('http://127.0.0.1:8090')
    expect(construireUrlPointage('s 1', 't+1/2', 'http://10.0.0.5:8090/')).toBe(
      'http://10.0.0.5:8090/p/s%201?j=t%2B1%2F2',
    )
  })

  it('conserve l’origine courante si le navigateur est déjà sur l’IP réseau', () => {
    simulerWindow('http://192.168.1.42:8090')
    expect(resoudreBaseUrlQr('http://192.168.254.59:8090')).toBe('http://192.168.1.42:8090')
  })

  it('se replie sur window.location.origin si le serveur ne fournit pas d’URL LAN', () => {
    simulerWindow('http://localhost:8090')
    expect(construireUrlPointage('seance42', 'jetonXYZ', '')).toBe(
      'http://localhost:8090/p/seance42?j=jetonXYZ',
    )
  })
})
