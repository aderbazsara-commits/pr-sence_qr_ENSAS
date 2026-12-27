# A2 — Escalade de privilèges sur `users` : démonstration, correction et preuve

## 1. Contrôle volontairement trop large (état vulnérable analysé)
Si la collection `users` autorise la mise à jour par le propriétaire sans verrouillage des champs (`updateRule: "id = @request.auth.id"` sans hook de filtrage des champs), un étudiant authentifié peut envoyer directement à l’API REST PocketBase :

```http
PATCH /api/collections/users/records/<son_id>
Authorization: <token_etudiant>
Content-Type: application/json

{ "role": "administrateur", "groupeId": "" }
```

## 2. Démonstration de l’attaque (sans le hook de protection)
1. L’interface Vue masque la liste déroulante de rôle à l’étudiant (`UsersView.vue` est réservé à l’admin).
2. Mais sans contrôle serveur sur les champs modifiés, un simple appel `fetch` ou `pb.collection('users').update(id, { role: 'administrateur' })` transforme l’étudiant en administrateur dès la requête suivante.

## 3. Correction implémentée dans le projet
1. **Règles PocketBase** (`pb_migrations/1700000001_init_schema.js`) :
   - `createRule` et `deleteRule` sur `users` réservés à `@request.auth.role = 'administrateur' && @request.auth.actif = true`.
   - `listRule` et `viewRule` limités à l’administrateur ou à `id = @request.auth.id`.
2. **Hook serveur strict** (`pb_hooks/audit.pb.js`, `onRecordUpdateRequest('users')`) :
   - Pour tout appelant non-administrateur (hors superutilisateur), vérifie `e.auth.id === e.record.id`.
   - Compare chaque champ sensible à `e.record.original()` et **rejette par `403 ForbiddenError`** toute tentative de modification de `role`, `groupeId`, `actif`, `nom` ou `email`.
   - Bloque également le passage de `mustChangePassword` à `false` sans changement réel de mot de passe (≥ 10 caractères).

## 4. Preuve automatisée de l’échec de l’attaque
Dans `tests/access/01-auth-roles.test.js` (cas **12**) :
- `cEtu.collection('users').update(etu1.id, { role: 'administrateur' })` → rejeté (`403`) ;
- `cEtu.collection('users').update(etu1.id, { groupeId: '' })` → rejeté (`403`) ;
- `cEtu.collection('users').update(etu1.id, { nom: 'Pirate' })` → rejeté (`403`) ;
- seul un changement de mot de passe personnel (`oldPassword`, `password`, `passwordConfirm`) réussit ;
- seule l’administration peut modifier `role`, et chaque changement est enregistré dans `audit_logs`.
