# Tableau de couverture sécurité — Donnée × Opération → Contrôle + Test (S13)

| Ressource / Donnée | Opération | Rôle autorisé | Contrôle serveur (règle PB + hook) | Test automatisé (`tests/access/`) |
|---|---|---|---|---|
| `users` | `create` | Admin / Superuser uniquement | `createRule` admin + `onRecordCreateRequest('users')` (`403`) | `01-auth-roles.test.js` #1 |
| `users` | `list` / `view` | Admin ou soi-même (`id = @request.auth.id`), `actif = true` | `listRule`/`viewRule` + `main.pb.js` coupe `actif=false` (`401`) | `01-auth-roles.test.js` #2 |
| `users` | `update` (`role`, `groupeId`, `actif`, `nom`) | Admin uniquement | `onRecordUpdateRequest('users')` verrouille les champs sensibles (`403`) | `01-auth-roles.test.js` #12 |
| `users` | `authWithPassword` | Comptes actifs (`actif = true`), rate limit IP | `authRule = 'actif = true'` + `ratelimit.pb.js` (`5 échecs / 5 min / IP` → `429`) | `01-auth-roles.test.js` #2, #17a |
| `groupes`, `modules`, `enseignants_modules` | `list` / `view` | Tout utilisateur authentifié actif | `listRule`/`viewRule` `@request.auth.actif = true` | `01-auth-roles.test.js` #2 |
| `groupes`, `modules`, `enseignants_modules` | `create` / `update` / `delete` | Admin uniquement | Rules `@request.auth.role = 'administrateur'` | `02-seances-presences.test.js` #3 |
| `seances` | `create` | Enseignant rattaché au module ou Admin | `createRule` + `onRecordCreateRequest('seances')` vérifie `enseignants_modules` | `02-seances-presences.test.js` #3 & #13 |
| `seances` | `list` / `view` / `SSE` | Étudiant de son groupe, enseignant rattaché/propriétaire, admin | `listRule`/`viewRule` + champs `jeton`, `jetonExpire`, `codeCourt` `hidden: true` | `02-seances-presences.test.js` #10 |
| `seances` | `/etat`, `/ouvrir`, `/cloturer`, `/feuille`, `/pdf` | Enseignant propriétaire ou Admin | Hooks HTTP dans `seances.pb.js` / `exports.pb.js` (`403`) | `02-seances-presences.test.js` #3 & #13 |
| `seances` | `/code-court/{code}` | Authentifié actif, rate limit IP | `ratelimit` (`10 / min / IP` → `429`) + vérif groupe (`403`) | `02-seances-presences.test.js` #17b |
| `presences` | `create` direct API | **Aucun** (`createRule: null`) | Collection bloquée ; écriture uniquement via `/api/presenceqr/pointer` | `02-seances-presences.test.js` #4 |
| `presences` | `POST /pointer` | Étudiant actif du groupe, séance ouverte, plage+grâce OK, jeton/code valide | `presences.pb.js` : ignore heure/statut client, index unique (`409`), rate limit (`429`) | `02-seances-presences.test.js` #4, #5, #7, #8, #9, #10, #17b |
| `presences` | `list` / `view` / `SSE` | Étudiant pour soi, enseignant propriétaire, admin | `listRule`/`viewRule` + SSE filtré par PocketBase | `02-seances-presences.test.js` #11 |
| `presences` | `update` / `delete` | Enseignant propriétaire ou Admin (jamais étudiant) | `updateRule`/`deleteRule` + route `/manuelle` tracée en audit | `02-seances-presences.test.js` #6 |
| `justifications` | `create` | Étudiant actif pour son groupe | `createRule` + `onRecordCreateRequest('justifications')` force `statut = en_attente` | `02-seances-presences.test.js` #14 |
| `justifications` | `create` | Étudiant actif pour son groupe, **PDF obligatoire** (2 Mo max, type vérifié sur le contenu) | `onRecordCreateRequest('justifications')` (`400` sans PDF ou si le fichier n'est pas un PDF) | `02-seances-presences.test.js` #14 |
| `justifications` | lecture du fichier `piece` | Étudiant auteur, enseignant propriétaire de la séance, administrateur | Champ fichier `protected` : jeton de fichier + `viewRule` (`404`/`403` pour tout autre) | `02-seances-presences.test.js` #14 |
| `justifications` | refus | Enseignant propriétaire ou Admin, **commentaire obligatoire** | `onRecordUpdateRequest` (`400` sans commentaire) ; `piece` verrouillée | `02-seances-presences.test.js` #14 |
| `justifications` | `update` (décision) | Enseignant propriétaire ou Admin | `updateRule` + `onRecordUpdateRequest` trace `audit_logs` + notif | `02-seances-presences.test.js` #14 |
| `audit_logs` | `list` / `view` | Admin uniquement | `listRule`/`viewRule` + `onRecordsListRequest`/`onRecordViewRequest` (`403`) | `01-auth-roles.test.js` #15 |
| `audit_logs` | `create` / `update` / `delete` | **Aucun** (ajout interne serveur seul) | Rules `null` + hooks `ForbiddenError` (`403`) | `01-auth-roles.test.js` #15 |
| `ia` (`/seance/:id/risques`) | `GET` | Enseignant propriétaire uniquement  | `pb_hooks/ia.pb.js` (`403` pour étudiant, autre prof, admin) | `02-seances-presences.test.js` #16 |
| Bundle & Code source | Hygiène | Hors ligne, sans secrets ni API contextes sécurisés | Analyse statique sur `src/`, `pb_hooks/`, `pb_public/` | `03-bundle-hygiene.test.js` |
