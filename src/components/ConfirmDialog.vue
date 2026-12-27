<template>
  <div v-if="ouvert" class="dialog-backdrop" role="dialog" aria-modal="true">
    <div class="card dialog-box">
      <h3 style="margin-top: 0">{{ titre }}</h3>
      <p>{{ message }}</p>
      <div class="flex-wrap" style="justify-content: flex-end; margin-top: 1.25rem">
        <button type="button" class="btn-secondary" @click="$emit('annuler')">Annuler</button>
        <button type="button" :class="danger ? 'btn-danger' : 'btn-primary'" @click="$emit('confirmer')">
          {{ labelConfirmer }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  ouvert: { type: Boolean, default: false },
  titre: { type: String, default: 'Confirmation' },
  message: { type: String, default: '' },
  labelConfirmer: { type: String, default: 'Confirmer' },
  danger: { type: Boolean, default: false },
})

defineEmits(['confirmer', 'annuler'])
</script>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right))
    max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
  z-index: 115;
}

.dialog-box {
  width: 100%;
  max-width: 440px;
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
}
</style>
