/// <reference path="../pb_data/types.d.ts" />

// État serveur (source unique de vérité pour l'heure)
routerAdd('GET', '/api/presenceqr/etat-serveur', (e) => {
  return e.json(200, {
    heure: new Date().toISOString(),
    statut: 'ok',
  })
})

// Coupure immédiate de l'accès dès la requête suivante pour tout compte désactivé (P1-F34)
onRecordsListRequest((e) => {
  if (e.auth && !e.hasSuperuserAuth() && !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Votre compte a été désactivé par l’administration.')
  }
  e.next()
})

onRecordViewRequest((e) => {
  if (e.auth && !e.hasSuperuserAuth() && !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Votre compte a été désactivé par l’administration.')
  }
  e.next()
})

onRealtimeConnectRequest((e) => {
  if (e.auth && !e.hasSuperuserAuth() && !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Votre compte a été désactivé par l’administration.')
  }
  e.next()
})
