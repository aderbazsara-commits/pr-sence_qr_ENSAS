<div align="center">

<img src="public/logo-uca-ensa.png" alt="Université Cadi Ayyad · ENSA Safi" width="460" />

# PrésenceQR : ENSA Safi

**Fini l’appel papier — la plateforme locale de gestion des présences par QR code dynamique, 100 % sur le Wi-Fi de l’école, sans Internet.**

![Vue.js 3](https://img.shields.io/badge/Vue.js_3-0f2a5c?style=flat-square&logo=vuedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-1e5b94?style=flat-square&logo=vite&logoColor=white)
![PocketBase](https://img.shields.io/badge/PocketBase-0f2a5c?style=flat-square&logo=pocketbase&logoColor=white)
![IA locale](https://img.shields.io/badge/IA_locale-1_234_octets-1f6e4a?style=flat-square)
![Mode](https://img.shields.io/badge/Réseau-100%25_Local-a6322c?style=flat-square)

<br />

## 🎬 Démonstration vidéo complète *(1 min 20 · Full HD 1080p · voix off)*

[![Regarder la vidéo](https://img.shields.io/badge/%E2%96%B6_Regarder_la_vid%C3%A9o-1e5b94?style=for-the-badge)](https://github.com/aderbazsara-commits/pr-sence_qr_ENSAS/blob/main/VIDEO_PRESENCE_QR.mp4)
[![Télécharger MP4](https://img.shields.io/badge/%E2%AC%87_T%C3%A9l%C3%A9charger_MP4_(28_Mo)-1f6e4a?style=for-the-badge)](https://raw.githubusercontent.com/aderbazsara-commits/pr-sence_qr_ENSAS/main/VIDEO_PRESENCE_QR.mp4)

<br />

<a href="https://github.com/aderbazsara-commits/pr-sence_qr_ENSAS/blob/main/VIDEO_PRESENCE_QR.mp4">
  <img src="VIDEO_PRESENCE_QR_PREVIEW.gif" alt="Aperçu animé de la vidéo PrésenceQR" width="820" />
</a>

*Cliquez sur l’aperçu animé ou sur le bouton vert pour télécharger la vidéo complète (**`VIDEO_PRESENCE_QR.mp4`**, audio inclus).*

<br />

| Groupes | Étudiants | Enseignants | Modules | IA locale |
| :---: | :---: | :---: | :---: | :---: |
| **11** | **507** | **27** | **115** | **1 234 octets** |

</div>

---

## Rôle du projet
Application web locale pour faire l’appel par **QR code** sur le réseau de l’école, sans Internet (Vue.js 3 + Vite + PocketBase).

- **Étudiant** : pointe sa présence (QR code ou code court), consulte son suivi **`ABI / ABJ`** sur l’accueil et dans son historique, et dépose des justificatifs d’absence.
- **Enseignant** : crée et pilote ses séances, projette le QR code, suit les présences en direct, traite les justificatifs et consulte le tableau de bord ainsi que les alertes d’assiduité (modèle IA local).
- **Administrateur** : gère les utilisateurs (enseignants avec leurs modules/groupes, étudiants, onglet **Appareils**), l’import CSV avec prévisualisation, le référentiel (filières, groupes, modules) et le journal d’audit.
- **Module IA** : modèle léger entraîné localement signalant les étudiants à risque d’absentéisme.

## Installation et lancement

### Prérequis
- **Node.js 20+**
- Exécutable **PocketBase** dans `bin/` (`bin/pocketbase.exe` sous Windows)

### 1. Installer les dépendances et compiler l’interface
```powershell
npm install
npm run build
```

### 2. Configurer `.env`
Vérifiez que `.env` contient au minimum :
```env
PB_PORT=8090
PB_HOST=0.0.0.0
PB_URL=http://127.0.0.1:8090
PB_SUPERUSER_EMAIL=<email-exploitant>
PB_SUPERUSER_PASSWORD=<mot-de-passe-exploitant>
SEED_DEMO_PASSWORD=<mot-de-passe-de-demo>
PRESENCEQR_TOKEN_SECRET=<cle-aleatoire-longue>
```
*(Ne committez jamais le fichier `.env` ni vos secrets dans Git.)*

### 3. Lancer l’application (2 terminaux)
**Terminal 1** (serveur PocketBase + interface compilée dans `pb_public/`) :
```powershell
npm run pb:serve
```

**Terminal 2** (génération des données du département, uniquement au premier démarrage ou sur une base vide) :
```powershell
npm run seed:departement
```

### 4. Accéder à l’application
- Interface web : `http://127.0.0.1:8090` (depuis un téléphone sur le même Wi-Fi : `http://<IP_DU_PC>:8090`)
- Console PocketBase (exploitant uniquement) : `http://127.0.0.1:8090/_/`

## Comptes de démonstration
- Tous les comptes générés par `npm run seed:departement` utilisent le domaine **`@uca.ac.ma`** (étudiants, enseignants et administrateur) et le mot de passe défini par `SEED_DEMO_PASSWORD` dans `.env`.
- En utilisation réelle (import CSV ou réinitialisation par l’administrateur), chaque compte reçoit un mot de passe provisoire unique à changer à la première connexion.

## Tests
```powershell
npm run test:unit     # Tests unitaires (Vitest)
npm run test:access   # Tests des contrôles d’accès serveur
npm test              # Exécute les deux suites
```

## Structure du projet
- `src/` : interface Vue.js 3 (page de connexion ENSA Safi, thèmes, vues étudiant/enseignant/admin)
- `public/img/` : assets visuels locaux (`ecole.jpg`, `logo-uca-ensa.png`, `logo-ensa.png`)
- `pb_hooks/` : logique métier serveur, contrôles d’accès, exports et inférence IA
- `pb_migrations/` : schéma SQLite versionné
- `pb_public/` : build de production servi par PocketBase (généré par `npm run build`)
- `scripts/` : scripts de démarrage, d’import et d’entraînement du modèle IA
- `ml/` : jeux de données synthétiques et fichiers du modèle IA local
- `docs/` : dossiers de justification, scénarios de recette et rapports
- `tests/` : tests unitaires et tests d’accès automatisés
