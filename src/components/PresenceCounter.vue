<template>
  <div class="counter-grid" aria-live="polite">
    <div class="counter-card">
      <div class="counter-label">Total pointés</div>
      <div class="counter-value">{{ totalAssistes }} <span class="counter-sub">/ {{ effectif }}</span></div>
    </div>
    <div class="counter-card">
      <div class="counter-label">Présents</div>
      <div class="counter-value text-success">{{ presents }}</div>
    </div>
    <div class="counter-card">
      <div class="counter-label">En retard</div>
      <div class="counter-value text-warning">{{ retards }}</div>
    </div>
    <div class="counter-card">
      <div class="counter-label">Absents</div>
      <div class="counter-value text-danger">{{ absents }}</div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  effectif: { type: Number, default: 0 },
  presents: { type: Number, default: 0 },
  retards: { type: Number, default: 0 },
  absents: { type: Number, default: 0 },
  totalAssistes: { type: Number, default: 0 },
})
</script>

<style scoped>
.counter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.counter-card {
  background: var(--color-surface-alt);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 0.75rem;
  min-width: 0;
}

.counter-label {
  font-size: 0.84rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

.counter-value {
  font-size: 1.55rem;
  font-weight: 800;
  line-height: 1.25;
  margin-top: 0.15rem;
}

.counter-sub {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.text-success {
  color: var(--color-success);
}

.text-warning {
  color: var(--color-warning);
}

.text-danger {
  color: var(--color-danger);
}

@media (max-width: 640px) {
  .counter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .counter-card {
    padding: 0.65rem 0.75rem;
  }

  .counter-value {
    font-size: 1.35rem;
  }
}
</style>
