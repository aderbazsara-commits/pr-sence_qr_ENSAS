import fs from 'node:fs'
import PocketBase from 'pocketbase'
import { rng, genere, H1 } from './ml/generateur.mjs'
import {
  ENSEIGNANTS,
  FILIERES,
  ANNEES,
  groupesDeFiliere,
  modulesDeFiliere,
  emailAcademique,
  emailEtudiant,
} from './data/departement-informatique.mjs'

const envUrl = new URL('../.env', import.meta.url)
if (fs.existsSync(envUrl)) {
  for (const line of fs.readFileSync(envUrl, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    const eq = t.indexOf('=')
    if (!t || t.startsWith('#') || eq === -1) continue
    const k = t.slice(0, eq).trim()
    if (!(k in process.env)) process.env[k] = t.slice(eq + 1).trim()
  }
}
const PB_URL = process.env.PB_URL || 'http://127.0.0.1:' + (process.env.PB_PORT || '8090')

const SU_EMAIL = process.env.PB_SUPERUSER_EMAIL || 'exploitant@presenceqr.local'
const SU_PASS = process.env.PB_SUPERUSER_PASSWORD || 'ExploitantLocal2026!'

const DEMO_PASS = process.env.SEED_DEMO_PASSWORD || 'PresenceQR2026!'
const arg = process.argv.find((a) => a.startsWith('--historique='))
const HISTORIQUE = arg ? arg.split('=')[1] : null

const PRENOMS = [
  'Mohamed', 'Ahmed', 'Youssef', 'Omar', 'Anas', 'Hamza', 'Reda', 'Ayoub', 'Zakaria', 'Soufiane',
  'Mehdi', 'Ilyas', 'Yassine', 'Amine', 'Badr', 'Walid', 'Hicham', 'Karim', 'Nabil', 'Tarik',
  'Salma', 'Imane', 'Kenza', 'Sara', 'Meryem', 'Fatima Zahra', 'Hajar', 'Aya', 'Nour', 'Yasmine',
  'Khadija', 'Asmae', 'Chaimae', 'Ikram', 'Soukaina', 'Rania', 'Zineb', 'Houda', 'Lamia', 'Ghita','khalid'
]
const NOMS = [
  'Alaoui', 'Bennani', 'Chraibi', 'Dahbi', 'Idrissi', 'Berrada', 'Tazi', 'El Fassi', 'Benjelloun', 'Lahlou',
  'Amrani', 'Ouazzani', 'Sqalli', 'Kettani', 'Mansouri', 'Haddad', 'Zouhair', 'Raji', 'Belhaj', 'Skalli',
  'Naciri', 'Jabri', 'Filali', 'Guessous', 'Benkirane', 'Lazrak', 'Chaoui', 'Fennich', 'Moussaoui', 'Hakimi',
  'El Idrissi', 'Bouazza', 'Tahiri', 'Rahmouni', 'Essaadi', 'Ghazi', 'Boukhari', 'Daoudi', 'Zniber', 'Slaoui',
  'Benali', 'Cherkaoui', 'Elalami', 'Fadili', 'Mernissi', 'Oulad', 'Ramdani', 'Saidi', 'Tounsi', 'Yacoubi','fenikich'
]

const pb = new PocketBase(PB_URL)
pb.autoCancellation(false)

async function upsert(collection, filter, data) {
  try {
    return await pb.collection(collection).getFirstListItem(filter)
  } catch {
    return await pb.collection(collection).create(data)
  }
}
const q = (s) => s.replace(/"/g, '\\"')

function memesIds(a = [], b = []) {
  if (a.length !== b.length) return false
  const sA = [...a].sort()
  const sB = [...b].sort()
  return sA.every((v, i) => v === sB[i])
}

async function upsertEtMaj(collection, filter, data) {
  const rec = await upsert(collection, filter, data)
  const manque = Object.keys(data).some((k) => {
    if (Array.isArray(data[k])) return !memesIds(rec[k] || [], data[k])
    return rec[k] !== data[k]
  })
  return manque ? await pb.collection(collection).update(rec.id, data) : rec
}

async function main() {
  await pb.collection('_superusers').authWithPassword(SU_EMAIL, SU_PASS)

  // 1. Enseignants (+ chef du département) — ne jamais écraser les comptes ou mots de passe existants
  const comptes = {}
  for (const [cle, p] of Object.entries(ENSEIGNANTS)) {
    const email = emailAcademique(p.prenom, p.nom)
    comptes[cle] = await upsert('users', `email = "${q(email)}"`, {
      email,
      nom: `${p.prenom} ${p.nom}`,
      role: p.role || 'enseignant',
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: DEMO_PASS,
      passwordConfirm: DEMO_PASS,
    })
  }
  console.log(`Enseignants / administration : ${Object.keys(comptes).length} comptes`)

  // 2. Groupes, modules, rattachements (avec groupes affectés), étudiants fictifs
  const rand = rng(2026)
  const pris = new Set((await pb.collection('users').getFullList({ fields: 'email' })).map((u) => u.email))
  const groupesCrees = {}
  const codesOfficiels = new Set()
  const modulesParPromo = {}
  let totalEtudiants = 0

  for (const f of FILIERES) {
    const groupesFiliere = {}
    for (const gSpec of groupesDeFiliere(f)) {
      if (gSpec.ancienNom) {
        const ancien = await pb
          .collection('groupes')
          .getFirstListItem(`nom = "${q(gSpec.ancienNom)}"`)
          .catch(() => null)
        const dejaNouveau = await pb
          .collection('groupes')
          .getFirstListItem(`nom = "${q(gSpec.nom)}"`)
          .catch(() => null)
        if (ancien && !dejaNouveau) {
          await pb.collection('groupes').update(ancien.id, { nom: gSpec.nom })
          console.log(`  Groupe migré : ${gSpec.ancienNom} -> ${gSpec.nom}`)
        }
      }

      const libNiveau = gSpec.option
        ? `${f.nom} — ${ANNEES[gSpec.annee]} (Option ${gSpec.option})`
        : `${f.nom} — ${ANNEES[gSpec.annee]}`

      const groupe = await upsertEtMaj('groupes', `nom = "${q(gSpec.nom)}"`, {
        nom: gSpec.nom,
        niveau: libNiveau,
        filiere: f.nom,
        annee: gSpec.annee,
        option: gSpec.option || '',
      })

      // Étudiants fictifs uniquement si le groupe n'en possède aucun (préserve les comptes existants)
      const existants = await pb.collection('users').getList(1, 1, { filter: `groupeId = "${groupe.id}"` })
      const effectif = 40 + Math.floor(rand() * 11)
      const etudiants = []
      if (existants.totalItems === 0) {
        const nomsPris = new Set()
        for (let i = 0; i < effectif; i++) {
          let prenom
          let nom
          let base
          do {
            prenom = PRENOMS[Math.floor(rand() * PRENOMS.length)]
            nom = NOMS[Math.floor(rand() * NOMS.length)]
            base = `${prenom} ${nom}`
          } while (nomsPris.has(base))
          nomsPris.add(base)
          const email = emailEtudiant(prenom, nom, pris)
          etudiants.push(
            await pb.collection('users').create({
              email,
              nom: `${prenom} ${nom.toUpperCase()}`,
              role: 'etudiant',
              groupeId: groupe.id,
              actif: true,
              mustChangePassword: false,
              emailVisibility: true,
              password: DEMO_PASS,
              passwordConfirm: DEMO_PASS,
            }),
          )
        }
      } else {
        etudiants.push(
          ...(await pb.collection('users').getFullList({ filter: `groupeId = "${groupe.id}"`, sort: 'created' })),
        )
      }

      totalEtudiants += etudiants.length
      groupesFiliere[gSpec.nom] = groupe
      groupesCrees[gSpec.nom] = { groupe, modules: [], etudiants }
    }

    // Modules et rattachements enseignant <-> module <-> groupes
    for (const m of modulesDeFiliere(f)) {
      if (m.ancienCode) {
        const anc = await pb
          .collection('modules')
          .getFirstListItem(`code = "${q(m.ancienCode)}"`)
          .catch(() => null)
        const nouv = await pb
          .collection('modules')
          .getFirstListItem(`code = "${q(m.code)}"`)
          .catch(() => null)
        if (anc && !nouv) {
          await pb.collection('modules').update(anc.id, { code: m.code })
          console.log(`  Module migré : ${m.ancienCode} -> ${m.code}`)
        }
      }

      const mod = await upsertEtMaj('modules', `code = "${q(m.code)}"`, {
        code: m.code,
        intitule: m.intitule,
        semestre: m.semestre,
        filiere: f.nom,
        annee: m.annee,
        option: m.option || '',
      })

      const ens = m.cleProf ? comptes[m.cleProf] : null
      const groupeIds = m.groupesNoms.map((nomG) => groupesFiliere[nomG]?.id).filter(Boolean)

      if (ens && ens.role === 'enseignant') {
        const existantRatt = await pb
          .collection('enseignants_modules')
          .getFirstListItem(`enseignant = "${ens.id}" && module = "${mod.id}"`)
          .catch(() => null)
        if (!existantRatt) {
          await pb.collection('enseignants_modules').create({
            enseignant: ens.id,
            module: mod.id,
            groupes: groupeIds,
          })
        } else if (!existantRatt.groupes || existantRatt.groupes.length === 0) {
          await pb.collection('enseignants_modules').update(existantRatt.id, {
            groupes: groupeIds,
          })
        }
      }

      for (const nomG of m.groupesNoms) {
        if (groupesCrees[nomG]) {
          groupesCrees[nomG].modules.push({ mod, ens })
        }
      }
      const promoKey = `${f.code}${m.annee}`
      if (!modulesParPromo[promoKey]) modulesParPromo[promoKey] = []
      modulesParPromo[promoKey].push({ mod, ens, option: m.option || '' })
      codesOfficiels.add(m.code)
    }
  }

  for (const [nomG, info] of Object.entries(groupesCrees)) {
    console.log(`  ${nomG.padEnd(8)} ${info.etudiants.length} étudiants, ${info.modules.length} modules`)
  }
  console.log(`Total : ${Object.keys(groupesCrees).length} groupes, ${totalEtudiants} étudiants fictifs`)

  const FAMILLE = /^(GI|IDIA|GRT|GTR|GATE)([123])-/
  const anciens = (await pb.collection('modules').getFullList()).filter(
    (m) => FAMILLE.test(m.code) && !codesOfficiels.has(m.code),
  )
  let seancesDeplacees = 0
  for (const old of anciens) {
    const [, fam, an] = old.code.match(FAMILLE)
    const famNorm = fam === 'GRT' ? 'GTR' : fam === 'IDIA' ? 'GI' : fam
    const promo = modulesParPromo[`${famNorm}${an}`] || []
    const seancesLiees = await pb.collection('seances').getFullList({ filter: `module = "${old.id}"` })
    for (const se of seancesLiees) {
      const cible =
        promo.find((m) => m.ens && m.ens.id === se.enseignant) || promo.find((m) => m.ens) || promo[0]
      if (!cible) throw new Error(`Aucun module officiel pour re-rattacher les séances de ${old.code}`)
      await pb.collection('seances').update(se.id, { module: cible.mod.id })
      seancesDeplacees++
    }
    for (const l of await pb.collection('enseignants_modules').getFullList({ filter: `module = "${old.id}"` })) {
      await pb.collection('enseignants_modules').delete(l.id)
    }
    await pb.collection('modules').delete(old.id)
  }
  console.log(
    `Modules officiels : ${codesOfficiels.size} ; anciens modules supprimés : ${anciens.length}` +
      (seancesDeplacees ? ` (${seancesDeplacees} séance(s) re-rattachée(s))` : ''),
  )

  // 3. Historique optionnel pour UN groupe (pour voir l'alerte d'assiduité)
  if (HISTORIQUE) {
    const g = groupesCrees[HISTORIQUE]
    if (!g) {
      throw new Error(`Groupe inconnu : ${HISTORIQUE} (ex. GIIA, GI-2A, IDIA-2A, GI-3A, IDIA-3A, GTR-2A, GATE-1A)`)
    }
    const profModule = g.modules.find((m) => m.ens && m.ens.role === 'enseignant')
    if (!profModule) {
      throw new Error(`Aucun module avec enseignant pour le groupe ${HISTORIQUE}`)
    }
    const dejaSeances = await pb.collection('seances').getList(1, 1, { filter: `groupe = "${g.groupe.id}"` })
    if (dejaSeances.totalItems > 0) {
      console.log(`Le groupe ${HISTORIQUE} a déjà des séances : historique non recréé.`)
      return
    }
    const T = 20
    const data = genere(H1, 7, g.etudiants.length, T)
    const heures = data[0].heures
    for (let t = 0; t < T; t++) {
      const jour = new Date()
      jour.setDate(jour.getDate() - (T - t) * 2)
      jour.setHours(heures[t], 0, 0, 0)
      const s = await pb.collection('seances').create({
        module: profModule.mod.id,
        groupe: g.groupe.id,
        enseignant: profModule.ens.id,
        debut: jour.toISOString(),
        fin: new Date(jour.getTime() + 2 * 3600e3).toISOString(),
        seuilRetardMin: 15,
        ouvert: false,
        statut: 'close',
      })
      for (let i = 0; i < g.etudiants.length; i++) {
        const h = data[i].hist[t]
        if (h.absent) continue
        await pb.collection('presences').create({
          seance: s.id,
          etudiant: g.etudiants[i].id,
          statut: h.retardMin > 0 ? 'retard' : 'present',
          saisie: 'manuel',
          auteurCreation: profModule.ens.id,
          arrivee: new Date(jour.getTime() + Math.max(h.retardMin, 1) * 60000).toISOString(),
        })
      }
    }
    const now = new Date()
    await pb.collection('seances').create({
      module: profModule.mod.id,
      groupe: g.groupe.id,
      enseignant: profModule.ens.id,
      debut: new Date(now.getTime() - 10 * 60000).toISOString(),
      fin: new Date(now.getTime() + 110 * 60000).toISOString(),
      seuilRetardMin: 15,
      ouvert: false,
      statut: 'planifiee',
    })
    console.log(`Historique synthétique : ${T} séances passées + 1 séance du jour pour ${HISTORIQUE} (${profModule.ens.email}).`)
  }
}

main().catch((err) => {
  if (err.status === 0) {
    console.error(`Impossible de joindre PocketBase à ${PB_URL}.`)
    console.error('Le serveur est-il lancé ? Ouvrez un AUTRE terminal et lancez : npm run pb:serve')
    console.error('Si le serveur utilise un autre port, indiquez-le dans .env (PB_PORT=...).')
    process.exit(1)
  }
  console.error('Erreur seed-departement :', err.status, JSON.stringify(err.response || err.message))
  process.exit(1)
})
