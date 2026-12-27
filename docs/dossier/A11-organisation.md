# A11 — Organisation, décisions difficiles et backlog

## 1. Découpage en lots et organisation
Le développement a été structuré en lots incrémentaux validés systématiquement par `npm run lint`, `npm run build` et `npm test` :
1. **Socle technique** : Vite + Vue 3 + Pinia + Vue Router + ESLint + PocketBase v0.25.9.
2. **Logique pure (`src/logic/`)** : jetons HMAC-SHA256 pur JS, codes courts, règles de présence, statistiques et analyseur CSV testés unitairement avant toute interface.
3. **Schéma & sécurité serveur (`pb_migrations/`, `pb_hooks/`)** : règles d’accès, hooks métier, rate-limiting, audit append-only, exports PDF/CSV.
4. **Interfaces par rôle** : authentification/profil, pointage étudiant (≤ 3 écrans), projection/suivi enseignant, administration.
5. **Qualification & documentation** : suite complète de tests sur instance jetable, test de charge, dossier technique et fiches de recette.

## 2. Trois décisions structurantes difficiles
1. **HMAC-SHA256 en pur JS sans `crypto.subtle`** : en HTTP sur IP locale, `window.crypto.subtle` est indisponible dans les navigateurs modernes (API réservée aux contextes sécurisés). Implémenter SHA-256/HMAC en JS pur dans `src/logic/token.js` et `pb_hooks/shared.js` garantit un comportement identique côté serveur PocketBase Goja, côté Node/Vitest et sans dépendance native.
2. **Génération PDF via `pdfkit` orchestré par hook serveur (`pb_hooks/exports.pb.js` → `scripts/render_pdf.mjs`)** : le moteur Goja embarqué par PocketBase ne supporte pas les flux Node (`fs`, `zlib`) de `pdfkit`. L’invocation contrôlée via `$os.cmd('node', ...)` avec fichiers temporaires nettoyés et police `DejaVuSans.ttf` embarquée permet d’exécuter `pdfkit` côté serveur tout en conservant le contrôle d’accès PocketBase.
3. **Verrouillage strict de `users` (`admin || id = @request.auth.id`) combiné aux vues agrégées enseignant** : plutôt que d’ouvrir la lecture globale de `users` aux enseignants, les routes `/seance/:id/feuille`, `/module/:id/bilan` et `/justifications` renvoient uniquement la liste nominative des étudiants du groupe concerné après vérification stricte de rattachement/propriété.

## 3. Backlog
- **Réalisé** : toutes les exigences M et S, plus les bonus C retenus (P1-F21 récurrence, P1-F30 anomalies IP, P1-F31 notifications SSE, P1-F32 export CSV, P1-F35 PDF bilan module), et la couture d’extension IA (`pb_hooks/ia.pb.js`, `<slot name="risques">`, `docs/INTEGRATION_IA.md`).
- **Hors périmètre de cette phase (traité séparément)** : module IA (`ml/`, descripteurs, prédiction) et scripts d’exploitation système (`backup.sh`, `restore.sh`, `systemd`).
- **Écarté avec justification** : P1-F29 (blocage strict par IP contournable par partage de connexion) et P1-F33 (pièces jointes médicales = sur-collecte de données sensibles).
