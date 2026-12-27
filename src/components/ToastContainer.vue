<template>
  <div class="toast-stack" aria-live="polite">
    <div v-for="t in toast.items" :key="t.id" :class="['toast-item', `toast-${t.type}`]">
      <span class="toast-msg">{{ t.message }}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="Fermer la notification"
        @click="toast.retirer(t.id)"
      >
        ×
      </button>
    </div>
  </div>
</template>

<script setup>
import { useToastStore } from '@/stores/toast.js'

const toast = useToastStore()
</script>

<style scoped>
.toast-stack {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  z-index: 120;
  max-width: min(380px, calc(100vw - 2rem));
  pointer-events: none;
}

.toast-item {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-md);
  font-weight: 600;
  font-size: 0.92rem;
  line-height: 1.35;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.toast-msg {
  min-width: 0;
  flex: 1 1 auto;
}

.toast-success {
  background-color: var(--color-success-soft);
  border-color: #bbf7d0;
  color: var(--color-success);
}

.toast-error {
  background-color: var(--color-danger-soft);
  border-color: #fecaca;
  color: var(--color-danger);
}

.toast-info {
  background-color: var(--color-primary-soft);
  border-color: #bfdbfe;
  color: var(--color-primary);
}

.toast-close {
  flex-shrink: 0;
  min-height: 36px;
  min-width: 36px;
  padding: 0;
  margin: -0.2rem -0.25rem -0.2rem 0;
  background: transparent;
  color: inherit;
  border: none;
  font-size: 1.35rem;
  line-height: 1;
}

@media (max-width: 640px) {
  .toast-stack {
    left: max(0.75rem, env(safe-area-inset-left));
    right: max(0.75rem, env(safe-area-inset-right));
    bottom: max(0.75rem, env(safe-area-inset-bottom));
    max-width: none;
  }

  .toast-item {
    font-size: 0.9rem;
    padding: 0.7rem 0.85rem;
  }

  .toast-close {
    min-height: 44px;
    min-width: 44px;
    margin: -0.35rem -0.35rem -0.35rem 0;
  }
}
</style>
