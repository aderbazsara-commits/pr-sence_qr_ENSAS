import { lancerInstanceJetable } from '../tests/helpers/jetable.js'
import { genererJeton } from '../src/logic/token.js'

const PASS = 'ChargeTest2026!'
const SECRET = 'jetable-test-secret-hmac-2026-ok'

async function mesurerVague(nbEtudiants) {
  const inst = await lancerInstanceJetable()
  try {
    const su = inst.suClient
    const grp = await su.collection('groupes').create({ nom: `G-${nbEtudiants}` })
    const mod = await su.collection('modules').create({ code: 'LOAD1', intitule: 'Test charge' })
    const prof = await su.collection('users').create({
      email: 'prof-load@test.local',
      nom: 'Prof Charge',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    await su.collection('enseignants_modules').create({
      enseignant: prof.id,
      module: mod.id,
      groupes: [grp.id],
    })

    const etudiants = []
    for (let i = 0; i < nbEtudiants; i++) {
      const u = await su.collection('users').create({
        email: `etu-${nbEtudiants}-${i}@uca.ac.ma`,
        nom: `Etudiant ${i}`,
        role: 'etudiant',
        groupeId: grp.id,
        actif: true,
        mustChangePassword: false,
        password: PASS,
        passwordConfirm: PASS,
      })
      const c = inst.createClient()
      await c.collection('users').authWithPassword(u.email, PASS)
      etudiants.push({ id: u.id, token: c.authStore.token })
    }

    const seance = await su.collection('seances').create({
      module: mod.id,
      groupe: grp.id,
      enseignant: prof.id,
      debut: new Date(Date.now() - 5 * 60000).toISOString(),
      fin: new Date(Date.now() + 60 * 60000).toISOString(),
      seuilRetardMin: 15,
      ouvert: true,
      statut: 'ouverte',
      codeCourt: 'CHG-123',
    })

    const { jeton } = genererJeton(seance.id, SECRET, Date.now(), 20000)

    const t0 = performance.now()
    const resultats = await Promise.all(
      etudiants.map(async (etu) => {
        const s0 = performance.now()
        const res = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: etu.token,
          },
          body: JSON.stringify({ seanceId: seance.id, jeton }),
        })
        const duree = performance.now() - s0
        return { status: res.status, duree }
      }),
    )
    const totalMs = performance.now() - t0

    const ok = resultats.filter((r) => r.status === 201).length
    const erreurs = resultats.filter((r) => r.status !== 201).map((r) => r.status)
    const durees = resultats.map((r) => r.duree).sort((a, b) => a - b)
    const p50 = durees[Math.floor(durees.length * 0.5)]
    const p95 = durees[Math.floor(durees.length * 0.95)]
    const max = durees[durees.length - 1]

    console.log(
      `Vague ${nbEtudiants} étudiants : ${ok}/${nbEtudiants} HTTP 201 en ${totalMs.toFixed(1)} ms ` +
        `(p50=${p50.toFixed(1)} ms, p95=${p95.toFixed(1)} ms, max=${max.toFixed(1)} ms, autres=${JSON.stringify(erreurs)})`,
    )
  } finally {
    await inst.stop()
  }
}

async function main() {
  await mesurerVague(40)
  await mesurerVague(120)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
