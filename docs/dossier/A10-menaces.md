# A10 — Matrice des menaces et risques assumés

## 1. Matrice des menaces (14 abus couverts)

| # | Abus / Attaque | Acteur | Comment l’attaque procède | Contrôle serveur en place | Preuve (test / RC) |
|---|---|---|---|---|---|
| 1 | Inscription libre non autorisée | Externe / Anonyme | `POST /api/collections/users/records` | `createRule` admin + hook `onRecordCreateRequest('users')` (`403`) | `01-auth-roles.test.js` #1 · `RC-02` |
| 2 | Connexion hors liste ou compte retiré | Externe / Ancien étudiant | Tentative login ou réutilisation d’un JWT déjà émis | `authRule = 'actif = true'` + hooks globaux `main.pb.js` (`401 COMPTE_INACTIF`) | `01-auth-roles.test.js` #2 · `RC-01`, `RC-06` |
| 3 | Force brute sur mots de passe | Externe / Étudiant | Rafale d’essais sur `auth-with-password` | `ratelimit.pb.js` : 5 échecs / 5 min / IP → `429 TROP_DE_TENTATIVES` | `01-auth-roles.test.js` #17a · `RC-22` |
| 4 | Escalade de privilèges (`role`, `groupeId`) | Étudiant | `PATCH /api/collections/users/records/:id` | Hook `onRecordUpdateRequest('users')` verrouille `role`, `groupeId`, `actif`, `nom` (`403`) | `01-auth-roles.test.js` #12 · `RC-14` |
| 5 | Usurpation au pointage (pointer pour un autre) | Étudiant | `POST /presences/records` ou `etudiant` dans `/pointer` | `presences.createRule = null` + `/pointer` utilise exclusivement `e.auth.id` | `02-seances-presences.test.js` #4 · `RC-13` |
| 6 | Falsification d’horloge ou de statut | Étudiant | Envoi `arrivee` / `statut` falsifiés vers `/pointer` | `presences.pb.js` ignore les champs client, calcule heure & statut serveur | `02-seances-presences.test.js` #5 · `RC-12` |
| 7 | Double pointage sur une séance | Étudiant | Deux requêtes `/pointer` simultanées ou successives | Vérification + index unique SQLite `(seance, etudiant)` → `409 DEJA_POINTE` | `02-seances-presences.test.js` #7 · `RC-10` |
| 8 | Pointage hors séance (close, future, grâce dépassée) | Étudiant | Appel `/pointer` après clôture ou fin + grâce | `cloturerSiExpiree` + contrôle `[debut, fin + graceMin]` (`SEANCE_CLOSE`/`HORS_PLAGE`) | `02-seances-presences.test.js` #8 · `RC-11`, `RC-32` |
| 9 | Pointage dans une séance d’un autre groupe | Étudiant | Scan / code d’une séance d’un autre groupe | Vérification `user.groupeId === seance.groupe` → `403 MAUVAIS_GROUPE` | `02-seances-presences.test.js` #9 |
| 10 | Photo du QR envoyée à un absent / lecture API du jeton | Étudiant | Lecture `seances` (REST ou SSE) ou réutilisation d’un vieux jeton | Jeton signé HMAC 20 s renouvelé toutes les 10 s + `hidden: true` sur `jeton` et `codeCourt` | `02-seances-presences.test.js` #10 · `RC-07` |
| 11 | Deviner le code court par essais successifs | Étudiant | Boucle sur `GET /code-court/:code` | `ratelimit` 10 essais / min / IP → `429` + `codeCourt` `hidden: true` | `02-seances-presences.test.js` #17b · `RC-21`, `RC-22` |
| 12 | Lecture des présences d’autrui (REST ou SSE) | Étudiant | `GET /presences` ou abonnement `/api/realtime` | `listRule`/`viewRule` `etudiant = @request.auth.id` filtrant aussi le SSE | `02-seances-presences.test.js` #11 · `RC-15` |
| 13 | Séance créée/ouverte par un non-rattaché / non-propriétaire | Enseignant | Appel sur module tiers ou séance d’un collègue | Vérif `enseignants_modules` à la création et `seance.enseignant === auth.id` (`403`) | `02-seances-presences.test.js` #3 & #13 · `RC-29` |
| 14 | Altération ou lecture du journal d’audit | Étudiant / Enseignant / Admin | `PATCH`/`DELETE` sur `audit_logs` ou lecture non-admin | Rules `null` + hooks `ForbiddenError` sur create/update/delete, lecture admin seule | `01-auth-roles.test.js` #15 · `RC-31` |

## 2. Abus non couverts assumés
- **Partage physique d’identifiants (prêt de compte ou de téléphone)** : un étudiant confiant son mot de passe à un camarade présent en salle reste hors de portée d’une authentification purement logicielle sans biométrie/carte physique. Atténuation : détection informative de pointages multiples depuis la même IP en < 30 s (P1-F30) et vérification visuelle par l’enseignant grâce au compteur en direct (`PresenceCounter`).
- **Capture et retransmission temps réel (< 10 s)** : un étudiant présent qui filme l’écran en visioconférence directe permet théoriquement à un complice rapide de scanner dans la fenêtre de 20 s. Atténuation : fenêtre courte + compteur temps réel en classe.
- **Écoute passive sur le réseau Wi-Fi (absence de HTTPS)** : assumée par la contrainte réseau (voir `A9-reseau.md`), atténuée par l’isolation réseau et les jetons éphémères.
