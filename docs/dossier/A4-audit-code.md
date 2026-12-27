# A4 — Audit d’un extrait de code généré sans garde-fou

## 1. Extrait type audité (anti-modèle du cahier des charges)
Un premier prototype naïf généré pour le pointage comporte les caractéristiques suivantes :
- Connexion d’un compte administrateur depuis le front-end pour contourner les règles d’accès ;
- Envoi de `arrivee: new Date().toISOString()` et `statut: 'present'` calculés par le navigateur de l’étudiant ;
- Règle PocketBase `createRule: "@request.auth.id != ''"` (« tout utilisateur connecté ») sur `presences` ;
- Pas de vérification que `etudiant === @request.auth.id`, que l’étudiant appartient au groupe de la séance, ni d’index unique `(seance, etudiant)`.

## 2. Défauts de sécurité identifiés (6 défauts majeurs)
1. **Identifiants administrateur exposés dans le bundle client** : n’importe qui inspectant le JS compilé obtient un accès total à la base (S14).
2. **Horloge du téléphone falsifiable** : en avançant ou reculant l’heure de son téléphone, l’étudiant modifie son heure d’arrivée et évite le statut `retard` ou contourne la fin de séance (S03).
3. **Règle « tout utilisateur connecté » sur `presences`** : permet de créer une présence sur une séance close ou planifiée, ou sans jeton QR valide (S01, S08).
4. **Usurpation d’identité** : l’étudiant peut envoyer `etudiant: "<id_camarade>"` et pointer à la place d’un absent (S02).
5. **Absence de contrôle d’appartenance au groupe** : un étudiant de `GI2-G2` peut pointer sur une séance de `GI2-G1` (S02).
6. **Absence de contrainte d’unicité** : un étudiant peut enregistrer plusieurs présences sur la même séance (S02).

## 3. Démonstration des attaques sur l’instance
Nos tests automatisés dans `tests/access/02-seances-presences.test.js` prouvent que dans la version du projet, ces attaques échouent systématiquement :
- **Défauts 2 & 4 démontrés (cas #4 et #5)** : l’envoi d’une requête directe `POST /api/collections/presences/records` est bloqué par `createRule: null` (`403`), et l’envoi de `{ arrivee: '2020-01-01T00:00:00.000Z', statut: 'retard', etudiant: etu2.id }` à `/api/presenceqr/pointer` est totalement **ignoré** par le serveur : la présence créée porte `etudiant = etu1.id`, `statut = 'present'` et l’horodatage réel du serveur.
- **Défaut 5 démontré (cas #9)** : un étudiant d’un autre groupe reçoit `403 MAUVAIS_GROUPE`.
- **Défaut 6 démontré (cas #7)** : un second pointage renvoie `409 DEJA_POINTE` (contrôle applicatif + index unique SQLite `idx_presences_seance_etudiant`).

## 4. Version corrigée
La version corrigée est celle intégrée dans `pb_migrations/1700000001_init_schema.js` et `pb_hooks/presences.pb.js` : aucun secret côté client, `createRule: null` sur `presences`, route unique `/api/presenceqr/pointer` calculant l’heure et le statut côté serveur et vérifiant jeton, groupe, plage et unicité.
