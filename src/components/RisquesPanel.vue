<template>
  <div class="ia-panel">
    <div class="flex-between ia-header">
      <div>
        <div class="flex-wrap" style="gap: 0.5rem">
          <strong class="ia-title">Aide à la décision : alerte d’assiduité</strong>
          <span :class="['badge', badgeEtat]">{{ etat }}</span>
          <span v-if="modeleMeta" class="badge badge-info">v{{ modeleMeta.version }}</span>
        </div>
        <p class="text-muted ia-subtitle">
          Outil indicatif uniquement : ne décide de rien, ne sanctionne personne et peut être ignoré.
          <template v-if="modeleMeta?.donnees === 'synthetiques'">
            Modèle entraîné sur données synthétiques.
          </template>
        </p>
      </div>
      <button
        v-if="etat === 'Disponible' && modeleMeta"
        type="button"
        class="btn-secondary btn-xs"
        @click="ouvrirFiche = true"
      >
        Comprendre ce modèle
      </button>
    </div>

    <div v-if="etat === 'Alerte d’assiduité indisponible'" class="alert alert-warning" style="margin: 0.75rem 0 0">
      Le module IA est indisponible pour cette séance (fichiers modèle absents ou erreur réseau).
      L’appel et le suivi de présence restent pleinement fonctionnels.
    </div>

    <template v-else-if="etat === 'Disponible'">
      <!-- KPIs synthétiques -->
      <div class="ia-kpis">
        <div class="ia-kpi">
          <div class="ia-kpi-val">{{ etudiantsEvalues.length }}</div>
          <div class="ia-kpi-lbl">Étudiants évalués</div>
        </div>
        <div class="ia-kpi ia-kpi-alert">
          <div class="ia-kpi-val">{{ aSurveiller.length }}</div>
          <div class="ia-kpi-lbl">À surveiller (≥ {{ seuilPct }} %)</div>
        </div>
        <div class="ia-kpi">
          <div class="ia-kpi-val">
            {{ risqueMoyenPct !== null ? risqueMoyenPct + ' %' : '—' }}
          </div>
          <div class="ia-kpi-lbl">Risque moyen du groupe</div>
        </div>
        <div class="ia-kpi ia-kpi-ok">
          <div class="ia-kpi-val">{{ resumeGroupe?.nbJustifieesPrisesEnCompte || 0 }}</div>
          <div class="ia-kpi-lbl">Absences justifiées exclues</div>
        </div>
      </div>

      <!-- Réglage du seuil + compromis rappel / fausses alertes (P1-I15) -->
      <div v-if="etudiantsEvalues.length > 0" class="ia-threshold-box">
        <div class="flex-between" style="margin-bottom: 0.4rem">
          <label :for="sliderId" class="ia-threshold-label">
            Seuil d’alerte : <strong>{{ seuilPct }} %</strong>
          </label>
          <div class="flex-wrap" style="gap: 0.35rem">
            <button
              v-for="preset in presets"
              :key="preset.val"
              type="button"
              :class="['btn-preset', Math.abs(seuil - preset.val) < 0.005 ? 'active' : '']"
              @click="seuil = preset.val"
            >
              {{ preset.label }} ({{ Math.round(preset.val * 100) }} %)
            </button>
          </div>
        </div>

        <input
          :id="sliderId"
          v-model.number="seuilPctInput"
          type="range"
          min="10"
          max="80"
          step="5"
          class="ia-slider"
          aria-describedby="ia-threshold-desc"
        />

        <p v-if="pointCourbeActif" id="ia-threshold-desc" class="ia-tradeoff">
          Estimation sur validation : à <strong>{{ seuilPct }} %</strong>, le modèle repère environ
          <strong>{{ pointCourbeActif.rappel }} %</strong> des absences réelles, pour
          <strong>{{ pointCourbeActif.faussesAlertesPour100 }}</strong> fausse(s) alerte(s) pour
          100 étudiants (précision estimée : <strong>{{ pointCourbeActif.precision }} %</strong>).
        </p>

        <!-- Courbe SVG intégrée (zéro dépendance externe) -->
        <div v-if="courbeSeuils.length >= 2" class="ia-chart-wrap" aria-hidden="true">
          <svg viewBox="0 0 360 96" class="ia-chart">
            <line x1="28" y1="80" x2="352" y2="80" stroke="#cbd5e1" stroke-width="1" />
            <line x1="28" y1="10" x2="28" y2="80" stroke="#cbd5e1" stroke-width="1" />
            <text x="4" y="14" font-size="9" fill="#64748b">100%</text>
            <text x="10" y="80" font-size="9" fill="#64748b">0%</text>
            <text x="28" y="92" font-size="9" fill="#64748b">10%</text>
            <text x="180" y="92" font-size="9" fill="#64748b" text-anchor="middle">45%</text>
            <text x="342" y="92" font-size="9" fill="#64748b" text-anchor="end">80%</text>
            <polyline
              :points="pointsRappelSvg"
              fill="none"
              stroke="#1e5b94"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <polyline
              :points="pointsFauxPositifsSvg"
              fill="none"
              stroke="#a6322c"
              stroke-width="2"
              stroke-dasharray="4 3"
              stroke-linejoin="round"
            />
            <line
              :x1="posSeuilX"
              y1="8"
              :x2="posSeuilX"
              y2="80"
              stroke="#0f2a5c"
              stroke-width="1.5"
              stroke-dasharray="2 2"
            />
            <circle :cx="posSeuilX" :cy="posRappelY" r="3.5" fill="#1e5b94" />
            <circle :cx="posSeuilX" :cy="posFpY" r="3.5" fill="#a6322c" />
          </svg>
          <div class="ia-legend">
            <span><i class="dot dot-blue" /> Absences repérées (rappel)</span>
            <span><i class="dot dot-red" /> Taux de fausses alertes</span>
          </div>
        </div>
      </div>

      <!-- Filtres -->
      <div class="flex-between ia-filters">
        <div class="flex-wrap" style="gap: 0.35rem">
          <button
            type="button"
            :class="['btn-xs', filtre === 'surveilles' ? 'btn-primary' : 'btn-secondary']"
            @click="filtre = 'surveilles'"
          >
            À surveiller ({{ aSurveiller.length }})
          </button>
          <button
            type="button"
            :class="['btn-xs', filtre === 'tous' ? 'btn-primary' : 'btn-secondary']"
            @click="filtre = 'tous'"
          >
            Tous évalués ({{ etudiantsEvalues.length }})
          </button>
          <button
            v-if="indetermines.length > 0"
            type="button"
            :class="['btn-xs', filtre === 'indetermines' ? 'btn-primary' : 'btn-secondary']"
            @click="filtre = 'indetermines'"
          >
            Historique insuffisant ({{ indetermines.length }})
          </button>
        </div>
        <button
          v-if="ignores.length > 0"
          type="button"
          class="btn-link"
          @click="ignores = []"
        >
          Réafficher ({{ ignores.length }}) ignorée(s)
        </button>
      </div>

      <!-- Liste des étudiants -->
      <p v-if="etudiantsAffiches.length === 0" class="text-muted ia-empty">
        <template v-if="filtre === 'surveilles'">
          Aucun étudiant ne dépasse le seuil de {{ seuilPct }} %. Vous pouvez abaisser le seuil si
          vous souhaitez élargir la vigilance.
        </template>
        <template v-else>Aucun étudiant dans cette catégorie.</template>
      </p>

      <ul v-else class="ia-list">
        <li
          v-for="e in etudiantsAffiches"
          :key="e.etudiantId"
          :class="['ia-item', 'ia-item-' + niveauPour(e)]"
        >
          <div class="ia-item-top">
            <div class="ia-item-name">
              <strong>{{ e.nom }}</strong>
              <span
                v-if="e.nbAbsencesJustifiees > 0"
                class="badge badge-success"
                style="font-size: 0.72rem"
              >
                {{ e.nbAbsencesJustifiees }} justifiée(s) exclue(s)
              </span>
            </div>

            <div class="ia-item-score" v-if="e.scoreRisque !== null">
              <span class="ia-pct">{{ e.pourcentageRisque }} %</span>
              <span :class="['badge', badgeNiveau(niveauPour(e))]">
                {{ libelleNiveau(niveauPour(e)) }}
              </span>
              <span v-if="e.confiance" class="ia-conf text-muted" :title="e.confiance.detail">
                Confiance {{ e.confiance.label.toLowerCase() }}
              </span>
            </div>
            <span v-else class="badge badge-neutral">Indéterminé</span>
          </div>

          <!-- Jauge visuelle du score -->
          <div v-if="e.scoreRisque !== null" class="ia-bar-bg" aria-hidden="true">
            <div
              :class="['ia-bar-fill', 'fill-' + niveauPour(e)]"
              :style="{ width: Math.min(100, Math.max(2, e.pourcentageRisque)) + '%' }"
            />
            <span
              class="ia-bar-mark"
              :style="{ left: seuilPct + '%' }"
              :title="'Seuil : ' + seuilPct + ' %'"
            />
          </div>

          <p class="ia-phrase">{{ e.explication?.phrase || e.facteurs.join(', ') }}</p>

          <div v-if="e.scoreRisque !== null" class="ia-item-actions">
            <button
              type="button"
              class="btn-link"
              @click="toggleDetail(e.etudiantId)"
            >
              {{ detailsOuverts[e.etudiantId] ? 'Masquer l’explication' : 'Voir pourquoi & que faire' }}
            </button>
            <button
              type="button"
              class="btn-link text-muted"
              title="Ignorer cette suggestion pour cette séance"
              @click="ignorer(e.etudiantId)"
            >
              Ignorer
            </button>
          </div>

          <!-- Explication détaillée locale (mini-SHAP + action suggérée) -->
          <div v-if="detailsOuverts[e.etudiantId] && e.explication" class="ia-details">
            <div class="ia-action-box">
              <strong>Action suggérée :</strong> {{ actionPour(e) }}
            </div>

            <div class="ia-factors-grid">
              <div>
                <div class="ia-factor-heading">Facteurs qui augmentent le risque (+)</div>
                <p v-if="!e.explication.aggravants?.length" class="text-muted ia-mini">
                  Aucun facteur aggravant marqué.
                </p>
                <div
                  v-for="f in e.explication.aggravants"
                  :key="'agg-' + f.nom"
                  class="ia-factor-row"
                >
                  <div class="flex-between">
                    <span>{{ f.libelle }} <small class="text-muted">({{ f.valeur }})</small></span>
                    <span class="ia-contrib-pos">+{{ f.impactPct }} %</span>
                  </div>
                  <div class="ia-mini-bar-bg">
                    <div
                      class="ia-mini-bar-fill fill-eleve"
                      :style="{ width: Math.max(6, f.impactPct) + '%' }"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div class="ia-factor-heading">Facteurs protecteurs (−)</div>
                <p v-if="!e.explication.protecteurs?.length" class="text-muted ia-mini">
                  Aucun facteur protecteur marquant.
                </p>
                <div
                  v-for="f in e.explication.protecteurs"
                  :key="'pro-' + f.nom"
                  class="ia-factor-row"
                >
                  <div class="flex-between">
                    <span>{{ f.libelle }} <small class="text-muted">({{ f.valeur }})</small></span>
                    <span class="ia-contrib-neg">−{{ f.impactPct }} %</span>
                  </div>
                  <div class="ia-mini-bar-bg">
                    <div
                      class="ia-mini-bar-fill fill-ok"
                      :style="{ width: Math.max(6, f.impactPct) + '%' }"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </template>

    <!-- Modale "Comprendre ce modèle" (P1-I09, P1-I10, P1-I05) -->
    <div
      v-if="ouvrirFiche && modeleMeta"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ia-fiche-titre"
      @click.self="ouvrirFiche = false"
    >
      <div class="card dialog-box ia-modal">
        <div class="flex-between" style="margin-bottom: 0.75rem">
          <h3 id="ia-fiche-titre" style="margin: 0">Comprendre le modèle IA</h3>
          <button type="button" class="btn-secondary btn-xs" @click="ouvrirFiche = false">
            Fermer
          </button>
        </div>

        <div class="ia-guide">
          <strong>Comment prendre une décision en 3 règles :</strong>
          <ol style="margin: 0.35rem 0 0; padding-left: 1.25rem">
            <li>Un score élevé est un <strong>signal d’attention</strong>, jamais une preuve.</li>
            <li>Privilégiez toujours le <strong>dialogue humain</strong> (un mot rapide, un message bienveillant).</li>
            <li>Ignorez l’alerte si vous connaissez déjà le contexte de l’étudiant (maladie, stage, etc.).</li>
          </ol>
        </div>

        <div class="ia-modal-section">
          <strong>Architecture & transparence</strong>
          <p class="text-muted" style="margin: 0.25rem 0 0; font-size: 0.9rem">
            {{ modeleMeta.architecture }} · v{{ modeleMeta.version }}
            <template v-if="modeleMeta.tailleOctets?.logreg">
              · Poids : {{ modeleMeta.tailleOctets.logreg }} octets (< 1 Mio)
            </template>
            · Inférence 100 % locale sans service externe.
          </p>
          <p v-if="modeleMeta.justificationChoix" style="margin: 0.35rem 0 0; font-size: 0.88rem">
            {{ modeleMeta.justificationChoix }}
          </p>
        </div>

        <div v-if="modeleMeta.comparaison" class="ia-modal-section">
          <strong>Comparaison des modèles (20 graines aléatoires)</strong>
          <div class="table-responsive" style="margin-top: 0.4rem">
            <table class="ia-table">
              <thead>
                <tr>
                  <th>Modèle</th>
                  <th>AUC (H1)</th>
                  <th>AUC (H2 décalé)</th>
                  <th>Brier H1 (↓)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in methodesTableau" :key="m.cle">
                  <td><strong>{{ m.label }}</strong></td>
                  <td>{{ fmt(modeleMeta.comparaison.H1?.[m.cle]?.auc?.moy) }}</td>
                  <td>{{ fmt(modeleMeta.comparaison.H2?.[m.cle]?.auc?.moy) }}</td>
                  <td>{{ fmt(modeleMeta.comparaison.H1?.[m.cle]?.brier?.moy) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="modeleMeta.matriceConfusionTest" class="ia-modal-section">
          <strong>
            Matrice de confusion (test, seuil {{ Math.round(modeleMeta.matriceConfusionTest.seuil * 100) }} %)
          </strong>
          <div class="ia-cm-grid">
            <div class="ia-cm-cell ia-cm-vp">
              <div class="ia-cm-num">{{ modeleMeta.matriceConfusionTest.vp }}</div>
              <div class="ia-cm-lbl">Absences repérées (VP)</div>
            </div>
            <div class="ia-cm-cell ia-cm-fp">
              <div class="ia-cm-num">{{ modeleMeta.matriceConfusionTest.fp }}</div>
              <div class="ia-cm-lbl">Fausses alertes (FP)</div>
            </div>
            <div class="ia-cm-cell ia-cm-fn">
              <div class="ia-cm-num">{{ modeleMeta.matriceConfusionTest.fn }}</div>
              <div class="ia-cm-lbl">Absences manquées (FN)</div>
            </div>
            <div class="ia-cm-cell ia-cm-vn">
              <div class="ia-cm-num">{{ modeleMeta.matriceConfusionTest.vn }}</div>
              <div class="ia-cm-lbl">Présences bien classées (VN)</div>
            </div>
          </div>
        </div>

        <div v-if="modeleMeta.limites?.length" class="ia-modal-section">
          <strong>Limites connues</strong>
          <ul style="margin: 0.3rem 0 0; padding-left: 1.2rem; font-size: 0.88rem">
            <li v-for="(l, i) in modeleMeta.limites" :key="'lim-' + i">{{ l }}</li>
          </ul>
        </div>

        <div v-if="modeleMeta.usagesDeconseilles?.length" class="ia-modal-section">
          <strong>Usages déconseillés</strong>
          <ul style="margin: 0.3rem 0 0; padding-left: 1.2rem; font-size: 0.88rem; color: var(--color-danger)">
            <li v-for="(u, i) in modeleMeta.usagesDeconseilles" :key="'usd-' + i">{{ u }}</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { apiRequest } from '@/lib/api.js'

const props = defineProps({ seanceId: { type: String, required: true } })

const sliderId = `ia-seuil-${props.seanceId}`
const etat = ref('Chargement...')
const etudiants = ref([])
const modeleMeta = ref(null)
const resumeGroupe = ref(null)
const courbeSeuils = ref([])
const seuil = ref(0.3)
const filtre = ref('surveilles')
const detailsOuverts = ref({})
const ignores = ref([])
const ouvrirFiche = ref(false)

const presets = [
  { label: 'Prudent', val: 0.2 },
  { label: 'Équilibré', val: 0.3 },
  { label: 'Ciblé', val: 0.45 },
]

const methodesTableau = [
  { cle: 'hasard', label: 'Hasard' },
  { cle: 'regle', label: 'Règle simple' },
  { cle: 'logreg_sans_l2', label: 'LogReg (L2 = 0)' },
  { cle: 'logreg', label: 'LogReg (L2) ★ retenu' },
  { cle: 'mlp', label: 'MLP (1 couche cachée)' },
]

const seuilPct = computed(() => Math.round(seuil.value * 100))
const seuilPctInput = computed({
  get: () => Math.round(seuil.value * 100),
  set: (val) => {
    seuil.value = Math.min(0.8, Math.max(0.1, Number(val) / 100))
  },
})

const badgeEtat = computed(() => {
  if (etat.value === 'Disponible') return 'badge-success'
  if (etat.value === 'Chargement...') return 'badge-neutral'
  return 'badge-warning'
})

function niveauPour(e) {
  if (e.scoreRisque === null) return 'indetermine'
  const seuilMoyen = Math.max(0.05, Math.round(seuil.value * 0.6 * 100) / 100)
  if (e.scoreRisque >= seuil.value) return 'eleve'
  if (e.scoreRisque >= seuilMoyen) return 'moyen'
  return 'faible'
}

function libelleNiveau(niv) {
  if (niv === 'eleve') return 'Risque élevé'
  if (niv === 'moyen') return 'Risque modéré'
  if (niv === 'faible') return 'Risque faible'
  return 'Indéterminé'
}

function badgeNiveau(niv) {
  if (niv === 'eleve') return 'badge-danger'
  if (niv === 'moyen') return 'badge-warning'
  return 'badge-success'
}

function actionPour(e) {
  const niv = niveauPour(e)
  if (niv === 'eleve') {
    if ((e.descripteurs?.absencesConsecutives || 0) >= 2) {
      return 'Prendre des nouvelles discrètement (message bienveillant ou court échange après la séance).'
    }
    return 'Surveiller sa présence à cette séance et envisager un point individuel rapide si l’absence se confirme.'
  }
  if (niv === 'moyen') {
    return 'Vigilance simple : aucune démarche nécessaire sauf nouvelle absence.'
  }
  return 'Aucune action requise : profil d’assiduité rassurant.'
}

const etudiantsEvalues = computed(() => etudiants.value.filter((e) => e.scoreRisque !== null))
const indetermines = computed(() => etudiants.value.filter((e) => e.scoreRisque === null))
const aSurveiller = computed(() =>
  etudiantsEvalues.value.filter(
    (e) => e.scoreRisque >= seuil.value && !ignores.value.includes(e.etudiantId),
  ),
)

const risqueMoyenPct = computed(() => {
  if (!etudiantsEvalues.value.length) return null
  const sum = etudiantsEvalues.value.reduce((a, e) => a + e.scoreRisque, 0)
  return Math.round((sum / etudiantsEvalues.value.length) * 100)
})

const etudiantsAffiches = computed(() => {
  if (filtre.value === 'indetermines') return indetermines.value
  if (filtre.value === 'tous') {
    return etudiantsEvalues.value.filter((e) => !ignores.value.includes(e.etudiantId))
  }
  return aSurveiller.value
})

const pointCourbeActif = computed(() => {
  if (!courbeSeuils.value.length) return null
  let best = courbeSeuils.value[0]
  let bestDiff = Math.abs(best.seuil - seuil.value)
  for (const p of courbeSeuils.value) {
    const diff = Math.abs(p.seuil - seuil.value)
    if (diff < bestDiff) {
      best = p
      bestDiff = diff
    }
  }
  return best
})

function mapX(s) {
  return 28 + ((s - 0.1) / 0.7) * 324
}

function mapY(pct) {
  return 80 - (Math.min(100, Math.max(0, pct)) / 100) * 68
}

const pointsRappelSvg = computed(() =>
  courbeSeuils.value.map((p) => `${mapX(p.seuil).toFixed(1)},${mapY(p.rappel).toFixed(1)}`).join(' '),
)

const pointsFauxPositifsSvg = computed(() =>
  courbeSeuils.value
    .map((p) => `${mapX(p.seuil).toFixed(1)},${mapY(p.tauxFauxPositifs).toFixed(1)}`)
    .join(' '),
)

const posSeuilX = computed(() => mapX(seuil.value).toFixed(1))
const posRappelY = computed(() =>
  pointCourbeActif.value ? mapY(pointCourbeActif.value.rappel).toFixed(1) : '80',
)
const posFpY = computed(() =>
  pointCourbeActif.value ? mapY(pointCourbeActif.value.tauxFauxPositifs).toFixed(1) : '80',
)

function fmt(val) {
  return typeof val === 'number' && !Number.isNaN(val) ? val.toFixed(3) : '—'
}

function toggleDetail(id) {
  detailsOuverts.value = {
    ...detailsOuverts.value,
    [id]: !detailsOuverts.value[id],
  }
}

function ignorer(id) {
  if (!ignores.value.includes(id)) ignores.value = [...ignores.value, id]
}

function onKeydown(evt) {
  if (evt.key === 'Escape' && ouvrirFiche.value) {
    ouvrirFiche.value = false
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  try {
    const data = await apiRequest(`/api/presenceqr/seance/${props.seanceId}/risques`)
    etudiants.value = data.etudiants || []
    modeleMeta.value = data.modele || null
    resumeGroupe.value = data.resumeGroupe || null
    courbeSeuils.value = data.courbeSeuils || []
    if (typeof data.seuilApplique === 'number') {
      seuil.value = data.seuilApplique
    }
    if (aSurveiller.value.length === 0 && etudiantsEvalues.value.length > 0) {
      filtre.value = 'tous'
    }
    etat.value = 'Disponible'
  } catch {
    etat.value = 'Alerte d’assiduité indisponible'
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.ia-panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.ia-header {
  align-items: flex-start;
}

.ia-title {
  font-size: 1.05rem;
  color: var(--color-navy);
}

.ia-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.86rem;
}

.ia-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.6rem;
}

.ia-kpi {
  background: var(--color-surface-alt);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 0.55rem 0.7rem;
}

.ia-kpi-alert {
  background: var(--color-danger-soft);
  border-color: #f3c4c1;
}

.ia-kpi-ok {
  background: var(--color-success-soft);
  border-color: #b7dec9;
}

.ia-kpi-val {
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-navy);
  line-height: 1.15;
}

.ia-kpi-lbl {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.ia-threshold-box {
  background: #faf8f3;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 0.75rem 0.85rem;
}

.ia-threshold-label {
  font-size: 0.9rem;
  color: var(--color-navy);
}

.ia-slider {
  width: 100%;
  accent-color: var(--color-primary);
  cursor: pointer;
}

.btn-preset {
  min-height: 30px;
  padding: 0.2rem 0.55rem;
  font-size: 0.78rem;
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: 999px;
}

.btn-preset.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.ia-tradeoff {
  margin: 0.35rem 0 0;
  font-size: 0.84rem;
  color: var(--color-text);
}

.ia-chart-wrap {
  margin-top: 0.5rem;
}

.ia-chart {
  width: 100%;
  max-width: 420px;
  height: auto;
  display: block;
}

.ia-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  font-size: 0.76rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}

.dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 999px;
  margin-right: 0.25rem;
}

.dot-blue {
  background: #1e5b94;
}

.dot-red {
  background: #a6322c;
}

.btn-xs {
  min-height: 34px;
  padding: 0.3rem 0.65rem;
  font-size: 0.82rem;
}

.btn-link {
  background: transparent;
  border: none;
  padding: 0.15rem 0.25rem;
  min-height: 28px;
  font-size: 0.82rem;
  color: var(--color-primary);
  font-weight: 600;
}

.btn-link:hover {
  text-decoration: underline;
}

.ia-empty {
  margin: 0.25rem 0;
  font-size: 0.9rem;
}

.ia-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.ia-item {
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 0.65rem 0.8rem;
  background: var(--color-surface);
}

.ia-item-eleve {
  border-left-color: var(--color-danger);
}

.ia-item-moyen {
  border-left-color: var(--color-warning);
}

.ia-item-faible {
  border-left-color: var(--color-success);
}

.ia-item-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.45rem;
}

.ia-item-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.ia-item-score {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.ia-pct {
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--color-navy);
}

.ia-conf {
  font-size: 0.78rem;
}

.ia-bar-bg {
  position: relative;
  height: 7px;
  background: #ece8df;
  border-radius: 999px;
  margin: 0.45rem 0;
}

.ia-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.2s ease;
}

.fill-eleve {
  background: var(--color-danger);
}

.fill-moyen {
  background: var(--color-warning);
}

.fill-faible,
.fill-ok {
  background: var(--color-success);
}

.ia-bar-mark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  background: var(--color-navy);
}

.ia-phrase {
  margin: 0.2rem 0 0;
  font-size: 0.88rem;
  color: var(--color-text);
}

.ia-item-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 0.3rem;
}

.ia-details {
  margin-top: 0.55rem;
  padding-top: 0.55rem;
  border-top: 1px dashed var(--color-border);
}

.ia-action-box {
  background: var(--color-primary-soft);
  color: var(--color-navy);
  border-radius: var(--radius-sm);
  padding: 0.5rem 0.65rem;
  font-size: 0.86rem;
  margin-bottom: 0.6rem;
}

.ia-factors-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
}

.ia-factor-heading {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-text-muted);
  margin-bottom: 0.35rem;
}

.ia-factor-row {
  margin-bottom: 0.35rem;
  font-size: 0.83rem;
}

.ia-contrib-pos {
  color: var(--color-danger);
  font-weight: 600;
}

.ia-contrib-neg {
  color: var(--color-success);
  font-weight: 600;
}

.ia-mini-bar-bg {
  height: 5px;
  background: #ece8df;
  border-radius: 999px;
  margin-top: 0.15rem;
}

.ia-mini-bar-fill {
  height: 100%;
  border-radius: 999px;
}

.ia-mini {
  font-size: 0.82rem;
  margin: 0;
}

.ia-modal {
  max-width: 680px;
}

.ia-guide {
  background: var(--color-primary-soft);
  border: 1px solid #bfdbfe;
  border-radius: var(--radius-sm);
  padding: 0.7rem 0.85rem;
  font-size: 0.88rem;
  margin-bottom: 0.85rem;
}

.ia-modal-section {
  margin-top: 0.85rem;
}

.ia-table {
  font-size: 0.84rem;
}

.ia-cm-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  margin-top: 0.45rem;
}

.ia-cm-cell {
  border-radius: var(--radius-sm);
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--color-border);
}

.ia-cm-vp,
.ia-cm-vn {
  background: var(--color-success-soft);
}

.ia-cm-fp {
  background: var(--color-warning-soft);
}

.ia-cm-fn {
  background: var(--color-danger-soft);
}

.ia-cm-num {
  font-family: var(--font-serif);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-navy);
}

.ia-cm-lbl {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
</style>
