<template>
  <section>
    <div class="card" style="margin-bottom: 1rem">
      <h1 style="margin-top: 0">Bienvenue, {{ auth.user?.nom }}</h1>
      <p class="text-muted" style="margin-bottom: 0">
        Rôle : <strong>{{ libelleRole }}</strong>
      </p>

      <div v-if="auth.estEtudiant && auth.groupe" class="student-meta">
        <div class="meta-item">
          <span class="meta-label">Filière</span>
          <strong>{{ auth.filiere || '—' }}</strong>
        </div>
        <div class="meta-item">
          <span class="meta-label">Année</span>
          <strong>{{ auth.anneeLibelle || '—' }}</strong>
        </div>
        <div v-if="auth.option" class="meta-item">
          <span class="meta-label">Option</span>
          <strong>{{ auth.optionLibelle }}</strong>
        </div>
        <div class="meta-item">
          <span class="meta-label">Groupe</span>
          <strong>{{ auth.groupeNom }}</strong>
        </div>
      </div>
    </div>

    <template v-if="auth.estEtudiant">
      <div class="card absence-summary" style="margin-bottom: 1rem">
        <div>
          <div class="absence-label">Absences</div>
          <div class="absence-values">{{ abiCount }} ABI / {{ abjCount }} ABJ</div>
        </div>
        <div class="absence-legend text-muted">
          ABI : non justifiée(s) · ABJ : justifiée(s)
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 1rem">
        <div class="card">
          <h2 style="margin-top: 0">Pointer sans QR code</h2>
          <p class="text-muted">
            Saisissez le code court affiché par l’enseignant (ex. <span class="mono">ABC-234</span>).
          </p>
          <div v-if="erreurCode" class="alert alert-error" role="alert">{{ erreurCode }}</div>
          <form @submit.prevent="ouvrirParCode">
            <div class="form-group">
              <label for="home-code">Code court de la séance</label>
              <input
                id="home-code"
                v-model="codeCourt"
                type="text"
                class="form-control mono"
                placeholder="ABC-234"
                maxlength="8"
                required
              />
            </div>
            <button type="submit" class="btn-primary" :disabled="rechercheCode">
              {{ rechercheCode ? 'Vérification...' : 'Accéder au pointage' }}
            </button>
          </form>
        </div>

        <div class="card">
          <h2 style="margin-top: 0">Mon suivi d’assiduité</h2>
          <p class="text-muted">
            Consultez votre historique de présences, retards et absences, ou déposez une justification.
          </p>
          <router-link to="/etudiant/historique" class="btn btn-secondary">
            Voir mon historique
          </router-link>
        </div>
      </div>

      <div class="card">
        <h2 style="margin-top: 0">Mes modules ({{ modulesEtudiant.length }})</h2>
        <div v-if="chargementModules" class="text-muted">Chargement des modules...</div>
        <div v-else-if="modulesEtudiant.length === 0" class="text-muted">
          Aucun module rattaché à votre promotion pour le moment.
        </div>
        <div v-else class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Intitulé</th>
                <th>Semestre</th>
                <th v-if="auth.option">Type</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in modulesEtudiant" :key="m.id">
                <td class="mono">
                  <strong>{{ m.code }}</strong>
                </td>
                <td>{{ m.intitule }}</td>
                <td>
                  <span v-if="m.semestre" class="badge badge-neutral">{{ m.semestre }}</span>
                  <span v-else class="text-muted">—</span>
                </td>
                <td v-if="auth.option">
                  <span v-if="m.option" class="badge badge-info">Option {{ m.option }}</span>
                  <span v-else class="badge badge-neutral">Tronc commun</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <div v-else-if="auth.estEnseignant" class="grid-2">
      <div class="card">
        <h2 style="margin-top: 0">Séances et appel</h2>
        <p class="text-muted">Créez une séance, projetez le QR code et suivez les présents en direct.</p>
        <router-link to="/enseignant/seances" class="btn btn-primary">Mes séances</router-link>
      </div>
      <div class="card">
        <h2 style="margin-top: 0">Tableau de bord et justifications</h2>
        <p class="text-muted">Analysez les taux d’assiduité par module et traitez les justifications.</p>
        <div class="flex-wrap">
          <router-link to="/enseignant/tableau-de-bord" class="btn btn-secondary">
            Tableau de bord
          </router-link>
          <router-link to="/enseignant/justifications" class="btn btn-secondary">
            Justifications
          </router-link>
        </div>
      </div>
    </div>

    <div v-else-if="auth.estAdmin" class="grid-2">
      <div class="card">
        <h2 style="margin-top: 0">Comptes et importation</h2>
        <p class="text-muted">Importez la liste autorisée CSV et gérez les rôles ou réinitialisations.</p>
        <div class="flex-wrap">
          <router-link to="/admin/apercu" class="btn btn-primary">Vue d’ensemble</router-link>
          <router-link to="/admin/utilisateurs" class="btn btn-secondary">Utilisateurs</router-link>
          <router-link to="/admin/import" class="btn btn-secondary">Import CSV</router-link>
        </div>
      </div>
      <div class="card">
        <h2 style="margin-top: 0">Référentiel, séances et audit</h2>
        <p class="text-muted">
          Gérez les filières, options, groupes, modules, affectations et consultez les séances.
        </p>
        <div class="flex-wrap">
          <router-link to="/admin/referentiel" class="btn btn-secondary">Référentiel</router-link>
          <router-link to="/admin/seances" class="btn btn-secondary">Séances & présences</router-link>
          <router-link to="/admin/audit" class="btn btn-secondary">Journal d’audit</router-link>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { normaliserCodeCourt } from '@/logic/shortcode.js'
import { sontModuleEtGroupeCompatibles } from '@/logic/referentiel.js'

const auth = useAuthStore()
const router = useRouter()

const codeCourt = ref('')
const erreurCode = ref('')
const rechercheCode = ref(false)
const modulesEtudiant = ref([])
const chargementModules = ref(false)
const abiCount = ref(0)
const abjCount = ref(0)

const libelleRole = computed(() => {
  if (auth.role === 'administrateur') return 'Administrateur'
  if (auth.role === 'enseignant') return 'Enseignant'
  return 'Étudiant'
})

async function chargerAbsencesEtudiant() {
  if (!auth.estEtudiant || !auth.user?.id) return
  try {
    const filtreSeances = auth.user?.groupeId ? `groupe = "${auth.user.groupeId}"` : ''
    const [resSeances, resPres, resJust] = await Promise.all([
      pb.collection('seances').getFullList({
        ...(filtreSeances ? { filter: filtreSeances } : {}),
        fields: 'id,statut',
      }),
      pb.collection('presences').getFullList({
        filter: `etudiant = "${auth.user.id}"`,
        fields: 'seance',
      }),
      pb.collection('justifications').getFullList({
        filter: `etudiant = "${auth.user.id}"`,
        fields: 'seance,statut',
      }),
    ])
    const setP = new Set(resPres.map((p) => p.seance))
    const mapJ = new Map(resJust.map((j) => [j.seance, j.statut]))
    const absences = resSeances.filter((s) => s.statut === 'close' && !setP.has(s.id))
    const justifiees = absences.filter((s) => mapJ.get(s.id) === 'acceptee').length
    abjCount.value = justifiees
    abiCount.value = absences.length - justifiees
  } catch {
    abiCount.value = 0
    abjCount.value = 0
  }
}

async function chargerModulesEtudiant() {
  if (!auth.estEtudiant || !auth.groupe) return
  chargementModules.value = true
  try {
    const liste = await pb.collection('modules').getFullList({ sort: 'semestre,code' })
    modulesEtudiant.value = liste.filter((m) => sontModuleEtGroupeCompatibles(m, auth.groupe))
  } catch {
    modulesEtudiant.value = []
  } finally {
    chargementModules.value = false
  }
}

async function ouvrirParCode() {
  erreurCode.value = ''
  const norm = normaliserCodeCourt(codeCourt.value)
  if (!norm) {
    erreurCode.value = 'Format de code invalide (ex. ABC-234, sans 0, O, 1, I).'
    return
  }
  rechercheCode.value = true
  try {
    const seance = await apiRequest(`/api/presenceqr/code-court/${encodeURIComponent(norm)}`)
    await router.push({ path: `/p/${seance.id}`, query: { c: norm } })
  } catch (err) {
    erreurCode.value = err.message || 'Code introuvable.'
  } finally {
    rechercheCode.value = false
  }
}

onMounted(() => {
  chargerModulesEtudiant()
  chargerAbsencesEtudiant()
})
</script>

<style scoped>
.student-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
  margin-top: 0.9rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--color-border);
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.meta-label {
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.absence-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  border-left: 4px solid var(--color-danger);
}

.absence-label {
  font-size: 0.92rem;
  color: var(--color-text-muted);
}

.absence-values {
  font-family: var(--font-serif);
  font-size: 1.55rem;
  font-weight: 700;
  color: var(--color-navy);
}

.absence-legend {
  font-size: 0.88rem;
}
</style>
