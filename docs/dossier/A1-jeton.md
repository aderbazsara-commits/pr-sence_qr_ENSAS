# A1 — Parade contre le partage de QR code (photo envoyée à un absent)

## 1. Menace analysée
Un étudiant présent en salle photographie le QR code projeté et l’envoie par messagerie instantanée à un camarade absent pour que celui-ci pointe à distance.

## 2. Comparaison de 4 parades

| Parade | Efficacité | Contraintes d’environnement (HTTP local sans Internet) | Retenue ? |
|---|---|---|---|
| **1. Jeton signé HMAC-SHA256 à fenêtre courte (20 s) renouvelé toutes les 10 s + vérification serveur à l’écriture** | Très bonne : réduit la fenêtre d’exploitation (capture + envoi + connexion + validation) à quelques secondes | Aucune dépendance externe, 100 % compatible HTTP et horloge serveur unique | **Oui (retenue)** |
| **2. Géolocalisation navigateur (`navigator.geolocation`)** | Contournable par spoofing GPS et inutilisable | **Interdite** : API réservée aux contextes sécurisés (HTTPS), indisponible en HTTP sur IP | Non |
| **3. Filtrage strict par adresse IP / sous-réseau** | Faible en Wi-Fi campus (NAT unique, partage de connexion 4G) | Risque de faux positifs/négatifs ; retenu uniquement comme **alerte informative** non bloquante (P1-F30) | Non (alerte P1-F30 uniquement) |
| **4. QR code statique par séance** | Nulle contre le partage différé pendant toute la séance | Simple mais vulnérable | Non |

## 3. Solution implémentée
1. **Génération serveur** (`pb_hooks/seances.pb.js` + `pb_hooks/shared.js`) :
   - À l’ouverture, puis à chaque appel de `GET /api/presenceqr/seance/:id/etat` si l’expiration est à ≤ 10 s, le serveur génère un jeton `expireBase36.hmacSha256(seanceId:expireBase36)` valide **20 secondes**.
   - `SessionLiveView.vue` interroge `/etat` toutes les 5 s ; le QR projeté change donc toutes les **10 s** avec chevauchement de 10 s pour éviter qu’un étudiant en train de scanner soit rejeté.
2. **Contrôle serveur à l’écriture** (`POST /api/presenceqr/pointer`) :
   - Vérification cryptographique du jeton et de sa date d’expiration côté serveur (`verifierJeton`).
   - Tout jeton expiré (`JETON_EXPIRE`) ou falsifié (`JETON_INVALIDE`) est rejeté (`400`).
3. **Deuxième surface d’attaque : le code court (`ABC-234`)** :
   - Le code court est stocké dans `seances.codeCourt` avec `hidden: true` : aucun étudiant ne peut le lire via l’API PocketBase.
   - L’endpoint `GET /api/presenceqr/code-court/:code` est limité à **10 essais / minute / IP** (`429 TROP_DE_TENTATIVES`) et vérifie le groupe de l’étudiant.

## 4. Preuve automatisée d’invisibilité du jeton
Le test `tests/access/02-seances-presences.test.js` (cas **10**) vérifie contre une instance PocketBase réelle que pour un étudiant authentifié :
- `pb.collection('seances').getList(...)` renvoie `jeton === undefined` et `codeCourt === undefined` ;
- `pb.collection('seances').getOne(id)` renvoie `jeton === undefined` et `codeCourt === undefined` ;
- l’abonnement temps réel SSE `pb.collection('seances').subscribe('*', ...)` déclenché lors d’une rotation serveur ne contient jamais `jeton` ni `codeCourt`.
