# Contrat d’intégration du futur module IA

Ce document spécifie les coutures préparées dans **PrésenceQR** pour accueillir ultérieurement le module d’aide à la décision IA, sans modifier l’application existante.

---

## 1. État actuel (sans module IA)

- Aucune logique de prédiction, aucun modèle (`ml/`) et aucun calcul de descripteurs n’est embarqué dans le dépôt.
- Le point d’entrée serveur `GET /api/presenceqr/seance/:id/risques` (`pb_hooks/ia.pb.js`) :
  1. Vérifie que l’appelant est authentifié et actif (`401` sinon).
  2. Vérifie que l’appelant est **l’enseignant propriétaire** de la séance (`403` pour tout autre utilisateur : étudiant, autre enseignant, administrateur).
  3. Renvoie `501` avec `{ "code": "MODULE_IA_ABSENT", "message": "Module IA non installé" }`.
- Les vues `SessionLiveView.vue` et `SheetView.vue` exposent un emplacement `<slot name="risques">` intitulé **« Aide à la décision — module IA (non installé) »** et affichent **« Alerte d’assiduité indisponible »** lorsque la route retourne `501` ou échoue, tout en restant 100 % utilisables.

---

## 2. Contrat d’entrée attendu (descripteurs)

Pour chaque étudiant du groupe rattaché à la séance `:id`, la future fonction de préparation des descripteurs (`src/logic/features.js` / hook serveur) calculera :

| Champ | Type | Description |
|---|---|---|
| `tauxPresenceRecent` | `number` (`0..1`) | Taux de présence de l’étudiant sur les dernières séances du module ou de la période |
| `absencesConsecutives` | `number` (entier ≥ 0) | Nombre d’absences consécutives les plus récentes avant la séance courante |
| `creneauHoraire` | `number` (`0..23`) | Heure de début de la séance (créneau horaire) |
| `retardMoyenMin` | `number` (≥ 0) | Retard moyen observé en minutes lors des séances où l’étudiant a pointé |

---

## 3. Contrat de sortie attendu de `GET /api/presenceqr/seance/:id/risques`

Réponse HTTP `200 OK` attendue une fois le modèle `ml/model.json` branché dans `pb_hooks/ia.pb.js` :

```json
{
  "seanceId": "...",
  "modeleVersion": "1.0.0",
  "etudiants": [
    {
      "etudiantId": "...",
      "nom": "Salma Idrissi",
      "scoreRisque": 0.78,
      "niveau": "eleve",
      "descripteurs": {
        "tauxPresenceRecent": 0.5,
        "absencesConsecutives": 2,
        "creneauHoraire": 8,
        "retardMoyenMin": 14.5
      }
    }
  ]
}
```

---

## 4. Emplacement de branchement dans `pb_hooks/ia.pb.js`

Dans `pb_hooks/ia.pb.js`, remplacer le bloc `return e.json(501, ...)` situé sous le commentaire `// Emplacement futur pour le chargement de ml/model.json` par :
1. Lecture de `ml/model.json`.
2. Agrégation des présences passées des étudiants du groupe.
3. Calcul des quatre descripteurs et inférence du score.
4. Renvoi `200` conforme au schéma ci-dessus.
