<template>
  <div :class="['qr-wrapper', { 'qr-projection': projection }]">
    <div v-if="svgHtml" class="qr-box" v-html="svgHtml" />
    <div v-else class="qr-placeholder">Génération du QR code...</div>

    <div class="qr-meta">
      <div class="shortcode-box" aria-label="Code court de la séance">
        <span class="text-muted" style="font-size: 0.9rem">Code court (sans appareil photo) :</span>
        <strong class="shortcode-value mono">{{ codeCourt || '—' }}</strong>
      </div>
      <div v-if="secondesRestantes !== null" class="countdown">
        Renouvellement dans <strong>{{ secondesRestantes }} s</strong>
      </div>
    </div>

    <div v-if="avertissementLocal" class="alert alert-warning qr-hint" role="status">
      Adresse réseau locale non détectée : le QR code pointe vers <strong>{{ baseUrlAffichee }}</strong>.
      Vérifiez votre connexion Wi-Fi ou définissez <span class="mono">PRESENCEQR_QR_BASE_URL</span>
      dans <span class="mono">.env</span>.
    </div>
    <div v-else-if="baseUrlAffichee" class="text-muted qr-hint">
      Accès mobile : <span class="mono">{{ baseUrlAffichee }}</span>
    </div>
    <div v-if="baseUrlAffichee && !avertissementLocal" class="text-muted qr-hint">
      Accès par PC : <span class="mono">{{ adressePc }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { genererQrSvg, construireUrlPointage, estHoteLocal, resoudreBaseUrlQr } from '@/lib/qr.js'

const props = defineProps({
  seanceId: { type: String, required: true },
  jeton: { type: String, default: '' },
  codeCourt: { type: String, default: '' },
  baseUrl: { type: String, default: '' },
  secondesRestantes: { type: Number, default: null },
  projection: { type: Boolean, default: false },
})

const svgHtml = ref('')

const baseUrlAffichee = computed(() => resoudreBaseUrlQr(props.baseUrl))
const avertissementLocal = computed(() => {
  if (!baseUrlAffichee.value) return false
  try {
    return estHoteLocal(new URL(baseUrlAffichee.value).hostname)
  } catch {
    return false
  }
})

const adressePc = computed(() => {
  try {
    const { hostname } = new URL(baseUrlAffichee.value)
    return ['https:', '', `${hostname}:8443`].join('/')
  } catch {
    return ''
  }
})

watch(
  () => [props.seanceId, props.jeton, props.baseUrl],
  async ([id, tok, base]) => {
    if (!id || !tok) {
      svgHtml.value = ''
      return
    }
    const url = construireUrlPointage(id, tok, base)
    svgHtml.value = await genererQrSvg(url)
  },
  { immediate: true },
)
</script>

<style scoped>
.qr-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  width: 100%;
}

.qr-box {
  background: #ffffff;
  padding: 0.65rem;
  border-radius: var(--radius-md);
  border: 2px solid var(--color-border);
  width: min(360px, 100%, 84vw);
  max-width: 100%;
  margin: 0 auto;
}

.qr-projection .qr-box {
  width: min(84vw, 72vh);
  max-width: 560px;
}

.qr-box :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}

.qr-placeholder {
  padding: 3rem 1.5rem;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
}

.qr-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}

.shortcode-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.5rem 1.25rem;
  border-radius: var(--radius-md);
  background: var(--color-surface-alt);
  border: 1px solid var(--color-border);
}

.shortcode-value {
  font-size: clamp(1.4rem, 6vw, 1.85rem);
  letter-spacing: 0.1em;
  color: var(--color-primary);
}

.countdown {
  font-size: 0.95rem;
  color: var(--color-text-muted);
}

.qr-hint {
  font-size: 0.88rem;
  max-width: 560px;
  text-align: center;
  margin: 0;
}
</style>