// Données du département Informatique (enseignants : liste publique du département ; AFFECTATIONS aux modules : fictives).
// Étudiants : 100 % fictifs (générés dans seed-departement.mjs).

export function sansAccents(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// Règle des adresses académiques : 1re lettre du prénom + "." + nom (minuscules, sans accents/espaces/tirets) + @uca.ac.ma
// Exemple : BENTAJER Ahmed -> a.bentajer@uca.ac.ma
export function emailAcademique(prenom, nom) {
  const p = sansAccents(prenom).toLowerCase().replace(/[^a-z]/g, '')
  const n = sansAccents(nom).toLowerCase().replace(/[^a-z]/g, '')
  return `${p[0]}.${n}@uca.ac.ma`
}

// Étudiants : même format que les enseignants (initiale du prénom + "." + nom). Domaine modifiable ici.
export const DOMAINE_ETUDIANT = 'uca.ac.ma'

// `pris` = ensemble des adresses déjà utilisées (mis à jour). En cas d'homonymie : a.alaoui, a.alaoui2, a.alaoui3...
export function emailEtudiant(prenom, nom, pris) {
  const p = sansAccents(prenom).toLowerCase().replace(/[^a-z]/g, '')
  const n = sansAccents(nom).toLowerCase().replace(/[^a-z]/g, '')
  const base = `${p[0]}.${n}`
  let email = `${base}@${DOMAINE_ETUDIANT}`
  for (let i = 2; pris.has(email); i++) email = `${base}${i}@${DOMAINE_ETUDIANT}`
  pris.add(email)
  return email
}

// Retire un éventuel suffixe « (démo 12) » d'un nom
export function nettoyerNom(nom) {
  return nom.replace(/\s*\((?:d[ée]mo)[^)]*\)\s*/gi, ' ').replace(/\s+/g, ' ').trim()
}

// "Fatima Zahra EL FASSI" -> { prenom: "Fatima Zahra", nom: "EL FASSI" } ; "Salma Alaoui" -> { prenom: "Salma", nom: "Alaoui" }
export function separerNom(complet) {
  const t = nettoyerNom(complet).split(' ')
  const i = t.findIndex((x) => x.length > 1 && x === x.toUpperCase())
  if (i > 0) return { prenom: t.slice(0, i).join(' '), nom: t.slice(i).join(' ') }
  return { prenom: t[0], nom: t.slice(1).join(' ') || t[0] }
}

// clé courte -> { nom, prenom, specialite, role }
export const ENSEIGNANTS = {
  lakhel: { nom: 'LAKHEL', prenom: 'El Hassan', specialite: 'Analyse et Probabilités' },
  elboustani: { nom: 'EL BOUSTANI', prenom: 'Abdelhakim', specialite: 'Informatique' },
  jraifi: { nom: 'JRAIFI', prenom: 'Abdellah', specialite: 'Modélisation & Informatique Scientifique' },
  echchadi: { nom: 'ECH-CHADI', prenom: 'Said', specialite: 'Électronique et Informatique appliquées aux neurosciences' },
  babalahcen: { nom: 'BABALAHCEN', prenom: 'Rajaa', specialite: 'Langue & littérature françaises (TEC)' },
  benlamkadem: { nom: 'BENLAMKADEM', prenom: 'Abdellatif', specialite: 'Physique - Automatique' },
  ouafik: { nom: 'OUAFIK', prenom: 'Youssef', specialite: 'Mathématiques appliquées et informatiques' },
  mestouri: { nom: 'MESTOURI', prenom: 'Hind', specialite: 'Acoustique' },
  baraka: { nom: 'BARAKA', prenom: 'Kamal', specialite: 'Électronique' },
  // Chef du département : compte administrateur (hypothèse, modifiable)
  madiafi: { nom: 'MADIAFI', prenom: 'Mohammed', specialite: 'Mathématiques informatique', role: 'administrateur' },
  ezzahar: { nom: 'EZZAHAR', prenom: 'Jamal', specialite: 'Physique' },
  dalli: { nom: 'DALLI', prenom: 'Anouar', specialite: 'Génie Électrique' },
  oujaoura: { nom: 'OUJAOURA', prenom: 'Mustapha', specialite: 'Informatique' },
  semlali: { nom: 'SEMLALI', prenom: 'Hayat', specialite: 'Génie électrique & télécommunications' },
  harzalla: { nom: 'HARZALLA', prenom: 'Driss', specialite: 'Algèbre' },
  chahbouni: { nom: 'CHAHBOUNI', prenom: 'Othman', specialite: 'Informatique' },
  habba: { nom: 'HABBA', prenom: 'Maryam', specialite: 'Informatique' },
  elallaoui: { nom: 'EL ALLAOUI', prenom: 'Abdelati', specialite: 'Mathématiques appliquées' },
  ouakarrouch: { nom: 'OUAKARROUCH', prenom: 'Mohamed', specialite: 'Énergétique-Thermique-Matériaux' },
  askour: { nom: 'ASKOUR', prenom: 'Omar', specialite: 'Mécanique & calcul des structures' },
  lifi: { nom: 'LIFI', prenom: 'Houda', specialite: 'Énergétique et matériaux' },
  salmi: { nom: 'SALMI', prenom: 'Houda', specialite: 'Génie mécanique : Management industriel' },
  zejjam: { nom: 'ZEJJAM', prenom: 'Manal', specialite: 'Informatique' },
  khouja: { nom: 'KHOUJA', prenom: 'Asmaa', specialite: 'Mathématiques Appliquées' },
  bentajer: { nom: 'BENTAJER', prenom: 'Ahmed', specialite: 'Informatique Réseaux & Sécurité des Systèmes' },
  sounni: { nom: 'SOUNNI', prenom: 'Hind', specialite: 'Informatique Réseaux & Sécurité' },
  alkir: { nom: 'ALKIR', prenom: 'Farid', specialite: 'Analyse fonctionnelle' },
  bendaida: { nom: 'BENDAIDA', prenom: 'Fatiha', specialite: 'Informatique et Mathématiques appliquées' },
}

export const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'
export const OPTIONS_GIIA = {
  GI: 'Génie Informatique',
  IDIA: 'Ingénierie des Données et Intelligence Artificielle',
}

// Trois filières du cycle ingénieur :
// - Génie Informatique et Intelligence Artificielle : 1re année tronc commun (groupe GIIA sans option),
//   2e et 3e années avec options GI (GI-2A, GI-3A) et IDIA (IDIA-2A, IDIA-3A).
// - GTR et GATE : 1re, 2e et 3e années sans option.
// Les AFFECTATIONS d'enseignants sont fictives (choisies d'après la spécialité) ; null = pas d'enseignant (ex. PFE).
export const FILIERES = [
  {
    code: 'GI',
    nom: FILIERE_GIIA,
    coordinateur: 'jraifi',
    groupes: [
      { nom: 'GIIA', annee: 1, option: '', ancienNom: 'GI-1A' },
      { nom: 'GI-2A', annee: 2, option: 'GI' },
      { nom: 'IDIA-2A', annee: 2, option: 'IDIA' },
      { nom: 'GI-3A', annee: 3, option: 'GI' },
      { nom: 'IDIA-3A', annee: 3, option: 'IDIA' },
    ],
    modules: {
      1: {
        S1: [
          ['Ingénierie Financière', 'elallaoui'],
          ['Mathématiques pour l’Ingénieur', 'harzalla'],
          ['Python pour la Data Science et le Machine Learning', 'bendaida'],
          ['Systèmes d’Information', 'elboustani'],
          ['Modélisation Stochastique', 'lakhel'],
          ['Systèmes de Gestion de Contenu', 'chahbouni'],
          ['LC 1', 'babalahcen'],
        ],
        S2: [
          ['Transition Écologique et Dynamiques Culturelles', 'lifi'],
          ['Techniques d’Optimisation Avancées', 'elallaoui'],
          ['Systèmes d’Exploitation et Environnements de Développement', 'oujaoura'],
          ['Modélisation UML', 'habba'],
          ['Architecture des Systèmes', 'oujaoura'],
          ['Machine Learning', 'bendaida'],
          ['LC 2', 'babalahcen'],
        ],
      },
      2: {
        S3: [
          ['Développement Backend en JS', 'elboustani'],
          ['Marketing et Développement Durable', 'salmi'],
          ['Bases de Données Avancées', 'habba'],
          ['Méthodes Heuristiques et Méta-Heuristiques', 'jraifi'],
          ['Projets Tutorés', 'chahbouni', '', ['GI-2A']],
          ['Analyse des Données', 'ouafik', '', ['IDIA-2A']],
          ['Programmation Java Avancée', 'zejjam'],
          ['Développement Web Dynamique', 'elboustani'],
          ['LC 3', 'babalahcen'],
        ],
        S4: [
          ['Traitement d’Image / Vision Artificielle', 'bendaida'],
          ['Internet des Objets', 'bentajer'],
          ['Cloud Computing et Virtualisation', 'habba'],
          ['Introduction à la Sécurité des Réseaux et Systèmes', 'sounni'],
          ['Management de Projet et Entrepreneuriat', 'salmi'],
          ['LC 4', 'babalahcen'],
          ['Gouvernance des Systèmes d’Information', 'chahbouni', 'GI'],
          ['Génie Logiciel', 'zejjam', 'GI'],
          ['Systèmes Intelligents Flous', 'jraifi', 'IDIA', null, 'GI2-S4-M9'],
        ],
      },
      3: {
        S5: [
          ['Intégration et Solutions Métiers', 'elboustani'],
          ['E-Management et Innovation / Innovation et Entrepreneuriat', 'salmi'],
          ['Sécurité des Systèmes d’Information et Technologie Blockchain', 'sounni'],
          ['Factory Management / Usine de Développement Logiciel', 'chahbouni'],
          ['Architectures Réparties JEE', 'zejjam', 'GI'],
          ['Ingénierie des Données Massives et Big Data', 'ouafik', 'GI'],
          ['Anglais', 'babalahcen', 'GI'],
          ['Traitement Automatique du Langage Naturel', 'bendaida', 'IDIA', null, 'GI3-S5-M8'],
          ['Théorie des Jeux et Systèmes Multi-Agents', 'jraifi', 'IDIA', null, 'GI3-S5-M9'],
          ['Web Sémantique et Développement Mobile', 'elboustani', 'IDIA', null, 'GI3-S5-M10'],
        ],
        S6: [['Projet de Fin d’Études', null]],
      },
    },
  },
  {
    code: 'GTR',
    ancienCode: 'GRT',
    nom: 'Génie des Télécommunications et Réseaux',
    coordinateur: 'baraka',
    groupes: [
      { nom: 'GTR-1A', annee: 1, option: '', ancienNom: 'GRT-1A' },
      { nom: 'GTR-2A', annee: 2, option: '', ancienNom: 'GRT-2A' },
      { nom: 'GTR-3A', annee: 3, option: '', ancienNom: 'GRT-3A' },
    ],
    modules: {
      1: {
        S1: [
          ['Théorie de l’information et codage', 'semlali'],
          ['Signaux et systèmes', 'baraka'],
          ['Électronique analogique', 'baraka'],
          ['Mathématiques Appliquées pour l’ingénieur', 'khouja'],
          ['Système d’information', 'elboustani'],
          ['Langues Étrangères (Anglais/Français)', 'babalahcen'],
          ['Systèmes de Gestion de Contenu (CMS)', 'chahbouni'],
        ],
        S2: [
          ['Architecture des Systèmes', 'oujaoura'],
          ['Systèmes de Communications Analogiques', 'semlali'],
          ['Propagation et Antennes', 'ezzahar'],
          ['Probabilités et Processus stochastiques', 'lakhel'],
          ['Introduction aux réseaux informatiques', 'bentajer'],
          ['Culture and Art skills', 'babalahcen'],
          ['Langues Étrangères (Anglais/Français)', 'babalahcen'],
        ],
      },
      2: {
        S3: [
          ['Électronique numérique', 'baraka'],
          ['Réseaux optiques et sécurité des données', 'sounni'],
          ['Ingénierie de la Décision et Optimisation par la Recherche Opérationnelle (IDORO)', 'elallaoui'],
          ['Transmission Numérique en Bande de Base', 'semlali'],
          ['Techniques de Modulations Numériques', 'dalli'],
          ['Langues Étrangères (Français/Anglais)', 'babalahcen'],
          ['Intelligence artificielle et ses applications', 'zejjam'],
        ],
        S4: [
          ['Administration Avancée des Systèmes et Réseaux sous GNU/Linux', 'bentajer'],
          ['Réseaux cellulaires et planification mobile', 'semlali'],
          ['Systèmes de communication radio', 'dalli'],
          ['Traitement d’images (TI)', 'bendaida'],
          ['Génie logiciel et systèmes intelligents', 'chahbouni'],
          ['Langues Étrangères (Français/Anglais)', 'babalahcen'],
          ['Management de Projet et entrepreneuriat', 'salmi'],
        ],
      },
      3: {
        S5: [
          ['Cryptographie et sécurité des systèmes d’information et réseaux (CSSIR)', 'sounni'],
          ['Automatisation robotisée des processus (RPA)', 'benlamkadem'],
          ['Sécurité des objets connectés (IOT)', 'bentajer'],
          ['Cloud Computing', 'habba'],
          ['Technologie de réseau étendu', 'sounni'],
          ['Langues Étrangères (Anglais/Français)', 'babalahcen'],
          ['Employment Skills', 'babalahcen'],
        ],
        S6: [['Projet de fin d’étude (PFE)', null]],
      },
    },
  },
  {
    code: 'GATE',
    nom: 'Génie Aéronautique et Technologies de l’Espace',
    coordinateur: 'echchadi',
    groupes: [
      { nom: 'GATE-1A', annee: 1, option: '' },
      { nom: 'GATE-2A', annee: 2, option: '' },
      { nom: 'GATE-3A', annee: 3, option: '' },
    ],
    modules: {
      1: {
        S1: [
          ['Structures des avions, Technologies des aéronefs', 'askour'],
          ['Fonctions électroniques', 'echchadi'],
          ['Mécanique des fluides appliquée', 'ouakarrouch'],
          ['Matériaux plastiques et composites', 'lifi'],
          ['Thermopropulsion', 'ouakarrouch'],
          ['Langues étrangères 1 (Anglais/Français)', 'babalahcen'],
          ['Algorithmique et Programmation en Python', 'zejjam'],
        ],
        S2: [
          ['Conception aéronautique et Design Industriel', 'salmi'],
          ['Systèmes embarqués 1', 'dalli'],
          ['Système d’information', 'elboustani'],
          ['Programmation pour l’ingénieur', 'oujaoura'],
          ['Analyse numérique / Équations Différentielles', 'khouja'],
          ['Langues étrangères 2 (Anglais/Français)', 'babalahcen'],
          ['Culture and Art Skills', 'babalahcen'],
        ],
      },
      2: {
        S3: [
          ['Commande des systèmes électriques des aéronefs', 'dalli'],
          ['Systèmes embarqués II', 'benlamkadem'],
          ['Technologie des hélices', 'askour'],
          ['Mécanique du vol et aérodynamique appliquée', 'ezzahar'],
          ['Technologies propulseurs et Moteurs à piston', 'ouakarrouch'],
          ['Langues étrangères 3 (Anglais/Français)', 'babalahcen'],
          ['Intelligence Artificielle et ses Applications', 'habba'],
        ],
        S4: [
          ['Hydraulique, Pneumatique / Météorologie aéronautique', 'mestouri'],
          ['Calcul des structures en aéronautique', 'askour'],
          ['CFAO et Machines Outils à commande', 'salmi'],
          ['Lean six sigma et Manufacturing', 'salmi'],
          ['Recherche opérationnelle, Optimisation et Modélisation', 'elallaoui'],
          ['Langues étrangères 4 (Anglais/Français)', 'babalahcen'],
          ['Management de projet et Entreprenariat', 'salmi'],
        ],
      },
      3: {
        S5: [
          ['Management Organisationnel et Management de Projets Complexes', 'salmi'],
          ['Smart manufacturing : Industrie 4.0', 'benlamkadem'],
          ['Logistique Industrielle', 'salmi'],
          ['Aircraft Maintenance Practices', 'askour'],
          ['Qualité, Sécurité et Environnement et réglementation aéronautique', 'lifi'],
          ['Langues étrangères 5 (Anglais/Français)', 'babalahcen'],
          ['Employment Skills', 'babalahcen'],
        ],
        S6: [['Projet de fin d’étude (PFE)', null]],
      },
    },
  },
]

export const ANNEES = { 1: '1re année', 2: '2e année', 3: '3e année' }

export function groupesDeFiliere(f) {
  if (Array.isArray(f.groupes) && f.groupes.length > 0) return f.groupes
  return [1, 2, 3].map((annee) => ({
    nom: `${f.code}-${annee}A`,
    annee,
    option: '',
    ancienNom: f.ancienCode ? `${f.ancienCode}-${annee}A` : undefined,
  }))
}

// Liste à plat des modules d'une filière : { code, intitule, semestre, annee, option, cleProf, groupesNoms, ancienCode }
export function modulesDeFiliere(f) {
  const out = []
  const grps = groupesDeFiliere(f)
  for (const annee of [1, 2, 3]) {
    for (const [semestre, liste] of Object.entries(f.modules[annee])) {
      let idiaIdx = 0
      liste.forEach((entry, i) => {
        const [intitule, cleProf, option = '', groupesExplicites = null, ancienCode = null] = entry
        const optNorm = annee === 1 ? '' : String(option || '').trim()
        let code
        if (optNorm === 'IDIA') {
          idiaIdx += 1
          code = `IDIA${annee}-${semestre}-M${idiaIdx}`
        } else {
          code = `${f.code}${annee}-${semestre}-M${i + 1}`
        }
        const compatibles = grps
          .filter((g) => g.annee === annee && (!optNorm || g.option === optNorm))
          .map((g) => g.nom)
        const groupesNoms = Array.isArray(groupesExplicites) && groupesExplicites.length > 0
          ? groupesExplicites
          : compatibles
        out.push({
          code,
          intitule,
          semestre,
          annee,
          option: optNorm,
          cleProf,
          groupesNoms,
          ancienCode,
        })
      })
    }
  }
  return out
}
