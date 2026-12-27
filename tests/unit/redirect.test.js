import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { construireLocationRedirect, extraireRedirect } from '@/lib/redirect.js'

describe('Préservation sécurisée de la redirection QR (?j=...)', () => {
  it('conserve le chemin et le jeton QR sur une URL brute', () => {
    const raw = '/p/abc123?j=m5x9z.0123456789abcdef01234567'
    expect(extraireRedirect(raw)).toBe(raw)
    expect(construireLocationRedirect(raw)).toEqual({
      path: '/p/abc123',
      query: { j: 'm5x9z.0123456789abcdef01234567' },
    })
  })

  it('gère un paramètre redirect ré-encodé (%2Fp%2F...%3Fj%3D...) sans perdre j', () => {
    const encoded = encodeURIComponent('/p/seance42?j=tok99.abcdef1234567890abcdef12')
    expect(extraireRedirect(encoded)).toBe('/p/seance42?j=tok99.abcdef1234567890abcdef12')
    expect(construireLocationRedirect(encoded)).toEqual({
      path: '/p/seance42',
      query: { j: 'tok99.abcdef1234567890abcdef12' },
    })
  })

  it('gère un tableau de query et conserve aussi le code court explicite (?c=...)', () => {
    expect(construireLocationRedirect(['/p/s1?c=ABC-234'])).toEqual({
      path: '/p/s1',
      query: { c: 'ABC-234' },
    })
  })

  it('refuse les redirections externes, relatives au protocole ou en boucle vers /connexion', () => {
    expect(extraireRedirect('https://evil.example/p/1?j=x')).toBe('')
    expect(extraireRedirect('//evil.example/p/1?j=x')).toBe('')
    expect(extraireRedirect('/\\evil.example')).toBe('')
    expect(extraireRedirect('javascript:alert(1)')).toBe('')
    expect(extraireRedirect('/connexion?redirect=/p/1')).toBe('')
    expect(construireLocationRedirect('https://evil.example', '/')).toBe('/')
  })

  it('Test 1 & Test 4 : chaîne complète /p/:id?j=:jeton -> /connexion -> /profil -> /p/:id?j=:jeton dans Vue Router', async () => {
    const router = createRouter({
      history: createMemoryHistory('/'),
      routes: [
        { path: '/connexion', name: 'login', component: {} },
        { path: '/profil', name: 'profile', component: {} },
        { path: '/p/:id', name: 'checkin', component: {} },
        { path: '/', name: 'home', component: {} },
      ],
    })

    const initialQr = '/p/s98765?j=m9k2x.fedcba9876543210fedcba98'
    await router.push(initialQr)
    const savedFromGuard = router.currentRoute.value.fullPath
    expect(savedFromGuard).toBe(initialQr)

    // Redirection vers /connexion avec redirect=to.fullPath
    await router.replace({ path: '/connexion', query: { redirect: savedFromGuard } })
    const redirAtLogin = extraireRedirect(router.currentRoute.value.query.redirect)
    expect(redirAtLogin).toBe(initialQr)

    // Changement obligatoire de mot de passe -> /profil avec redirect conservé
    await router.replace({ path: '/profil', query: { redirect: redirAtLogin } })
    const redirAtProfile = extraireRedirect(router.currentRoute.value.query.redirect)
    expect(redirAtProfile).toBe(initialQr)

    // Retour final vers la séance initiale avec le jeton QR intact
    await router.replace(construireLocationRedirect(redirAtProfile, '/'))
    expect(router.currentRoute.value.path).toBe('/p/s98765')
    expect(router.currentRoute.value.params.id).toBe('s98765')
    expect(router.currentRoute.value.query.j).toBe('m9k2x.fedcba9876543210fedcba98')
  })

  it('Test 2 : étudiant déjà connecté ouvrant /connexion?redirect=/p/:id?j=:jeton retourne sur le QR', async () => {
    const router = createRouter({
      history: createMemoryHistory('/'),
      routes: [
        { path: '/connexion', name: 'login', component: {} },
        { path: '/p/:id', name: 'checkin', component: {} },
        { path: '/', name: 'home', component: {} },
      ],
    })

    await router.push('/connexion?redirect=%2Fp%2Fabc%3Fj%3Dtok.123456')
    const dest = construireLocationRedirect(router.currentRoute.value.query.redirect, '/')
    await router.replace(dest)
    expect(router.currentRoute.value.path).toBe('/p/abc')
    expect(router.currentRoute.value.query.j).toBe('tok.123456')
  })
})
