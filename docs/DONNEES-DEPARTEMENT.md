# Jeu de données « Département Informatique »

Généré par `npm run seed:departement` (voir `scripts/seed-departement.mjs` et `scripts/data/departement-informatique.mjs`).

- **Enseignants** : noms issus de la liste publique du département. Adresses dérivées par la règle
  *initiale du prénom + "." + nom (minuscules, sans accents/espaces/tirets) + @uca.ac.ma*
  (ex. BENTAJER Ahmed -> a.bentajer@uca.ac.ma). Ces adresses ne sont **pas vérifiées**.
- **Filières et modules** : noms et programmes issus des brochures officielles de l'ENSA Safi (`gate.pdf`, `gtr.pdf`,
  `info.pdf`) : 3 années, semestres S1 à S6 (S6 = Projet de fin d'études). Fichier : `scripts/data/departement-informatique.mjs`.
  Codes des modules : `<FILIÈRE><année>-S<semestre>-M<n°>` (ex. `GTR2-S3-M4`, `IDIA2-S4-M1`).
  Pour la filière Génie Informatique et Intelligence Artificielle :
  - 1re année : promotion unique sans option (groupe `GIIA`).
  - 2e et 3e années : options `GI` (`GI-2A`, `GI-3A`) et `IDIA` (`IDIA-2A`, `IDIA-3A`).
- **Affectations enseignant -> module -> groupes** : fictives (choisies d'après la spécialité), avec affectation explicite des groupes enseignés. Les PFE n'ont pas d'enseignant.
- **Chef du département** : compte `administrateur` (hypothèse).
- **Filières** : Génie Informatique et Intelligence Artificielle (`GIIA`, `GI-2A`, `IDIA-2A`, `GI-3A`, `IDIA-3A`), GTR (`GTR-1A`..`GTR-3A`),
  GATE (`GATE-1A`..`GATE-3A`).
- **Groupes** : un groupe par promotion/option (`GIIA`, `GI-2A`, `IDIA-2A`, `GI-3A`, `IDIA-3A`, `GTR-1A`..`GTR-3A`, `GATE-1A`..`GATE-3A`), 40 à 50 étudiants.
- **Étudiants** : 100 % fictifs (noms tirés au hasard, adresses `initiale.nom@uca.ac.ma` (comme les enseignants ; numéro en cas d’homonymie)). Aucune donnée réelle.
- **Mot de passe de démonstration** commun à tous les comptes : réservé à un usage local.
