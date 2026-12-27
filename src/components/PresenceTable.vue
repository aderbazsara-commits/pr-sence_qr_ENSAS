<template>
  <div class="table-responsive">
    <table class="presence-table">
      <thead>
        <tr>
          <th>Étudiant</th>
          <th v-if="afficherGroupe">Groupe / Option</th>
          <th>Statut</th>
          <th>Heure serveur</th>
          <th>Mode</th>
          <th v-if="editable">Action</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="lignes.length === 0">
          <td :colspan="colspan" class="text-muted">Aucun étudiant dans ce groupe.</td>
        </tr>
        <tr v-for="l in lignes" :key="l.etudiantId">
          <td>
            <strong>{{ l.nom }}</strong>
            <div v-if="l.email" class="text-muted" style="font-size: 0.82rem; overflow-wrap: anywhere">
              {{ l.email }}
            </div>
          </td>
          <td v-if="afficherGroupe">
            <span>{{ l.groupeNom || groupeFallback || '—' }}</span>
            <span
              v-if="l.option || optionFallback"
              class="badge badge-info"
              style="margin-left: 0.35rem"
            >
              {{ l.option || optionFallback }}
            </span>
          </td>
          <td>
            <span v-if="l.statut === 'present'" class="badge badge-success">Présent</span>
            <span v-else-if="l.statut === 'retard'" class="badge badge-warning">En retard</span>
            <span v-else class="badge badge-danger">Absent</span>
          </td>
          <td class="cell-nowrap">{{ l.arrivee ? formatDateHeureSecondes(l.arrivee) : '—' }}</td>
          <td class="cell-nowrap">{{ libelleSaisie(l.saisie) }}</td>
          <td v-if="editable">
            <div v-if="l.statut === 'absent'" class="flex-wrap">
              <button
                type="button"
                class="btn-secondary btn-sm"
                @click="$emit('ajouter', l)"
              >
                Marquer présent
              </button>
              <button
                v-if="autorisable"
                type="button"
                class="btn-secondary btn-sm"
                title="Autoriser un pointage exceptionnel depuis un autre appareil (usage unique)"
                @click="$emit('autoriser-appareil', l)"
              >
                Autoriser appareil
              </button>
            </div>
            <button
              v-else
              type="button"
              class="btn-danger btn-sm"
              @click="$emit('retirer', l)"
            >
              Retirer
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { formatDateHeureSecondes } from '@/lib/format.js'

const props = defineProps({
  lignes: { type: Array, default: () => [] },
  editable: { type: Boolean, default: false },
  autorisable: { type: Boolean, default: false },
  afficherGroupe: { type: Boolean, default: false },
  groupeFallback: { type: String, default: '' },
  optionFallback: { type: String, default: '' },
})

defineEmits(['ajouter', 'retirer', 'autoriser-appareil'])

const colspan = computed(() => 4 + (props.afficherGroupe ? 1 : 0) + (props.editable ? 1 : 0))

function libelleSaisie(saisie) {
  if (saisie === 'qr') return 'QR code'
  if (saisie === 'code_court') return 'Code court'
  if (saisie === 'manuel') return 'Manuel'
  return '—'
}
</script>

<style scoped>
.btn-sm {
  min-height: 40px;
  padding: 0.4rem 0.75rem;
  font-size: 0.86rem;
  white-space: nowrap;
}

.cell-nowrap {
  white-space: nowrap;
}

@media (max-width: 680px) {
  .presence-table {
    min-width: 560px;
  }

  .presence-table th,
  .presence-table td {
    padding: 0.5rem 0.55rem;
    font-size: 0.86rem;
  }

  .btn-sm {
    min-height: 38px;
    padding: 0.35rem 0.65rem;
    font-size: 0.82rem;
  }
}
</style>
