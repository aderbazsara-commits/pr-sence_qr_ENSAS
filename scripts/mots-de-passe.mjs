import fs from 'node:fs'
import PocketBase from 'pocketbase'

const envUrl = new URL('../.env', import.meta.url)
const env = {}
if (fs.existsSync(envUrl)) {
  for (const ligne of fs.readFileSync(envUrl, 'utf8').split(/\r?\n/)) {
    const eq = ligne.indexOf('=')
    if (eq > 0 && !ligne.startsWith('#')) env[ligne.slice(0, eq).trim()] = ligne.slice(eq + 1).trim()
  }
}

const pb = new PocketBase(env.PB_URL || 'http://127.0.0.1:8090')
pb.autoCancellation(false)
await pb.collection('_superusers').authWithPassword(env.PB_SUPERUSER_EMAIL, env.PB_SUPERUSER_PASSWORD)

// La limite de 10 caractères est abaissée le temps du script, puis remise
async function limiteMotDePasse(min) {
  const col = await pb.collections.getOne('users')
  const champ = col.fields.find((f) => f.name === 'password')
  const ancienne = champ.min
  champ.min = min
  await pb.collections.update(col.id, { fields: col.fields })
  return ancienne
}

const comptes = await pb.collection('users').getFullList()
const limiteOrigine = await limiteMotDePasse(8)
let ok = 0
try {
  for (const u of comptes) {
    const local = (u.email || '').split('@')[0]
    const nom = local.slice(local.indexOf('.') + 1).replace(/\d+$/, '').toLowerCase()
    const motDePasse = `${nom}@2027`
    try {
      await pb.collection('users').update(u.id, {
        password: motDePasse,
        passwordConfirm: motDePasse,
        mustChangePassword: false,
      })
      ok++
    } catch (err) {
      console.warn(`Échec pour ${u.email} : ${err.message}`)
    }
  }
} finally {
  await limiteMotDePasse(limiteOrigine)
}
console.log(`${ok} / ${comptes.length} mots de passe mis à jour.`)