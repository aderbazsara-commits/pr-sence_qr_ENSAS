<template>
  <section>
    <h1 style="margin-top: 0">Journal d’audit (ajout seul)</h1>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div class="card">
      <div v-if="chargement" class="text-muted">Chargement du journal d’audit...</div>
      <div v-else-if="logs.length === 0" class="text-muted">Aucune entrée enregistrée.</div>
      <div v-else class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Horodatage serveur</th>
              <th>Action</th>
              <th>Auteur</th>
              <th>Collection / ID</th>
              <th>Avant</th>
              <th>Après</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in logs" :key="l.id">
              <td>{{ formatDateHeureSecondes(l.ts) }}</td>
              <td>
                <span class="badge badge-info">{{ l.action }}</span>
              </td>
              <td>
                <div>{{ l.auteurLabel || 'système' }}</div>
                <div v-if="l.ip" class="text-muted mono" style="font-size: 0.8rem">{{ l.ip }}</div>
              </td>
              <td class="mono" style="font-size: 0.82rem">
                {{ l.collection }}<br />{{ l.enregistrementId }}
              </td>
              <td class="mono" style="font-size: 0.78rem; max-width: 220px; word-break: break-word">
                {{ l.avant ? JSON.stringify(l.avant) : '—' }}
              </td>
              <td class="mono" style="font-size: 0.78rem; max-width: 220px; word-break: break-word">
                {{ l.apres ? JSON.stringify(l.apres) : '—' }}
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
import { formatDateHeureSecondes } from '@/lib/format.js'

const logs = ref([])
const chargement = ref(true)
const erreur = ref('')

onMounted(async () => {
  try {
    const res = await pb.collection('audit_logs').getList(1, 200, { sort: '-ts' })
    logs.value = res.items
  } catch (err) {
    erreur.value = err.message || 'Impossible de lire le journal d’audit.'
  } finally {
    chargement.value = false
  }
})
</script>
