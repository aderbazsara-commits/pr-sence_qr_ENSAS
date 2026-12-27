/// <reference path="../pb_data/types.d.ts" />

// Module IA : alerte d'assiduité (régression logistique régularisée entraînée sur données synthétiques).
// Aide à la décision uniquement : le modèle ne décide de rien et ne sanctionne personne.
// Les scores sont calculés à la demande (non stockés) et réservés à l'enseignant propriétaire.

routerAdd('GET', '/api/presenceqr/seance/{id}/risques', (e) => {
  // Les constantes doivent être DANS le handler (les handlers PocketBase ne voient pas le haut du fichier)
  const HISTORIQUE_MIN = 5 // séances passées closes nécessaires pour calculer un score
  const SEUIL_PAR_DEFAUT = 0.3
  const shared = require(__hooks + '/shared.js')
  const core = require(__hooks + '/ml_core.js')

  const authCheck = shared.ensureActiveAuth(e)
  if (!authCheck.ok) {
    return e.json(authCheck.status, { code: authCheck.code, message: authCheck.message })
  }

  const seanceId = e.request.pathValue('id')
  let seance
  try {
    seance = $app.findRecordById('seances', seanceId)
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }

  // Seul l'enseignant propriétaire de la séance est autorisé (403 pour tout autre rôle/utilisateur)
  if (
    authCheck.user.getString('role') !== 'enseignant' ||
    seance.getString('enseignant') !== authCheck.user.id
  ) {
    return e.json(403, {
      code: 'ACCES_REFUSE',
      message: 'Accès réservé à l’enseignant propriétaire de la séance.',
    })
  }

  // Chargement du modèle exporté par `npm run ml:train`
  let model
  try {
    model = JSON.parse(toString($os.readFile(__hooks + '/../ml/model.json')))
  } catch {
    return e.json(501, { code: 'MODULE_IA_ABSENT', message: 'Module IA non installé' })
  }

  // Métriques d'évaluation (optionnelles : l'API reste fonctionnelle si metrics.json est absent)
  let metrics = null
  try {
    metrics = JSON.parse(toString($os.readFile(__hooks + '/../ml/metrics.json')))
  } catch {
    metrics = null
  }

  // Seuil optionnel passé en query string (?seuil=0.35), borné dans [0.05, 0.95]
  let seuilApplique =
    typeof model.seuilDefaut === 'number' ? model.seuilDefaut : SEUIL_PAR_DEFAUT
  try {
    let rawSeuil = ''
    if (e.request && e.request.url && typeof e.request.url.query === 'function') {
      rawSeuil = String(e.request.url.query().get('seuil') || '')
    }
    if (!rawSeuil && typeof e.requestInfo === 'function') {
      const info = e.requestInfo()
      if (info && info.query && info.query.seuil) {
        rawSeuil = String(info.query.seuil)
      }
    }
    if (rawSeuil) {
      const parsed = parseFloat(rawSeuil)
      if (!isNaN(parsed) && parsed >= 0.05 && parsed <= 0.95) {
        seuilApplique = Math.round(parsed * 100) / 100
      }
    }
  } catch {
    // conserver le seuil par défaut
  }

  const groupeId = seance.getString('groupe')
  const debutStr = seance.getString('debut')
  const debutMs = shared.parsePbDateMs(debutStr)
  const heure = new Date(debutMs).getHours()

  const etudiants = $app.findRecordsByFilter(
    'users',
    "role = 'etudiant' && actif = true && groupeId = {:gid}",
    'nom',
    500,
    0,
    { gid: groupeId },
  )

  // Séances passées et closes du même groupe (jamais la séance courante ni les futures)
  const passees = $app.findRecordsByFilter(
    'seances',
    "groupe = {:gid} && statut = 'close' && debut < {:d}",
    'debut',
    500,
    0,
    { gid: groupeId, d: debutStr },
  )

  // Présences ET justifications acceptées par séance passée (pour ne pas pénaliser une absence excusée)
  const presParSeance = {}
  const justifAccepteesParSeance = {}
  for (let si = 0; si < passees.length; si++) {
    const s = passees[si]
    const recs = $app.findRecordsByFilter('presences', 'seance = {:sid}', '', 500, 0, { sid: s.id })
    const m = {}
    for (let pi = 0; pi < recs.length; pi++) {
      m[recs[pi].getString('etudiant')] = recs[pi]
    }
    presParSeance[s.id] = m

    const jm = {}
    try {
      const jrecs = $app.findRecordsByFilter(
        'justifications',
        "seance = {:sid} && statut = 'acceptee'",
        '',
        500,
        0,
        { sid: s.id },
      )
      for (let ji = 0; ji < jrecs.length; ji++) {
        jm[jrecs[ji].getString('etudiant')] = true
      }
    } catch {
      // ignorer si collection indisponible
    }
    justifAccepteesParSeance[s.id] = jm
  }

  let sommeScores = 0
  let nbEvalues = 0
  let nbASurveiller = 0
  let nbIndetermines = 0
  let totalJustifiees = 0

  const lignes = etudiants.map((etu) => {
    let nbJustifiees = 0
    const hist = passees.map((s) => {
      const p = presParSeance[s.id][etu.id]
      if (!p) {
        const estJustif = Boolean(justifAccepteesParSeance[s.id][etu.id])
        if (estJustif) nbJustifiees++
        return { absent: 1, retardMin: 0, justifiee: estJustif ? 1 : 0 }
      }
      let retardMin = 0
      if (p.getString('statut') === 'retard') {
        const diff =
          shared.parsePbDateMs(p.getString('arrivee')) - shared.parsePbDateMs(s.getString('debut'))
        retardMin = Math.max(0, Math.round(diff / 60000))
      }
      return { absent: 0, retardMin: retardMin, justifiee: 0 }
    })

    totalJustifiees += nbJustifiees
    const base = {
      etudiantId: etu.id,
      nom: etu.getString('nom'),
      nbSeancesPassees: hist.length,
      nbAbsencesJustifiees: nbJustifiees,
    }

    if (hist.length < HISTORIQUE_MIN) {
      nbIndetermines++
      return {
        etudiantId: base.etudiantId,
        nom: base.nom,
        nbSeancesPassees: base.nbSeancesPassees,
        nbAbsencesJustifiees: base.nbAbsencesJustifiees,
        scoreRisque: null,
        pourcentageRisque: null,
        niveau: 'indetermine',
        confiance: null,
        aSurveiller: false,
        facteurs: ['historique insuffisant'],
        explication: {
          phrase:
            'Historique insuffisant (' +
            hist.length +
            '/' +
            HISTORIQUE_MIN +
            ' séances closes) pour établir une estimation.',
          aggravants: [],
          protecteurs: [],
          tousFacteurs: [],
          actionSuggeree: 'Aucune estimation possible pour le moment.',
        },
        descripteurs: null,
      }
    }

    const d = core.descripteurs(hist, heure)
    const s = core.score(model, d)
    const sArrondi = Math.round(s * 1000) / 1000
    const niv = core.niveau(model, s, seuilApplique)
    const exp = core.explication(model, d, seuilApplique)
    const conf = core.confiance(s)
    const aSurveiller = s >= seuilApplique

    nbEvalues++
    sommeScores += s
    if (aSurveiller) nbASurveiller++

    return {
      etudiantId: base.etudiantId,
      nom: base.nom,
      nbSeancesPassees: base.nbSeancesPassees,
      nbAbsencesJustifiees: base.nbAbsencesJustifiees,
      scoreRisque: sArrondi,
      pourcentageRisque: Math.round(s * 100),
      niveau: niv,
      confiance: conf,
      aSurveiller: aSurveiller,
      facteurs: core.facteurs(model, d),
      explication: exp,
      descripteurs: d,
    }
  })

  // Tri par risque décroissant (les "indéterminés" à la fin)
  lignes.sort(
    (a, b) =>
      (b.scoreRisque === null ? -1 : b.scoreRisque) - (a.scoreRisque === null ? -1 : a.scoreRisque),
  )

  return e.json(200, {
    seanceId: seance.id,
    modeleVersion: model.version,
    donnees: model.donnees,
    seuilApplique: seuilApplique,
    historiqueMin: HISTORIQUE_MIN,
    modele: {
      version: model.version || '2.0.0',
      architecture: model.architecture || 'Régression logistique (L2)',
      date: model.date || '',
      donnees: model.donnees || 'synthetiques',
      justificationChoix: metrics ? metrics.justificationChoix : '',
      comparaison: metrics ? metrics.comparaison : null,
      matriceConfusionTest: metrics ? metrics.matriceConfusionTest : null,
      erreursExemples: metrics ? metrics.erreursExemples : [],
      limites: metrics ? metrics.limites : [],
      usagesDeconseilles: metrics ? metrics.usagesDeconseilles : [],
      protocole: metrics ? metrics.protocole : null,
      tailleOctets: metrics ? metrics.tailleOctets : null,
    },
    courbeSeuils: metrics && Array.isArray(metrics.courbeSeuils) ? metrics.courbeSeuils : [],
    resumeGroupe: {
      total: etudiants.length,
      evalues: nbEvalues,
      indetermines: nbIndetermines,
      aSurveiller: nbASurveiller,
      risqueMoyenPct: nbEvalues > 0 ? Math.round((sommeScores / nbEvalues) * 100) : null,
      nbJustifieesPrisesEnCompte: totalJustifiees,
      nbSeancesPassees: passees.length,
    },
    etudiants: lignes,
  })
})

// Fiche de transparence du modèle IA (aucune donnée d'étudiant) : enseignants et administrateurs uniquement
routerAdd('GET', '/api/presenceqr/ia/fiche', (e) => {
  const shared = require(__hooks + '/shared.js')
  const authCheck = shared.ensureActiveAuth(e)
  if (!authCheck.ok) {
    return e.json(authCheck.status, { code: authCheck.code, message: authCheck.message })
  }

  const role = authCheck.user.getString('role')
  if (role !== 'enseignant' && role !== 'administrateur') {
    return e.json(403, {
      code: 'ACCES_REFUSE',
      message: 'Consultation réservée aux enseignants et à l’administration.',
    })
  }

  let model
  try {
    model = JSON.parse(toString($os.readFile(__hooks + '/../ml/model.json')))
  } catch {
    return e.json(501, { code: 'MODULE_IA_ABSENT', message: 'Module IA non installé' })
  }

  let metrics = null
  try {
    metrics = JSON.parse(toString($os.readFile(__hooks + '/../ml/metrics.json')))
  } catch {
    metrics = null
  }

  return e.json(200, {
    version: model.version || '2.0.0',
    architecture: model.architecture || 'Régression logistique (L2)',
    date: model.date || '',
    donnees: model.donnees || 'synthetiques',
    seuilDefaut: typeof model.seuilDefaut === 'number' ? model.seuilDefaut : 0.3,
    metrics: metrics,
  })
})
