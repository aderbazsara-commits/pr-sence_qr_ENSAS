# A8 — Données personnelles, minimisation, effacement et sauvegardes

## 1. Inventaire, finalité et accès

| Donnée | Finalité | Qui peut lire ? | Durée de conservation recommandée |
|---|---|---|---|
| `users` (`nom`, `email`, `groupeId`, `role`, `actif`) | Identification et rattachement pédagogique | L’intéressé (`id = @request.auth.id`), l’administrateur ; l’enseignant reçoit uniquement le nom/e-mail des étudiants de ses séances via les feuilles | Durée de scolarité / année universitaire, puis archivage ou effacement |
| `presences` (`arrivee`, `statut`, `saisie`) | Justification d’assiduité | L’étudiant (ses propres présences), l’enseignant propriétaire de la séance, l’administrateur | Année universitaire + période réglementaire de recours |
| `presences.ipClient`, `userAgent` | Détection technique des pointages groupés (P1-F30) | **Cachés (`hidden: true`)** dans l’API REST ; exploités uniquement en mémoire serveur lors du pointage | Purgés à l’effacement ou fin de semestre |
| `justifications.texte` | Traitement pédagogique des absences (sans pièce jointe médicale, P1-F33 écartée) | L’étudiant auteur, l’enseignant de la séance, l’administrateur | Année universitaire |
| `audit_logs` | Traçabilité des actions sensibles (modifications manuelles, rôles, décisions) | **Administrateur uniquement**, ajout seul (`update`/`delete` interdits) | Conservation réglementaire / durée d’audit |

## 2. Effacement d’un étudiant parti
La route `DELETE /api/presenceqr/admin/users/:id/effacer` (`pb_hooks/admin.pb.js`) permet à un administrateur de supprimer un utilisateur et l’ensemble de ses données nominatives liées (`presences`, `justifications`, `notifications`, compte `users`).

## 3. Tension entre droit à l’effacement et journal d’audit en ajout seul
- `audit_logs` interdit `UPDATE` et `DELETE` pour préserver l’intégrité des preuves d’administration (S12).
- **Arbitrage retenu** : lors de la création des journaux, les actions courantes d’effacement ne stockent pas de données sensibles superflues, et la route `DELETE /api/presenceqr/admin/users/:id/effacer` ajoute une entrée `EFFACEMENT_DONNEES_PERSONNE` ne contenant que le rôle (`{ role }`) et `{ efface: true }` (sans nom ni e-mail dans cette nouvelle trace), tout en conservant l’historique d’audit existant intact. À l’échelle de l’établissement, une rotation/purge planifiée des archives SQLite anciennes est documentée pour la fin d’année universitaire.

## 4. Sauvegardes
PocketBase stocke toutes les données dans le dossier `pb_data/data.db` (SQLite). Les sauvegardes sont effectuées hors application (copie cohérente via `.backup` SQLite ou arrêt court / API de backup PocketBase) sur support chiffré réservé à l’exploitant.
