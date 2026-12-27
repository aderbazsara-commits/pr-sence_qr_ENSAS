// Données 100 % synthétiques : 1 groupe (GI-2A), 30 étudiants fictifs, 20 séances closes + 1 séance du jour.
// Lancer (serveur PocketBase démarré, `npm run seed:departement` déjà fait) : npm run seed:historique
import fs from 'node:fs'
import PocketBase from 'pocketbase'
import { genere, H1 } from './ml/generateur.mjs'
import { FILIERE_GIIA, emailEtudiant } from './data/departement-informatique.mjs'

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
const N = 30
const T = 20

async function main() {
  const pb = new PocketBase(PB_URL)
  pb.autoCancellation(false)
  await pb.collection('_superusers').authWithPassword(SU_EMAIL, SU_PASS)

  let groupe
  try {
    groupe = await pb.collection('groupes').getFirstListItem('nom = "GI-2A"')
  } catch {
    groupe = await pb.collection('groupes').create({
      nom: 'GI-2A',
      niveau: `${FILIERE_GIIA} — 2e année (Option GI)`,
      filiere: FILIERE_GIIA,
      annee: 2,
      option: 'GI',
    })
  }

  // Trouver un module compatible GI-2A et son enseignant rattaché
  let mod = await pb
    .collection('modules')
    .getFirstListItem(`filiere = "${FILIERE_GIIA}" && annee = 2 && (option = "GI" || option = "")`)
    .catch(() => null)
  if (!mod) {
    mod = await pb.collection('modules').getFirstListItem('id != ""')
  }

  let ratt = await pb
    .collection('enseignants_modules')
    .getFirstListItem(`module = "${mod.id}"`)
    .catch(() => null)

  let prof
  if (ratt) {
    prof = await pb.collection('users').getOne(ratt.enseignant)
    const existants = Array.isArray(ratt.groupes) ? ratt.groupes : []
    if (!existants.includes(groupe.id)) {
      await pb.collection('enseignants_modules').update(ratt.id, {
        groupes: [...existants, groupe.id],
      })
    }
  } else {
    prof = await pb.collection('users').getFirstListItem("role = 'enseignant' && actif = true")
    await pb.collection('enseignants_modules').create({
      enseignant: prof.id,
      module: mod.id,
      groupes: [groupe.id],
    })
  }

  const deja = await pb.collection('seances').getList(1, 1, { filter: `groupe = "${groupe.id}"` })
  if (deja.totalItems > 0) {
    console.log('Le groupe GI-2A a déjà des séances : rien à faire.')
    process.exit(0)
  }

  let etus = await pb.collection('users').getFullList({
    filter: `role = 'etudiant' && groupeId = "${groupe.id}"`,
    sort: 'created',
  })

  if (etus.length === 0) {
    const prenoms = ['Salma', 'Youssef', 'Kenza', 'Omar', 'Imane', 'Hamza', 'Sara', 'Anas', 'Meryem', 'Reda']
    const noms = ['Alaoui', 'Bennani', 'Chraibi', 'Dahbi']
    const pris = new Set((await pb.collection('users').getFullList({ fields: 'email' })).map((u) => u.email))
    etus = []
    for (let i = 0; i < N; i++) {
      const prenom = prenoms[i % 10]
      const nomFam = noms[(i * 3 + Math.floor(i / 10)) % 4]
      etus.push(
        await pb.collection('users').create({
          email: emailEtudiant(prenom, nomFam, pris),
          nom: `${prenom} ${nomFam.toUpperCase()}`,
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
  }

  // Historique synthétique : mêmes hypothèses H1 que l'entraînement (graine fixe)
  const data = genere(H1, 42, etus.length, T)
  const heures = data[0].heures
  for (let t = 0; t < T; t++) {
    const jour = new Date()
    jour.setDate(jour.getDate() - (T - t) * 2)
    jour.setHours(heures[t], 0, 0, 0)
    const fin = new Date(jour.getTime() + 2 * 3600e3)
    const s = await pb.collection('seances').create({
      module: mod.id,
      groupe: groupe.id,
      enseignant: prof.id,
      debut: jour.toISOString(),
      fin: fin.toISOString(),
      seuilRetardMin: 15,
      ouvert: false,
      statut: 'close',
    })
    for (let i = 0; i < etus.length; i++) {
      const h = data[i].hist[t]
      if (h.absent) continue
      const retard = h.retardMin
      await pb.collection('presences').create({
        seance: s.id,
        etudiant: etus[i].id,
        statut: retard > 0 ? 'retard' : 'present',
        saisie: 'manuel',
        auteurCreation: prof.id,
        arrivee: new Date(jour.getTime() + Math.max(retard, 1) * 60000).toISOString(),
      })
    }
  }
  const maintenant = new Date()
  await pb.collection('seances').create({
    module: mod.id,
    groupe: groupe.id,
    enseignant: prof.id,
    debut: new Date(maintenant.getTime() - 10 * 60000).toISOString(),
    fin: new Date(maintenant.getTime() + 110 * 60000).toISOString(),
    seuilRetardMin: 15,
    ouvert: false,
    statut: 'planifiee',
  })
  console.log(`Démo créée : groupe GI-2A, ${etus.length} étudiants, ${T} séances closes + 1 séance du jour (${prof.email}).`)
}

main().catch((err) => {
  console.error('Erreur seed-historique :', err.status, JSON.stringify(err.response || err.message))
  process.exit(1)
})
