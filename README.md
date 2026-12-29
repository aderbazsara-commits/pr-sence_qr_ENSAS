# PrésenceQR : ENSA Safi

## 🎬 Démonstration vidéo complète

[![Regarder la vidéo](https://img.shields.io/badge/%E2%96%B6_Regarder_la_vid%C3%A9o-1e5b94?style=for-the-badge)](https://github.com/aderbazsara-commits/pr-sence_qr_ENSAS/blob/main/VIDEO_PRESENCE_QR.mp4)
[![Télécharger MP4](https://img.shields.io/badge/%E2%AC%87_T%C3%A9l%C3%A9charger_MP4_(28_Mo)-1f6e4a?style=for-the-badge)](https://raw.githubusercontent.com/aderbazsara-commits/pr-sence_qr_ENSAS/blob/main/VIDEO_PRESENCE_QR.mp4)

[![Voir la vidéo PrésenceQR](VIDEO_PRESENCE_QR_PREVIEW.gif)](https://github.com/aderbazsara-commits/pr-sence_qr_ENSAS/blob/main/VIDEO_PRESENCE_QR.mp4)

> **Cliquez sur l’aperçu animé ou sur le bouton vert ci-dessus pour télécharger la vidéo complète (`VIDEO_PRESENCE_QR.mp4`, 1080p, audio inclus).**

## Rôle du projet
<img width="1436" height="704" alt="image" src="https://github.com/user-attachments/assets/17db24af-7048-4177-ab30-224931b1ef80" />

Application web locale pour faire l’appel par **QR code** sur le réseau de l’école, sans Internet (Vue.js 3 + Vite + PocketBase).

- **Étudiant** : pointe sa présence (QR code ou code court) avec une photo, consulte son suivi **`ABI / ABJ`** sur l’accueil et dans son historique, et dépose des justificatifs d’absence **dans les 3 jours** à partir du début de la séance.
- **Enseignant** : crée et pilote ses séances, projette le QR code, suit les présences en direct, consulte la galerie des photos, traite les justificatifs et consulte le tableau de bord ainsi que les alertes d’assiduité (modèle IA local).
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
**Terminal 1** (serveur PocketBase + proxy HTTPS + interface compilée dans `pb_public/`) :
```powershell
npm run pb:serve
```

**Terminal 2** (génération des données du département, uniquement au premier démarrage ou sur une base vide) :
```powershell
.\bin\pocketbase.exe superuser upsert <email-exploitant> <mot-de-passe-exploitant> --dir=pb_data
npm run seed:departement
node scripts/mots-de-passe.mjs
```

### 4. Accéder à l’application
| Depuis | Adresse |
|---|---|
| Le PC serveur | `http://localhost:8090` |
| Un téléphone (même Wi-Fi) | `http://<IP_DU_PC>:8090` |
| Un autre PC (même Wi-Fi) | `https://<IP_DU_PC>:8443` |
| Console PocketBase (exploitant) | `http://localhost:8090/_/` |

Les adresses « Accès mobile » et « Accès par PC » sont affichées sous le QR code. Sur un autre PC, accepter l’avertissement de certificat au premier accès et autoriser la caméra. Le pare-feu doit autoriser les ports 8090 et 8443.

## Comptes de démonstration
Après `node scripts/mots-de-passe.mjs`, le mot de passe de chaque compte est **nom@2027** (partie de l’e-mail après le point, sans chiffre).

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `m.madiafi@uca.ac.ma` | `madiafi@2027` |
| Enseignant | `a.bentajer@uca.ac.ma` | `bentajer@2027` |
| Enseignant | `o.chahbouni@uca.ac.ma` | `chahbouni@2027` |
| Étudiant GI-2A | `t.guessous@uca.ac.ma` | `guessous@2027` |
| Étudiant GIIA | `y.rahmouni@uca.ac.ma` | `rahmouni@2027` |

Ces mots de passe sont **réservés à la démonstration** (faciles à deviner). En utilisation réelle (import CSV ou réinitialisation par l’administrateur), chaque compte reçoit un mot de passe provisoire unique à changer à la première connexion.

## Scénario de test
1. **Enseignant** (`a.bentajer`) : « Mes séances », créer une séance d’Internet des Objets pour **GI-2A** et l’ouvrir.
2. **Étudiant** (`t.guessous`, téléphone) : scanner le QR code, se connecter, prendre la photo, confirmer. Si le QR code a expiré, le scanner à nouveau.
3. **Enseignant** : vérifier la présence en direct et la « Galerie des photos ».
4. **Pointage manuel** : « Marquer présent » sur la feuille (photo et motif demandés).
5. **Justificatif** : après clôture, un étudiant absent le dépose dans « Mon historique » (PDF, 2 Mo maximum, dans les 3 jours).

## Anti-fraude et limites
- QR code renouvelé, expiré après 20 secondes ; compte lié à l’appareil de l’étudiant.
- Photo obligatoire, visible seulement par l’étudiant, l’enseignant de la séance et l’administration.
- Pas de reconnaissance faciale : l’enseignant compare lui-même.
- Sur téléphone, l’appareil photo natif est utilisé et les images anciennes sont refusées, sans garantie absolue.

## Problèmes fréquents
- **Page inaccessible** : même Wi-Fi, pare-feu, antivirus (Avast a bloqué des tests).
- **« Appareil non reconnu »** : l’administrateur réinitialise l’appareil.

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
- `scripts/` : scripts de démarrage, HTTPS local, import, mots de passe et entraînement du modèle IA
- `ml/` : jeux de données synthétiques et fichiers du modèle IA local
- `docs/` : dossiers de justification, scénarios de recette et rapports
- `tests/` : tests unitaires et tests d’accès automatisés
