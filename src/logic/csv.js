// Validation et analyse pure d'un fichier CSV d'importation des utilisateurs.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAINE_ETUDIANT = '@uca.ac.ma'
const ROLES_VALIDES = ['etudiant', 'enseignant', 'administrateur']

function detecterSeparateur(ligneEntete) {
  const nbPointVirgule = (ligneEntete.match(/;/g) || []).length
  const nbVirgule = (ligneEntete.match(/,/g) || []).length
  return nbPointVirgule >= nbVirgule ? ';' : ','
}

function decouperLigneCsv(ligne, sep) {
  const champs = []
  let courant = ''
  let dansGuillemets = false
  for (let i = 0; i < ligne.length; i++) {
    const ch = ligne[i]
    if (ch === '"') {
      if (dansGuillemets && ligne[i + 1] === '"') {
        courant += '"'
        i++
      } else {
        dansGuillemets = !dansGuillemets
      }
    } else if (ch === sep && !dansGuillemets) {
      champs.push(courant.trim())
      courant = ''
    } else {
      courant += ch
    }
  }
  champs.push(courant.trim())
  return champs
}

/**
 * Valide un objet représentant une ligne CSV { nom, email, groupe, role }.
 */
export function validerLigneCsv(ligne) {
  const nom = String(ligne?.nom ?? '').trim()
  const email = String(ligne?.email ?? '')
    .trim()
    .toLowerCase()
  const groupe = String(ligne?.groupe ?? '').trim()
  const roleBrut = String(ligne?.role ?? '')
    .trim()
    .toLowerCase()
  const role = roleBrut === '' ? 'etudiant' : roleBrut

  if (!nom || nom.length < 2) {
    return { valide: false, motif: 'Nom manquant ou trop court (minimum 2 caractères).' }
  }
  if (!EMAIL_RE.test(email)) {
    return { valide: false, motif: 'Adresse e-mail invalide.' }
  }
  if (!ROLES_VALIDES.includes(role)) {
    return {
      valide: false,
      motif: `Rôle invalide (« ${roleBrut} »). Attendu : etudiant, enseignant ou administrateur.`,
    }
  }
  if (role === 'etudiant' && !email.endsWith(DOMAINE_ETUDIANT)) {
    return {
      valide: false,
      motif: 'Adresse e-mail étudiant refusée : elle doit se terminer par @uca.ac.ma.',
    }
  }
  if (role === 'etudiant' && !groupe) {
    return { valide: false, motif: 'Le groupe est obligatoire pour un étudiant.' }
  }

  return {
    valide: true,
    donnees: { nom, email, groupe, role },
  }
}

/**
 * Analyse un texte CSV complet avec en-tête (nom;email;groupe;role ou virgule).
 */
export function analyserCsvUtilisateurs(contenuCsv) {
  if (typeof contenuCsv !== 'string' || !contenuCsv.trim()) {
    return {
      valides: [],
      rejets: [{ ligne: 0, brut: '', motif: 'Fichier CSV vide.' }],
      resume: { total: 0, acceptes: 0, rejetes: 1 },
    }
  }

  const propre = contenuCsv.replace(/^\uFEFF/, '')
  const lignes = propre
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lignes.length < 2) {
    return {
      valides: [],
      rejets: [{ ligne: 1, brut: lignes[0] || '', motif: 'Aucune ligne de données après l’en-tête.' }],
      resume: { total: 0, acceptes: 0, rejetes: 1 },
    }
  }

  const sep = detecterSeparateur(lignes[0])
  const entetes = decouperLigneCsv(lignes[0], sep).map((h) => h.toLowerCase())

  const idxNom = entetes.findIndex((h) => h === 'nom' || h === 'name')
  const idxEmail = entetes.findIndex((h) => h === 'email' || h === 'e-mail' || h === 'mail')
  const idxGroupe = entetes.findIndex((h) => h === 'groupe' || h === 'group')
  const idxRole = entetes.findIndex((h) => h === 'role' || h === 'rôle')

  if (idxNom === -1 || idxEmail === -1) {
    return {
      valides: [],
      rejets: [
        {
          ligne: 1,
          brut: lignes[0],
          motif: 'En-tête invalide : les colonnes « nom » et « email » sont requises.',
        },
      ],
      resume: { total: 0, acceptes: 0, rejetes: 1 },
    }
  }

  const valides = []
  const rejets = []
  const emailsVus = new Set()

  for (let i = 1; i < lignes.length; i++) {
    const brut = lignes[i]
    const cols = decouperLigneCsv(brut, sep)
    const obj = {
      nom: cols[idxNom] ?? '',
      email: cols[idxEmail] ?? '',
      groupe: idxGroupe >= 0 ? (cols[idxGroupe] ?? '') : '',
      role: idxRole >= 0 ? (cols[idxRole] ?? '') : '',
    }

    const res = validerLigneCsv(obj)
    if (!res.valide) {
      rejets.push({ ligne: i + 1, brut, motif: res.motif })
      continue
    }
    if (emailsVus.has(res.donnees.email)) {
      rejets.push({
        ligne: i + 1,
        brut,
        motif: `E-mail en doublon dans le fichier (${res.donnees.email}).`,
      })
      continue
    }
    emailsVus.add(res.donnees.email)
    valides.push({ ligne: i + 1, ...res.donnees })
  }

  return {
    valides,
    rejets,
    resume: {
      total: lignes.length - 1,
      acceptes: valides.length,
      rejetes: rejets.length,
    },
  }
}
