<template>
  <section>
    <h1 style="margin-top: 0">Importation CSV de la liste autorisée</h1>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div class="card" style="margin-bottom: 1rem">
      <p class="text-muted">
        Format attendu : <span class="mono">nom;email;groupe;role</span> (rôles possibles :
        <span class="mono">etudiant</span>, <span class="mono">enseignant</span>,
        <span class="mono">administrateur</span>). Pour les étudiants, l’adresse doit se terminer par
        <span class="mono">@uca.ac.ma</span>.
      </p>

      <div v-if="groupesExistants.length > 0" class="groupes-ref">
        <span class="text-muted" style="font-size: 0.88rem">Groupes disponibles :</span>
        <span
          v-for="g in groupesExistants"
          :key="g.id"
          class="badge badge-neutral"
          :title="`${g.filiere || 'Sans filière'}${g.option ? ': Option ' + g.option : ''}`"
        >
          {{ g.nom }}
        </span>
      </div>

      <div class="form-group">
        <label for="csv-file">Charger un fichier CSV.</label>
        <input id="csv-file" type="file" accept=".csv,text/csv" @change="lireFichier" />
      </div>

      <div class="form-group">
        <label for="csv-text">Contenu CSV :</label>
        <textarea
          id="csv-text"
          v-model="contenuCsv"
          rows="7"
          class="form-control mono"
          placeholder="nom;email;groupe;role&#10;Amina El Fassi;a.elfassi@uca.ac.ma;GIIA;etudiant&#10;Karim Tazi;k.tazi@uca.ac.ma;GI-2A;etudiant&#10;Sara Bennani;s.bennani@uca.ac.ma;IDIA-2A;etudiant"
        />
      </div>

      <div class="form-group" style="flex-direction: row; align-items: center; gap: 0.5rem">
        <input id="auto-grp" v-model="autoCreerGroupes" type="checkbox" style="width: 20px; height: 20px" />
        <label for="auto-grp" style="margin: 0">Créer automatiquement les groupes manquants</label>
      </div>

      <div class="flex-wrap">
        <button type="button" class="btn-secondary" @click="previsualiser">Prévisualiser</button>
        <button
          type="button"
          class="btn-primary"
          :disabled="!analyse || analyse.valides.length === 0 || enCours"
          @click="importer"
        >
          {{ enCours ? 'Importation...' : 'Lancer l’importation' }}
        </button>
      </div>
    </div>

    <div v-if="analyse" class="card" style="margin-bottom: 1rem">
      <h2 style="margin-top: 0">Prévisualisation locale</h2>
      <p>
        Total : <strong>{{ analyse.resume.total }}</strong> · Valides :
        <strong style="color: var(--color-success)">{{ analyse.resume.acceptes }}</strong> · Rejetées :
        <strong style="color: var(--color-danger)">{{ analyse.resume.rejetes }}</strong>
      </p>

      <div v-if="analyse.rejets.length > 0" class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Ligne</th>
              <th>Contenu</th>
              <th>Motif du rejet</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in analyse.rejets" :key="r.ligne">
              <td>{{ r.ligne }}</td>
              <td class="mono">{{ r.brut }}</td>
              <td style="color: var(--color-danger)">{{ r.motif }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="rapportServeur" class="card">
      <h2 style="margin-top: 0">Rapport d’importation serveur</h2>
      <p>
        Créés : <strong style="color: var(--color-success)">{{ rapportServeur.crees }}</strong> ·
        Rejetés : <strong style="color: var(--color-danger)">{{ rapportServeur.rejetes }}</strong>
      </p>
      <div class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Ligne</th>
              <th>E-mail</th>
              <th>Groupe</th>
              <th>Statut</th>
              <th>Mot de passe temporaire / Motif</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rapportServeur.rapport" :key="r.ligne + r.email">
              <td>{{ r.ligne }}</td>
              <td>{{ r.email }}</td>
              <td>{{ r.groupe || '—' }}</td>
              <td>
                <span :class="['badge', r.statut === 'cree' ? 'badge-success' : 'badge-danger']">
                  {{ r.statut === 'cree' ? 'Créé' : 'Rejeté' }}
                </span>
              </td>
              <td>
                <span v-if="r.statut === 'cree'" class="mono">{{ r.motDePasseTemporaire }}</span>
                <span v-else style="color: var(--color-danger)">{{ r.motif }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { analyserCsvUtilisateurs } from '@/logic/csv.js'
import { useToastStore } from '@/stores/toast.js'

const toast = useToastStore()

const contenuCsv = ref('')
const autoCreerGroupes = ref(false)
const analyse = ref(null)
const rapportServeur = ref(null)
const groupesExistants = ref([])
const erreur = ref('')
const enCours = ref(false)

function lireFichier(evt) {
  const file = evt.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    contenuCsv.value = String(reader.result || '')
    previsualiser()
  }
  reader.readAsText(file, 'utf-8')
}

function previsualiser() {
  erreur.value = ''
  rapportServeur.value = null
  analyse.value = analyserCsvUtilisateurs(contenuCsv.value)
}

async function importer() {
  if (!analyse.value) previsualiser()
  if (!analyse.value || analyse.value.valides.length === 0) return

  enCours.value = true
  erreur.value = ''
  try {
    rapportServeur.value = await apiRequest('/api/presenceqr/admin/import-csv', {
      method: 'POST',
      body: {
        lignes: analyse.value.valides,
        autoCreerGroupes: autoCreerGroupes.value,
      },
    })
    toast.push(`${rapportServeur.value.crees} compte(s) créé(s).`, 'success')
    groupesExistants.value = await pb.collection('groupes').getFullList({ sort: 'nom' })
  } catch (err) {
    erreur.value = err.message || 'Erreur lors de l’importation.'
  } finally {
    enCours.value = false
  }
}

onMounted(async () => {
  try {
    groupesExistants.value = await pb.collection('groupes').getFullList({ sort: 'nom' })
  } catch {
    groupesExistants.value = []
  }
})
</script>

<style scoped>
.groupes-ref {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1rem;
}
</style>
