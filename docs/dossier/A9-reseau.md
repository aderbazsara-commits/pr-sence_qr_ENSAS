# A9 — Exploitation sans HTTPS, contraintes réseau et résilience

## 1. Contexte et absence de HTTPS
L’application fonctionne sur le réseau Wi-Fi interne de l’ENSA Safi en **HTTP sur adresse IP** (`http://<IP>:8090`), sans accès Internet ni autorité de certification publique.

### Alternative nommée
Déployer un reverse proxy local (Caddy ou Nginx) avec une **autorité de certification interne (PKI établissement)** installée sur tous les terminaux, ou utiliser le TLS interne si un nom de domaine local et une CA privée sont gérés par la DSI. Faute de maîtrise des certificats sur les téléphones personnels des étudiants (BYOD), le service reste en HTTP sur le réseau local isolé.

### Comparaison de mesures de protection sur réseau local (avec sources officielles)
1. **Isolation réseau (VLAN dédié / pare-feu local n’exposant le port `8090` qu’au sous-réseau Wi-Fi pédagogique)** : empêche toute interception ou attaque depuis l’extérieur ou d’autres segments ; documenté dans les recommandations de déploiement PocketBase (« Going to production » — [pocketbase.io/docs/going-to-production](https://pocketbase.io/docs/going-to-production/)).
2. **Durcissement HTTP applicatif & politique de mots de passe** : même sans TLS, le serveur applique une limitation de débit stricte (S16), un hachage bcrypt des mots de passe côté serveur (`PocketBase Auth`), des jetons QR HMAC à fenêtre de 20 s (S08), et l’interdiction stricte des API navigateur réservées aux contextes sécurisés (MDN Web Docs — [Secure Contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_contexts) : `crypto.subtle`, `navigator.geolocation`, `ServiceWorker`, `MediaDevices.getUserMedia`).

## 2. Maturité de PocketBase
PocketBase est en version **0.25.9** (pré-1.0). Ses avantages pour ce projet sont un binaire unique embarquant SQLite (mode WAL), SSE natif, migrations JS versionnées et hooks JS. En contrepartie, avant la v1.0, les montées de version nécessitent de vérifier les notes de version et de tester les migrations sur une copie de `pb_data/`.

## 3. Scénarios de défaillance et réponses
- **Adresse IP du serveur qui change** : aucune URL n’est figée dans le bundle (`src/lib/pb.js` et `src/lib/qr.js` utilisent `window.location.origin`). Il suffit que l’enseignant ouvre la nouvelle IP dans son navigateur pour que les QR codes générés encodent immédiatement la nouvelle adresse.
- **Serveur arrêté en cours de séance** : SQLite WAL garantit la cohérence des écritures validées ; au redémarrage, les données sont intactes et le cron `presenceqr_auto_close` clôture les séances dont le délai de grâce a expiré pendant l’arrêt.
- **Superutilisateur compromis** : les comptes superutilisateurs ne sont jamais utilisés par le client Web ni stockés dans `src/` ou `pb_public/` (vérifié par `03-bundle-hygiene.test.js`). En cas de compromission, l’exploitant révoque/modifie le superutilisateur directement via la CLI serveur (`pocketbase superuser upsert` / `delete`) et change la variable d’environnement `PRESENCEQR_TOKEN_SECRET`.
