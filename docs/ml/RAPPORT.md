# Rapport d'évaluation du modèle d'alerte d'assiduité (v2.0.0)

*Généré automatiquement par `npm run ml:train` le 2026-12-26. Données 100 % synthétiques (aucune donnée réelle).*

## 1. Protocole expérimental (P1-I03, P1-I06, P1-I20)
- **Taille du jeu** : 120 étudiants × 20 séances (5 séances d'historique initial ⇒ 15 lignes exploitables par étudiant, 1 800 lignes par graine).
- **Mélange et découpage** : mélange Fisher-Yates explicite **par étudiant** avant découpage — 80 entraînement / 20 validation / 20 test (aucune fuite entre étudiants ni dans le temps).
  - Graine 1 : train 1200 lignes, 235 absences (19.6 % d'absences) ; validation 300 lignes, 64 absences ; test 300 lignes, 96 absences (32 % d'absences).
- **Réglages sélectionnés sur validation** :
  - Régression logistique : `lr = 0.5`, `L2 = 0.01` (900 itérations).
  - MLP : `hidden = 8` neurones `tanh`, `lr = 0.25`, `L2 = 0.02` (500 époques).
- **Stabilité** : procédure répétée sur **20 graines** aléatoires (moyenne ± écart-type, IC 95 %).
- **Poids sur disque** : `ml/model.json` = **1234 octets** (< 1 Mio, exigence P1-I01) ; `ml/model_mlp.json` = 2687 octets.

## 2. Comparaison chiffrée : baselines, 2 réglages et 2 architectures (P1-I04, P1-I10)
### Test intra-distribution (H1), nouveaux étudiants

| Modèle | AUC-ROC | Brier (↓ mieux) | Log-Loss (↓ mieux) | F1 (seuil 0.3) | Précision top 15 % | Rappel top 15 % |
|---|---|---|---|---|---|---|
| Hasard (référence basse) | 0.495 ± 0.049 (IC95 ±0.021) | 0.335 | 1.004 | 0.295 | 0.192 | 0.147 |
| Règle simple « absent séance précédente » | 0.729 ± 0.071 (IC95 ±0.031) | 0.117 | 0.387 | 0.562 | 0.574 | 0.449 |
| Régression logistique (L2 = 0) | 0.804 ± 0.052 (IC95 ±0.023) | 0.096 | 0.332 | 0.599 | 0.656 | 0.512 |
| Régression logistique (L2 optimisé) ★ retenu | 0.803 ± 0.053 (IC95 ±0.023) | 0.096 | 0.333 | 0.598 | 0.658 | 0.514 |
| MLP 1 couche cachée (8 neurones tanh) | 0.802 ± 0.053 (IC95 ±0.023) | 0.097 | 0.337 | 0.593 | 0.658 | 0.514 |

### Robustesse hors-distribution : entraîné sur H1, testé sur H2 (P1-I13)

| Modèle | AUC-ROC | Brier (↓ mieux) | Log-Loss (↓ mieux) | F1 (seuil 0.3) | Précision top 15 % | Rappel top 15 % |
|---|---|---|---|---|---|---|
| Hasard (référence basse) | 0.496 ± 0.014 (IC95 ±0.006) | 0.334 | 1.003 | 0.395 | 0.269 | 0.145 |
| Règle simple « absent séance précédente » | 0.707 ± 0.019 (IC95 ±0.008) | 0.168 | 0.522 | 0.575 | 0.591 | 0.320 |
| Régression logistique (L2 = 0) | 0.785 ± 0.023 (IC95 ±0.010) | 0.148 | 0.477 | 0.595 | 0.764 | 0.413 |
| Régression logistique (L2 optimisé) ★ retenu | 0.784 ± 0.024 (IC95 ±0.010) | 0.148 | 0.472 | 0.593 | 0.764 | 0.413 |
| MLP 1 couche cachée (8 neurones tanh) | 0.785 ± 0.023 (IC95 ±0.010) | 0.147 | 0.469 | 0.595 | 0.765 | 0.413 |


### Pourquoi retenir la régression logistique régularisée ?
La régression logistique régularisée (L2) est retenue face au MLP : AUC équivalente (0.803 vs 0.802 sur H1), meilleure calibration sur H1 (Brier 0.096 vs 0.097), poids 2× plus léger (1 234 vs 2 687 octets) et explicabilité exacte facteur par facteur (aucun effet boîte noire).

## 3. Matrice de confusion sur le jeu de test (graine 1, seuil = 30 %) (P1-I05)
| | Prédit : À surveiller (≥ 30 %) | Prédit : Non signalé (< 30 %) |
|---|---|---|
| **Réel : Absent** | **68** (Vrais positifs) | **28** (Faux négatifs / manqués) |
| **Réel : Présent** | **14** (Faux positifs / fausses alertes) | **190** (Vrais négatifs) |

- **Précision** : 82.9 % · **Rappel** : 70.8 % · **F1** : 0.764 · **Exactitude** : 86.0 % · **Taux de faux positifs** : 6.9 %.
- *Rappel honnête* : l'exactitude brute est trompeuse car les présences sont majoritaires (~68 %). Un modèle constant prédisant toujours « présent » aurait déjà ~68 % d'exactitude mais 0 % de rappel.

## 4. Choix du seuil d'alerte (courbe validation moyennée sur 20 graines) (P1-I15)
| Seuil | Part signalée | Absences repérées (Rappel) | Précision | Fausses alertes | F1 |
|---|---|---|---|---|---|
| 15 % | 29.3 % | 70.1 % | 46.6 % | 15.5 / 100 | 0.558 |
| 20 % | 23.1 % | 64.2 % | 54 % | 10.5 / 100 | 0.584 |
| 25 % | 18 % | 57.8 % | 62.7 % | 6.5 / 100 | 0.600 |
| 30 % | 15.2 % | 53.3 % | 68.3 % | 4.7 / 100 | 0.597 |
| 35 % | 13.6 % | 50.8 % | 72.6 % | 3.5 / 100 | 0.596 |
| 40 % | 12.3 % | 48.1 % | 75.5 % | 2.8 / 100 | 0.586 |
| 50 % | 10.5 % | 44.1 % | 82.3 % | 1.7 / 100 | 0.570 |
| 60 % | 8.8 % | 38.9 % | 86.5 % | 1 / 100 | 0.532 |

## 5. Poids appris (variables standardisées, modèle exporté)
| Descripteur | Poids | Rôle |
|---|---|---|
| `tauxAbsenceRecent` | 0.711 | Part de séances manquées sans justificatif accepté sur les 5 dernières séances. |
| `absencesConsecutives` | 0.615 | Nombre d’absences injustifiées d’affilée juste avant cette séance (plafonné à 5). |
| `tendanceAbsence` | 0.452 | Écart entre le taux d’absence des 3 dernières séances et celui des séances précédentes. |
| `creneauTot` | 0.345 | Indicateur de séance programmée tôt le matin (8h ou avant). |
| `creneauTard` | 0.233 | Indicateur de séance programmée en fin d’après-midi (16h ou après). |
| `retardMoyenMin` | 0.065 | Retard moyen (en minutes) sur les séances où l’étudiant était présent. |
| `biais` | -1.741 | Risque de base (log-odds moyen) |

## 6. Analyse de 5 erreurs concrètes du modèle (test graine 1) (P1-I05)
| # | Type | Score prédit | Descripteurs | Explication générée |
|---|---|---|---|---|
| 1 | **Faux positif** | 88 % | abs=80%, conséc=3, tend=0.75, h=14h, ret=3.7min | Risque élevé (88 %) : lié principalement à absences récentes (80 %), absences consécutives (3 de suite), hausse récente des absences (+75 pts) ; nuancé par horaire habituel (hors 8h). |
| 2 | **Faux positif** | 81 % | abs=80%, conséc=2, tend=0.333, h=16h, ret=0.9min | Risque élevé (81 %) : lié principalement à absences récentes (80 %), absences consécutives (2 de suite), créneau de fin de journée (16h) ; nuancé par horaire habituel (hors 8h). |
| 3 | **Faux positif** | 67 % | abs=40%, conséc=2, tend=0.444, h=8h, ret=1min | Risque élevé (67 %) : lié principalement à absences consécutives (2 de suite), hausse récente des absences (+44 pts), créneau très matinal (8h) ; nuancé par horaire habituel (hors 16h). |
| 4 | **Faux négatif** | 3 % | abs=20%, conséc=0, tend=-0.667, h=14h, ret=0min | Risque faible (3 %) : lié principalement à absences récentes (20 %) ; nuancé par dynamique en amélioration. |
| 5 | **Faux négatif** | 4 % | abs=0%, conséc=0, tend=-0.125, h=10h, ret=0.2min | Risque faible (4 %) : aucun facteur de risque notable détecté, porté par assiduité récente solide et dynamique en amélioration. |

- **Lecture des faux positifs** : avec un taux d'absence modéré, un étudiant cumulant plusieurs facteurs de risque peut tout de même venir (hasard individuel non observé). Le coût est un message bienveillant ou un échange bref.
- **Lecture des faux négatifs** : une absence soudaine chez un étudiant habituellement assidu est imprévisible à partir du seul historique (maladie, transport, urgence personnelle).

## 7. Limites connues
1. Modèle entraîné uniquement sur des données synthétiques : il reflète surtout les hypothèses du générateur (H1).
2. Ne capte pas les causes réelles hors historique (maladie subite, problème familial, transport, examen).
3. Les absences justifiées acceptées sont exclues du calcul de risque pour éviter de pénaliser un étudiant excusé.
4. La probabilité affichée reste une estimation statistique : même un bon classement produit des fausses alertes.
