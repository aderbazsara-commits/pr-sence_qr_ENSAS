# A3 — Tenue en charge au moment du pointage (40 et 120 étudiants simultanés)

## 1. Scénario et outil de mesure
Lors de l’ouverture d’une séance en amphithéâtre ou en TD, 40 à 120 étudiants scannent le QR code presque simultanément.
Le script `scripts/loadtest.mjs` lance une instance PocketBase jetable, pré-authentifie `N` étudiants du groupe et exécute `N` requêtes `POST /api/presenceqr/pointer` **en parallèle** (`Promise.all`) avec un jeton valide.

Commande exécutée :
```bash
node scripts/loadtest.mjs
```

## 2. Mesures observées

| Vague | Requêtes réussies (`HTTP 201`) | Échecs / Conflits | Durée totale de la vague | Latence médiane (`p50`) | `p95` | `max` |
|---|---|---|---|---|---|---|
| **40 étudiants** | **40 / 40** | `0` (`[]`) | **188,6 ms** | **172,0 ms** | **184,7 ms** | **186,0 ms** |
| **120 étudiants** | **120 / 120** | `0` (`[]`) | **382,5 ms** | **360,9 ms** | **378,4 ms** | **381,2 ms** |

## 3. Conclusion sur le modèle de données et SQLite
1. **Concurrence d’écriture** : PocketBase active SQLite en mode **WAL** (*Write-Ahead Logging*) avec sérialisation propre des écritures. Pour 120 écritures concurrentes sur `presences`, aucune erreur `SQLITE_BUSY` n’apparaît et toutes les requêtes aboutissent en moins de 400 ms.
2. **Coût de l’index unique `(seance, etudiant)`** : l’index unique `idx_presences_seance_etudiant` garantit l’unicité au niveau moteur SQLite même en cas de double clic ou requêtes parallèles d’un même étudiant (traité en `409 DEJA_POINTE`), sans dégradation de performance à l’échelle d’une école.
3. **Coût du contrôle d’anomalie IP (P1-F30)** : filtré par `seance` et `arrivee >= now - 30s`, rapide sur le volume d’une séance (< 200 lignes).
