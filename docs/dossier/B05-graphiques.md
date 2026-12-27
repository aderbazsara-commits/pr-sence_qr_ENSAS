# B05 — Graphiques SVG écrits à la main vs Chart.js et cohérence des bilans

## 1. Choix technique : SVG écrit à la main (`src/components/AttendanceChart.vue`)
Plutôt que d’ajouter `chart.js` (~200 Ko minifiés + gestion de `<canvas>` floue sur certains écrans DPI et dépendance supplémentaire), la courbe d’assiduité séance par séance est rendue par un composant **SVG natif écrit à la main** (`AttendanceChart.vue`) :
- Axe vertical gradué (0 %, 50 %, ligne repère à 75 %, 100 %) ;
- Ligne `<polyline>` et points `<circle>` annotés des pourcentages exacts ;
- Netteté vectorielle à toute résolution, coût nul en dépendances, accessible (`role="img"`, `aria-label`).

## 2. Cohérence avec les bilans et feuilles
La série tracée dans `AttendanceChart.vue` est calculée par la fonction pure testée `calculerCourbeSeances(seances, presences, effectifParGroupe)` dans `src/logic/stats.js`, à partir des mêmes données retournées par `GET /api/presenceqr/module/:id/bilan` que le tableau de bilan par étudiant et l’export PDF du bilan module :
- Le dénominateur (`effectif`) provient exclusivement du référentiel des étudiants actifs du groupe (`role = 'etudiant' && actif = true && groupeId = ...`).
- Chaque étudiant ayant un enregistrement `present` ou `retard` est compté une fois dans les assistances de la séance, garantissant une correspondance exacte entre courbe, tableau de bord, feuille de présence et exports.
