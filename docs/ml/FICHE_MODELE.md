# Fiche du modèle — Alerte d'assiduité PrésenceQR (v2.0.0)

*Document de synthèse (1 page) — exigence P1-I09. Mis à jour le 2026-12-26.*

## Objectif & périmètre
- **Tâche** : estimer le risque d'absence injustifiée d'un étudiant à la prochaine séance, à partir de son historique passé uniquement.
- **Utilisateurs autorisés** : **enseignant propriétaire de la séance uniquement** (jamais visible des étudiants ni des autres enseignants, calculé à la demande et non stocké).
- **Rôle** : **aide à la décision bienveillante**. Le modèle ne sanctionne personne, ne modifie aucune note et peut être ignoré ou masqué à tout moment.

## Données & méthode
- **Source** : jeu synthétique reproductible (`ml/data_H1.csv`, `ml/data_H2.csv`), 120 étudiants × 20 séances (5 d'historique initial). **Aucune donnée réelle.**
- **Architecture retenue** : Régression logistique régularisée L2 (`ml/model.json`, **1234 octets**, inférence 100 % locale sur le serveur PocketBase).
- **Architecture comparée** : MLP 1 couche cachée (`8` neurones `tanh`, 2687 octets).
- **Absences justifiées** : exclues du calcul de risque dès qu'un justificatif est accepté par l'enseignant.
- **Explication locale** : chaque alerte affiche le score en %, la confiance, les facteurs aggravants/protecteurs et une phrase explicative + action suggérée.

## Performances résumées (20 graines, moyenne ± écart-type)
| Scénario | AUC-ROC (Hasard) | AUC-ROC (Règle simple) | AUC-ROC (LogReg retenu) | AUC-ROC (MLP) | Brier (LogReg) |
|---|---|---|---|---|---|
| **H1** (mêmes hypothèses) | 0.495 | 0.729 | **0.803 ± 0.053** | 0.802 ± 0.053 | 0.096 |
| **H2** (hypothèses décalées) | 0.496 | 0.707 | **0.784 ± 0.024** | 0.785 ± 0.023 | 0.148 |

- **Matrice de confusion** (test graine 1, seuil 30 %) : **68** VP · **14** FP · **28** FN · **190** VN (Rappel 70.8 %, Précision 82.9 %).
- **Seuil réglable** : l'enseignant ajuste le seuil (10 %–80 %) dans l'interface et voit immédiatement le compromis absences repérées / fausses alertes.

## Limites connues
- Modèle entraîné uniquement sur des données synthétiques : il reflète surtout les hypothèses du générateur (H1).
- Ne capte pas les causes réelles hors historique (maladie subite, problème familial, transport, examen).
- Les absences justifiées acceptées sont exclues du calcul de risque pour éviter de pénaliser un étudiant excusé.
- La probabilité affichée reste une estimation statistique : même un bon classement produit des fausses alertes.

## Usages déconseillés
- Sanctionner, noter ou pénaliser automatiquement un étudiant.
- Afficher le score d’un étudiant devant le groupe ou à l’étudiant lui-même.
- Remplacer le jugement pédagogique de l’enseignant.
- Utiliser le modèle en production réelle sans ré-évaluation sur des historiques réels anonymisés.
