<template>
  <div>
    <button type="button" class="btn-secondary" @click="ouverte = !ouverte">
      {{ ouverte ? 'Masquer la galerie' : `Galerie des photos (${avecPhoto.length})` }}
    </button>
    <template v-if="ouverte">
      <p v-if="avecPhoto.length === 0" class="text-muted">Aucune photo pour cette séance.</p>
      <p v-else-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</p>
      <div v-else class="galerie">
        <figure v-for="l in avecPhoto" :key="l.presenceId">
          <a v-if="token" :href="url(l)" target="_blank" rel="noopener">
            <img :src="url(l)" :alt="`Photo de ${l.nom}`" />
          </a>
          <figcaption>
            <strong>{{ l.nom }}</strong>
            <span class="text-muted">
              {{ formatDateHeureSecondes(l.arrivee) }}
              <template v-if="l.saisie === 'manuel'"> · Manuel</template>
            </span>
          </figcaption>
        </figure>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { pb } from '@/lib/pb.js'
import { formatDateHeureSecondes } from '@/lib/format.js'

const props = defineProps({ lignes: { type: Array, default: () => [] } })

const ouverte = ref(false)
const token = ref('')
const erreur = ref('')
const avecPhoto = computed(() => props.lignes.filter((l) => l.photo))

const url = (l) =>
  pb.files.getURL({ id: l.presenceId, collectionName: 'presences' }, l.photo, {
    token: token.value,
  })

// Nouveau jeton à l'ouverture et à chaque nouvelle photo (le jeton expire vite)
watch(
  () => [ouverte.value, avecPhoto.value.map((l) => l.photo).join()],
  async () => {
    if (!ouverte.value) return
    try {
      token.value = await pb.files.getToken()
      erreur.value = ''
    } catch {
      erreur.value = 'Impossible de charger les photos.'
    }
  },
)
</script>

<style scoped>
.galerie {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 0.75rem;
  margin-top: 0.75rem;
}

figure {
  margin: 0;
}

img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: var(--radius-sm);
}

figcaption {
  display: flex;
  flex-direction: column;
  font-size: 0.82rem;
}
</style>