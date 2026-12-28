<template>
  <div class="camera">
    <p v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</p>

    <video v-show="active" ref="video" autoplay muted playsinline class="camera-vue"></video>
    <img v-if="apercu" :src="apercu" alt="Photo prise" class="camera-vue" />

    <div class="flex-wrap" style="justify-content: center">
      <button v-if="active" type="button" class="btn-primary" @click="prendre">
        Prendre la photo
      </button>
      <button v-else-if="direct" type="button" class="btn-secondary" @click="demarrer">
        {{ apercu ? 'Reprendre' : 'Ouvrir la caméra' }}
      </button>
      <!-- En HTTP sur téléphone : appareil photo natif -->
      <label v-else-if="telephone" class="btn btn-secondary">
        {{ apercu ? 'Reprendre la photo' : 'Prendre une photo' }}
        <input type="file" accept="image/*" :capture="face" hidden @change="depuisAppareil" />
      </label>
      <p v-else class="alert alert-error" role="alert">
        Sur ordinateur, la photo se prend uniquement avec la caméra en direct. Sur le PC serveur,
        ouvrez http://localhost:8090 ; sur un autre PC, utilisez l’adresse en https:// avec le port
        8443.
      </p>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'

// PC (localhost) ou HTTPS : caméra en direct. HTTP sur téléphone : appareil photo natif,
// et toute image qui n'a pas été prise à l'instant est refusée.
const props = defineProps({ face: { type: String, default: 'user' } })
const emit = defineEmits(['photo'])

const video = ref(null)
const active = ref(false)
const apercu = ref('')
const erreur = ref('')
let flux = null
const direct = Boolean(navigator.mediaDevices?.getUserMedia)
let detruit = false
// Le choix d'un fichier n'est proposé que sur téléphone ou tablette
const telephone =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

function arreter() {
  flux?.getTracks().forEach((t) => t.stop())
  flux = null
  active.value = false
}

function effacer() {
  if (apercu.value) URL.revokeObjectURL(apercu.value)
  apercu.value = ''
  emit('photo', null)
}

async function demarrer() {
  erreur.value = ''
  effacer()
  try {
    const nouveau = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: props.face },
      audio: false,
    })
    if (detruit) {
      nouveau.getTracks().forEach((t) => t.stop())
      return
    }
    arreter()
    flux = nouveau
    video.value.srcObject = flux
    active.value = true
  } catch {
    erreur.value = 'Autorisez l’accès à la caméra pour prendre la photo.'
  }
}

// Réduit l'image à 800 px (JPEG), affiche l'aperçu et la transmet
function publier(source, largeur, hauteur) {
  const echelle = Math.min(1, 800 / Math.max(largeur, hauteur))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(largeur * echelle)
  canvas.height = Math.round(hauteur * echelle)
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
  canvas.toBlob(
    (blob) => {
      if (!blob || detruit) return
      arreter()
      apercu.value = URL.createObjectURL(blob)
      emit('photo', blob)
    },
    'image/jpeg',
    0.8,
  )
}

function prendre() {
  const v = video.value
  if (v.videoWidth) publier(v, v.videoWidth, v.videoHeight)
}

async function depuisAppareil(evt) {
  const fichier = evt.target.files?.[0]
  evt.target.value = ''
  erreur.value = ''
  effacer()
  if (!fichier) return
  if (Date.now() - fichier.lastModified > 120000) {
    erreur.value = 'Image ancienne refusée : prenez la photo maintenant avec l’appareil photo.'
    return
  }
  const url = URL.createObjectURL(fichier)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    publier(img, img.naturalWidth, img.naturalHeight)
  } catch {
    erreur.value = 'Image illisible : reprenez la photo.'
  } finally {
    URL.revokeObjectURL(url)
  }
}

onBeforeUnmount(() => {
  detruit = true
  arreter()
  if (apercu.value) URL.revokeObjectURL(apercu.value)
})
</script>

<style scoped>
.camera-vue {
  display: block;
  width: 100%;
  max-width: 320px;
  margin: 0 auto 0.6rem;
  border-radius: var(--radius-sm);
}
</style>