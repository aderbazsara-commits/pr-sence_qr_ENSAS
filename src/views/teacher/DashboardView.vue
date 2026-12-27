<template>
  <section>
    <h1 style="margin-top: 0">Tableau de bord et bilans</h1>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div class="card" style="margin-bottom: 1rem">
      <div class="grid-2" style="align-items: end">
        <div class="form-group" style="margin-bottom: 0">
          <label for="dash-mod">Module</label>
          <select id="dash-mod" v-model="moduleId" class="form-control" @change="chargerBilan">
            <option value="" disabled>Sélectionner un module</option>
            <option v-for="m in modules" :key="m.id" :value="m.id">
              {{ m.code }}: {{ m.intitule }}
            </option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 0">
          <label for="dash-seuil">Seuil d’alerte assiduité (%)</label>
          <input
            id="dash-seuil"
            v-model.number="seuilPourcent"
            type="number"
            min="0"
            max="100"
            class="form-control"
          />
        </div>
      </div>

      <div v-if="bilan" class="flex-wrap" style="margin-top: 1rem">
        <button type="button" class="btn-primary" @click="telecharger('/bilan/pdf', 'pdf')">
          Exporter bilan PDF
        </button>
        <button type="button" class="btn-secondary" @click="telecharger('/presences.csv', 'csv')">
          Exporter présences CSV
        </button>
      </div>
    </div>

    <template v-if="bilan">
      <div class="card" style="margin-bottom: 1rem">
        <h2 style="margin-top: 0">Évolution du taux de présence séance par séance</h2>
        <AttendanceChart :points="courbe" />
      </div>

      <div class="card" style="margin-bottom: 1rem">
        <h2 style="margin-top: 0">
          Étudiants sous le seuil de {{ seuilPourcent }} % ({{ alertesSeuil.length }})
        </h2>
        <p v-if="alertesSeuil.length === 0" class="text-muted">
          Aucun étudiant sous le seuil d’assiduité.
        </p>
        <div v-else class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Étudiant</th>
                <th>Groupe</th>
                <th>Présences / Séances</th>
                <th>Taux</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in alertesSeuil" :key="e.etudiantId">
                <td>{{ e.nom }}</td>
                <td>{{ e.groupeNom }}</td>
                <td>{{ e.nbPresences }} / {{ e.nbSeances }}</td>
                <td>
                  <span class="badge badge-danger">{{ formatTaux(e.taux) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h2 style="margin-top: 0">Bilan complet par étudiant</h2>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Étudiant</th>
                <th>Groupe</th>
                <th>Séances</th>
                <th>Présences</th>
                <th>Retards</th>
                <th>Taux</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in bilansEtudiants" :key="e.etudiantId">
                <td>{{ e.nom }}</td>
                <td>{{ e.groupeNom }}</td>
                <td>{{ e.nbSeances }}</td>
                <td>{{ e.nbPresences }}</td>
                <td>{{ e.nbRetards }}</td>
                <td>
                  <span
                    :class="[
                      'badge',
                      e.taux < seuilPourcent ? 'badge-danger' : 'badge-success',
                    ]"
                  >
                    {{ formatTaux(e.taux) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { formatTaux } from '@/lib/format.js'
import { useAuthStore } from '@/stores/auth.js'
import {
  calculerBilanEtudiantModule,
  calculerCourbeSeances,
  etudiantsSousSeuil,
} from '@/logic/stats.js'
import AttendanceChart from '@/components/AttendanceChart.vue'

const auth = useAuthStore()

const modules = ref([])
const moduleId = ref('')
const seuilPourcent = ref(75)
const bilan = ref(null)
const erreur = ref('')

async function chargerModules() {
  try {
    if (auth.estAdmin) {
      modules.value = await pb.collection('modules').getFullList({ sort: 'code' })
    } else {
      const r = await pb
        .collection('enseignants_modules')
        .getFullList({ filter: `enseignant = "${auth.user.id}"`, expand: 'module' })
      modules.value = r
        .map((x) => x.expand?.module)
        .filter(Boolean)
        .sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''), 'fr'))
    }
    if (modules.value.length > 0) {
      moduleId.value = modules.value[0].id
      await chargerBilan()
    }
  } catch (err) {
    erreur.value = err.message
  }
}

async function chargerBilan() {
  if (!moduleId.value) return
  erreur.value = ''
  try {
    bilan.value = await apiRequest(`/api/presenceqr/module/${moduleId.value}/bilan`)
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger le bilan.'
  }
}

const courbe = computed(() => {
  if (!bilan.value) return []
  const effectifParGroupe = {}
  for (const e of bilan.value.etudiants) {
    effectifParGroupe[e.groupeId] = (effectifParGroupe[e.groupeId] || 0) + 1
  }
  return calculerCourbeSeances(bilan.value.seances, bilan.value.presences, effectifParGroupe)
})

const bilansEtudiants = computed(() => {
  if (!bilan.value) return []
  return bilan.value.etudiants.map((etu) => {
    const seancesGroupe = bilan.value.seances.filter((s) => s.groupe === etu.groupeId)
    const presencesEtu = bilan.value.presences.filter((p) => p.etudiant === etu.id)
    const res = calculerBilanEtudiantModule(seancesGroupe, presencesEtu)
    return {
      etudiantId: etu.id,
      nom: etu.nom,
      groupeNom: etu.groupeNom,
      ...res,
    }
  })
})

const alertesSeuil = computed(() => etudiantsSousSeuil(bilansEtudiants.value, seuilPourcent.value))

async function telecharger(suffixe, ext) {
  erreur.value = ''
  try {
    const res = await fetch(
      `${window.location.origin}/api/presenceqr/module/${moduleId.value}${suffixe}`,
      { headers: { Authorization: pb.authStore.token } },
    )
    if (!res.ok) throw new Error('Échec du téléchargement.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `module-${bilan.value.module.code}.${ext}`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (err) {
    erreur.value = err.message
  }
}

onMounted(chargerModules)
</script>
