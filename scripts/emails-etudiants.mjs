
import fs from 'node:fs'
import PocketBase from 'pocketbase'
import { emailEtudiant, separerNom } from './data/departement-informatique.mjs'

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
const APPLIQUER = process.argv.includes('--appliquer')
const TOUS = process.argv.includes('--tous')

async function main() {
  const pb = new PocketBase(PB_URL)
  pb.autoCancellation(false)
  await pb.collection('_superusers').authWithPassword(SU_EMAIL, SU_PASS)

  const users = await pb.collection('users').getFullList({ sort: 'created,id' })
  const concerne = (u) =>
    u.role === 'etudiant' && (TOUS || /@(demo\.local|etu\.uca\.test)$/i.test(u.email))
  const cibles = users.filter(concerne)
  // Adresses à ne pas réutiliser : celles de tous les comptes NON modifiés
  const pris = new Set(users.filter((u) => !concerne(u)).map((u) => u.email))

  const changements = []
  for (const u of cibles) {
    const { prenom, nom } = separerNom(u.nom)
    const nouveauNom = `${prenom} ${nom.toUpperCase()}`
    const nouvelEmail = emailEtudiant(prenom, nom, pris)
    if (nouvelEmail !== u.email || nouveauNom !== u.nom) {
      changements.push({ id: u.id, ancienEmail: u.email, nouvelEmail, ancienNom: u.nom, nouveauNom })
    }
  }

  console.log(`${cibles.length} étudiant(s) concerné(s), ${changements.length} à modifier.`)
  for (const c of changements.slice(0, 12)) {
    console.log(`  ${c.ancienNom}  <${c.ancienEmail}>\n    -> ${c.nouveauNom}  <${c.nouvelEmail}>`)
  }
  if (changements.length > 12) console.log(`  ... et ${changements.length - 12} autre(s)`)

  if (!APPLIQUER) {
    console.log('\nAperçu seulement. Pour appliquer : npm run emails:etudiants -- --appliquer')
    return
  }
  // Étape 1 : adresses temporaires (évite un conflit entre deux changements croisés), étape 2 : adresses finales
  for (const c of changements) {
    await pb.collection('users').update(c.id, { email: `tmp-${c.id}@uca.ac.ma` })
  }
  for (const c of changements) {
    await pb.collection('users').update(c.id, { email: c.nouvelEmail, nom: c.nouveauNom })
  }
  console.log(`\n${changements.length} étudiant(s) mis à jour. Mots de passe inchangés.`)
}

main().catch((err) => {
  console.error('Erreur emails-etudiants :', err.status, JSON.stringify(err.response || err.message))
  process.exit(1)
})
