# A7 — Synthèse : Interface utilisateur vs Code client vs Contrôles serveur

| Couche | Rôle exact | Ce qu’elle garantit | Ce qu’elle ne garantit **jamais** |
|---|---|---|---|
| **Interface Vue.js 3** (`src/views/*`, `AppNav.vue`) | Ergonomie, guidage, affichage conditionnel par rôle | Masque les boutons non pertinents, valide les formulaires avant envoi, gère les redirections (`?redirect=`, `mustChangePassword`) | N’empêche aucun appel HTTP direct via `curl`, console navigateur ou script |
| **Code client** (`src/router/`, `src/logic/`, `src/lib/`) | Guards de navigation, formatage, pré-validation CSV, rendu QR SVG | Évite les allers-retours inutiles, assure le retour après connexion (`/p/:id?j=...`) | Ne garantit ni l’heure exacte (horloge appareil falsifiable), ni le contrôle d’accès |
| **Serveur PocketBase** (`pb_migrations/` + `pb_hooks/*.pb.js`) | **Source unique d’autorité et de vérité** | Authentification (`actif = true`), autorisations sur CRUD + routes + SSE, heure serveur, signature et expiration des jetons, unicité SQLite, limitation de débit, audit en ajout seul | — (dernière ligne de défense, vérifiée par `npm run test:access`) |

**Règle d’architecture appliquée dans PrésenceQR :** toute règle métier critique (droits, appartenance au groupe, plage horaire, grâce, statut `present`/`retard`, unicité, audit) est **recalculée et vérifiée côté serveur** indépendamment de l’interface.
