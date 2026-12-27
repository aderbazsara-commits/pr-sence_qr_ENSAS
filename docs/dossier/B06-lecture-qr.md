# B06 — Lecture du QR code par appareils photo natifs (HTTP + IP)

## 1. Protocole de test sur réseau local
Pour valider la lecture réelle sur les terminaux des étudiants (`http://<IP_LOCALE>:8090/p/<id>?j=<jeton>`), la procédure suivante doit être jouée sur le Wi-Fi de l’école avec au moins **3 téléphones / applications photo** distincts :

| Terminal / Application | Système | Comportement attendu sur URL `http://<IP>:8090/p/...` | Observations à consigner lors de la soutenance / recette physique |
|---|---|---|---|
| **Appareil 1 — Android (Appareil photo natif / Google Lens)** | Android ≥ 12 | Détecte l’URL `http://...`, affiche la bannière cliquable, ouvre Chrome sur `/p/:id?j=...` sans bloquer HTTP | *À compléter sur matériel physique sur le Wi-Fi local (RC-07 / RC-41)* |
| **Appareil 2 — iPhone (Appareil photo natif iOS)** | iOS ≥ 16 | Détecte le QR, affiche le lien jaune Safari en HTTP local (sans erreur ATS car navigation navigateur), ouvre `/p/:id?j=...` | *À compléter sur matériel physique sur le Wi-Fi local (RC-07 / RC-41)* |
| **Appareil 3 — Lecteur QR tiers / Android constructeur (Xiaomi/Samsung)** | Android | Détecte l’URL et bascule vers le navigateur par défaut ; certains lecteurs intégrés nécessitent de confirmer l’ouverture d’un lien HTTP non chiffré | *À compléter sur matériel physique sur le Wi-Fi local (RC-07 / RC-41)* |

## 2. Points vérifiés dès la phase logicielle
- **Fallback SPA** : testé par requête HTTP directe sur `/p/abc123` → `200 OK` renvoyant `index.html`.
- **Aucune API bloquée en HTTP** : l’application n’utilise ni caméra web (`getUserMedia`), ni `crypto.subtle`, ni service worker, ce qui garantit le fonctionnement complet dans Safari iOS et Chrome Android en HTTP pur sur adresse IP.
- **Alternative sans appareil photo** : le code court (`ABC-234`) affiché sous le QR permet le pointage immédiat depuis la page d’accueil.
