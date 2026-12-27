<template>
  <div class="chart-wrap">
    <p v-if="points.length === 0" class="text-muted">Aucune séance disponible pour tracer la courbe.</p>
    <svg
      v-else
      :viewBox="`0 0 ${W} ${H}`"
      class="chart-svg"
      role="img"
      aria-label="Courbe du taux de présence séance par séance"
    >
      <!-- Lignes de repère horizontales 0 %, 50 %, 75 %, 100 % -->
      <g v-for="tick in [0, 50, 75, 100]" :key="tick">
        <line
          :x1="PAD_L"
          :x2="W - PAD_R"
          :y1="yFor(tick)"
          :y2="yFor(tick)"
          :stroke="tick === 75 ? '#f59e0b' : '#e2e8f0'"
          :stroke-dasharray="tick === 75 ? '5,4' : undefined"
          stroke-width="1"
        />
        <text :x="PAD_L - 8" :y="yFor(tick) + 4" text-anchor="end" class="axis-label">
          {{ tick }} %
        </text>
      </g>

      <!-- Courbe -->
      <polyline
        v-if="coords.length > 1"
        fill="none"
        stroke="#0b5ed7"
        stroke-width="3"
        stroke-linejoin="round"
        stroke-linecap="round"
        :points="polylinePoints"
      />

      <!-- Points -->
      <g v-for="(c, idx) in coords" :key="c.seanceId">
        <circle :cx="c.x" :cy="c.y" r="5" fill="#0b5ed7" stroke="#ffffff" stroke-width="2" />
        <text :x="c.x" :y="c.y - 10" text-anchor="middle" class="point-label">
          {{ c.taux }}%
        </text>
        <text :x="c.x" :y="H - 8" text-anchor="middle" class="axis-label">
          S{{ idx + 1 }}
        </text>
      </g>
    </svg>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] },
})

const W = 680
const H = 240
const PAD_L = 48
const PAD_R = 24
const PAD_T = 24
const PAD_B = 28

function yFor(taux) {
  const innerH = H - PAD_T - PAD_B
  const clamped = Math.max(0, Math.min(100, Number(taux) || 0))
  return PAD_T + innerH * (1 - clamped / 100)
}

const coords = computed(() => {
  const n = props.points.length
  if (n === 0) return []
  const innerW = W - PAD_L - PAD_R
  return props.points.map((p, idx) => {
    const x = n === 1 ? PAD_L + innerW / 2 : PAD_L + (innerW * idx) / (n - 1)
    return {
      ...p,
      x,
      y: yFor(p.taux),
    }
  })
})

const polylinePoints = computed(() => coords.value.map((c) => `${c.x},${c.y}`).join(' '))
</script>

<style scoped>
.chart-wrap {
  width: 100%;
  overflow-x: auto;
}

.chart-svg {
  width: 100%;
  max-width: 720px;
  height: auto;
  display: block;
}

.axis-label {
  font-size: 11px;
  fill: #64748b;
  font-family: system-ui, sans-serif;
}

.point-label {
  font-size: 11px;
  font-weight: 700;
  fill: #0b5ed7;
  font-family: system-ui, sans-serif;
}
</style>
