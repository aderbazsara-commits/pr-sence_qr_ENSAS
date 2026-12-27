<template>
  <section>
    <h1 style="margin-top: 0">Vue d’ensemble de la plateforme</h1>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>
    <div v-if="chargement" class="text-muted">Chargement...</div>

    <template v-else-if="data">
      <div class="stats-grid" style="margin-bottom: 1rem">
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.groupes }}</div>
          <div class="text-muted">Groupes</div>
        </div>
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.etudiantsActifs }}</div>
          <div class="text-muted">Étudiants actifs</div>
        </div>
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.enseignants }}</div>
          <div class="text-muted">Enseignants</div>
        </div>
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.administrateurs }}</div>
          <div class="text-muted">Administration</div>
        </div>
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.modules }}</div>
          <div class="text-muted">Modules</div>
        </div>
        <div class="card stat">
          <div class="stat-nb">{{ data.totaux.seances }}</div>
          <div class="text-muted">Séances</div>
        </div>
      </div>

      <div class="card" style="margin-bottom: 1rem">
        <h2 style="margin-top: 0">Étudiants par groupe</h2>
        <p v-if="data.groupes.length === 0" class="text-muted">Aucun groupe.</p>
        <div v-else class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Groupe</th>
                <th>Filière</th>
                <th>Année</th>
                <th>Option</th>
                <th>Étudiants actifs</th>
                <th>Désactivés</th>
                <th>Séances</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="g in data.groupes" :key="g.id">
                <td>
                  <strong>{{ g.nom }}</strong>
                </td>
                <td>{{ g.filiere || '—' }}</td>
                <td>{{ g.annee ? libelleAnnee(g.annee) : '—' }}</td>
                <td>
                  <span v-if="g.option" class="badge badge-info">{{ g.option }}</span>
                  <span v-else class="text-muted">—</span>
                </td>
                <td>{{ g.etudiantsActifs }}</td>
                <td>{{ g.etudiantsInactifs }}</td>
                <td>{{ g.seances }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th colspan="4">Total</th>
                <th>{{ data.totaux.etudiantsActifs }}</th>
                <th>{{ data.totaux.etudiantsInactifs }}</th>
                <th>{{ data.totaux.seances }}</th>
              </tr>
            </tfoot>
          </table>
        </div>
        <p v-if="data.totaux.etudiantsSansGroupe > 0" class="alert alert-error" role="alert">
          {{ data.totaux.etudiantsSansGroupe }} étudiant(s) sans groupe valide.
        </p>
      </div>

      <div class="card" style="margin-bottom: 1rem">
        <h2 style="margin-top: 0">Enseignants ({{ data.enseignants.length }})</h2>
        <p v-if="data.enseignants.length === 0" class="text-muted">Aucun enseignant.</p>
        <div v-else class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Modules</th>
                <th>Séances</th>
                <th>Compte</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in data.enseignants" :key="p.id">
                <td>{{ p.nom }}</td>
                <td>{{ p.email }}</td>
                <td>{{ p.modules.join(', ') || '—' }}</td>
                <td>{{ p.seances }}</td>
                <td>
                  <span :class="['badge', p.actif ? 'badge-success' : 'badge-danger']">
                    {{ p.actif ? 'Actif' : 'Désactivé' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h2 style="margin-top: 0">Administration ({{ data.administrateurs.length }})</h2>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Compte</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in data.administrateurs" :key="a.id">
                <td>{{ a.nom }}</td>
                <td>{{ a.email }}</td>
                <td>
                  <span :class="['badge', a.actif ? 'badge-success' : 'badge-danger']">
                    {{ a.actif ? 'Actif' : 'Désactivé' }}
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
import { onMounted, ref } from 'vue'
import { apiRequest } from '@/lib/api.js'
import { libelleAnnee } from '@/logic/utilisateurs.js'

const data = ref(null)
const chargement = ref(true)
const erreur = ref('')

onMounted(async () => {
  try {
    data.value = await apiRequest('/api/presenceqr/admin/apercu')
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger la vue d’ensemble.'
  } finally {
    chargement.value = false
  }
})
</script>

<style scoped>
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  gap: 0.65rem;
}

.stat {
  text-align: center;
}

.stat-nb {
  font-size: clamp(1.5rem, 5vw, 2rem);
  font-weight: 700;
  color: var(--color-primary);
}
</style>
