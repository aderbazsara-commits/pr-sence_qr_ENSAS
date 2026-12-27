# Hypothèses du générateur synthétique et justification des descripteurs

*Exigences P1-I11 et P1-I12 — mis à jour le 2026-12-26.*

## 1. Hypothèses du générateur (`scripts/ml/generateur.mjs`)
Aucune donnée réelle d'étudiant n'a été utilisée. Chaque étudiant dispose :
- d'un **effet individuel non observé** `u ~ N(0, sigmaEtu)` (modélise la part d'aléa et les facteurs de vie personnelle inconnus du système),
- d'une tendance de retard propre (`30 %` des étudiants ont une moyenne de retard plus élevée),
- d'une série de **20 séances** réparties aléatoirement sur 4 créneaux (`8h, 10h, 14h, 16h`).

La probabilité d'absence à la séance `t ≥ 5` suit une loi logistique sur l'historique **strictement passé** `< t` (aucune fuite temporelle).

| Paramètre | H1 (entraînement / test) | H2 (monde décalé) | Sens |
|---|---|---|---|
| `b0` | -3 | -2.4 | Ordonnée à l'origine (risque de base) |
| `recent` | 2.8 | 1.5 | Poids des absences récentes (5 dernières séances) |
| `consec` | 0.45 | 0.25 | Poids des absences consécutives |
| `tendance` | 0.7 | 0.35 | Poids d'une hausse récente d'absentéisme |
| `tot` | 0.55 | 0.2 | Effet du créneau de 8h |
| `tard` | 0.35 | 0.85 | Effet du créneau de 16h (renforcé dans H2) |
| `retard` | 0.04 | 0.01 | Effet du retard moyen |
| `sigmaEtu` | 0.6 | 1 | Bruit individuel non observé (plus élevé dans H2) |
| `fatigueSemestre` | 0.03 | 0.05 | Légère dérive au fil du semestre |

## 2. Justification des descripteurs (`pb_hooks/ml_core.js`)
| Descripteur | Justification métier |
|---|---|
| `tauxAbsenceRecent` | Part de séances manquées sans justificatif accepté sur les 5 dernières séances. |
| `absencesConsecutives` | Nombre d’absences injustifiées d’affilée juste avant cette séance (plafonné à 5). |
| `tendanceAbsence` | Écart entre le taux d’absence des 3 dernières séances et celui des séances précédentes. |
| `creneauTot` | Indicateur de séance programmée tôt le matin (8h ou avant). |
| `creneauTard` | Indicateur de séance programmée en fin d’après-midi (16h ou après). |
| `retardMoyenMin` | Retard moyen (en minutes) sur les séances où l’étudiant était présent. |
