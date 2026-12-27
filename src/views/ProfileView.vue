<template>
  <section class="profile-grid">
    <div class="card">
      <h1 style="margin-top: 0">Mon profil</h1>
      <p class="text-muted">Les informations d’identité et de groupe sont gérées par l’administration.</p>

      <div class="identity-grid">
        <div class="form-group">
          <label for="prof-prenom">Prénom</label>
          <input id="prof-prenom" :value="prenomAffiche" class="form-control" readonly />
        </div>
        <div class="form-group">
          <label for="prof-nom">Nom</label>
          <input id="prof-nom" :value="nomFamilleAffiche" class="form-control" readonly />
        </div>
      </div>

      <div class="form-group">
        <label for="prof-email">Adresse e-mail</label>
        <input id="prof-email" :value="auth.user?.email || ''" class="form-control" readonly />
      </div>

      <div class="form-group">
        <label for="prof-role">Rôle</label>
        <input id="prof-role" :value="libelleRole" class="form-control" readonly />
      </div>

      <template v-if="auth.estEtudiant">
        <div class="form-group">
          <label for="prof-filiere">Filière principale</label>
          <input id="prof-filiere" :value="auth.filiere || '—'" class="form-control" readonly />
        </div>

        <div class="identity-grid">
          <div class="form-group">
            <label for="prof-annee">Année</label>
            <input id="prof-annee" :value="auth.anneeLibelle || '—'" class="form-control" readonly />
          </div>
          <div class="form-group">
            <label for="prof-groupe">Groupe</label>
            <input
              id="prof-groupe"
              :value="auth.groupeNom || auth.user?.groupeId || '—'"
              class="form-control"
              readonly
            />
          </div>
        </div>

        <div v-if="auth.option" class="form-group">
          <label for="prof-option">Option</label>
          <input id="prof-option" :value="auth.optionLibelle" class="form-control" readonly />
        </div>
      </template>
    </div>

    <div class="card">
      <h2 style="margin-top: 0">Changer mon mot de passe</h2>

      <div v-if="auth.doitChangerMotDePasse" class="alert alert-warning" role="alert">
        Changement obligatoire : vous devez définir un mot de passe personnel (minimum 10
        caractères) avant d’accéder à l’application.
      </div>

      <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>
      <div v-if="succes" class="alert alert-success" role="status">{{ succes }}</div>

      <form @submit.prevent="soumettre">
        <div class="form-group">
          <label for="pwd-old">Mot de passe actuel</label>
          <input
            id="pwd-old"
            v-model="oldPassword"
            type="password"
            class="form-control"
            autocomplete="current-password"
            required
          />
        </div>

        <div class="form-group">
          <label for="pwd-new">Nouveau mot de passe (10 caractères minimum)</label>
          <input
            id="pwd-new"
            v-model="password"
            type="password"
            class="form-control"
            autocomplete="new-password"
            minlength="10"
            required
          />
        </div>

        <div class="form-group">
          <label for="pwd-confirm">Confirmation du nouveau mot de passe</label>
          <input
            id="pwd-confirm"
            v-model="passwordConfirm"
            type="password"
            class="form-control"
            autocomplete="new-password"
            minlength="10"
            required
          />
        </div>

        <button type="submit" class="btn-primary btn-full-mobile" :disabled="chargement">
          {{ chargement ? 'Enregistrement...' : 'Mettre à jour le mot de passe' }}
        </button>
      </form>
    </div>

    <!-- Appareil de confiance et procédure de récupération sécurisée (étudiants) -->
    <div v-if="auth.estEtudiant" class="card device-card">
      <div class="flex-between" style="margin-bottom: 0.75rem">
        <h2 style="margin: 0">Mon appareil de confiance</h2>
        <span v-if="appareil" :class="['badge', badgeAppareil.classe]">
          {{ badgeAppareil.texte }}
        </span>
      </div>

      <p v-if="chargementAppareil" class="text-muted" style="margin: 0">
        Vérification de l’état de votre appareil...
      </p>

      <template v-else-if="appareil">
        <div v-if="appareil.associeAutreCompte" class="alert alert-error" role="alert">
          Cet appareil est déjà associé à un autre compte étudiant. Par sécurité, son identité n’est
          pas affichée. Le pointage est bloqué sur cet appareil : utilisez votre téléphone habituel
          ou contactez l’administration.
        </div>
        <div v-else-if="appareil.appareilLie && !appareil.estAppareilActuel" class="alert alert-warning" role="alert">
          Vous êtes actuellement connecté depuis un appareil différent de votre appareil de
          confiance. Le pointage reste réservé à votre téléphone habituel sauf autorisation
          exceptionnelle de l’enseignant ou réinitialisation par l’administration.
        </div>
        <div v-else-if="appareil.appareilLie && appareil.estAppareilActuel" class="alert alert-success" role="status">
          Vous utilisez actuellement votre appareil de confiance. Le pointage de présence est prêt.
        </div>
        <div v-else class="alert alert-info" role="status">
          Aucun appareil n’est encore associé à votre compte. Il sera associé automatiquement lors de
          votre prochaine connexion depuis votre téléphone personnel.
        </div>

        <div class="device-meta">
          <div class="device-meta-item">
            <span class="meta-label">Association</span>
            <strong>{{ appareil.appareilLie ? 'Appareil enregistré' : 'Aucun appareil lié' }}</strong>
          </div>
          <div v-if="appareil.appareilLie" class="device-meta-item">
            <span class="meta-label">Type d’appareil</span>
            <strong>{{ appareil.appareilLabel || 'Appareil enregistré' }}</strong>
          </div>
          <div v-if="appareil.appareilLie && appareil.appareilLieLe" class="device-meta-item">
            <span class="meta-label">Date d’association</span>
            <strong>{{ formatDateHeure(appareil.appareilLieLe) }}</strong>
          </div>
        </div>

        <div class="recovery-box">
          <h3 style="margin: 0 0 0.35rem; font-size: 1rem">
            Changement de téléphone ou compte oublié ?
          </h3>
          <p class="text-muted" style="margin: 0 0 0.75rem; font-size: 0.9rem">
            Par sécurité, seul un administrateur peut réinitialiser l’appareil associé après
            vérification de votre identité (carte d’étudiant ENSA Safi). Aucune donnée d’un autre
            compte n’est jamais divulguée.
          </p>

          <div v-if="erreurDemande" class="alert alert-error" role="alert">{{ erreurDemande }}</div>
          <div v-if="succesDemande" class="alert alert-success" role="status">
            Votre demande a bien été transmise à l’administration. Présentez-vous si besoin au
            service scolarité avec votre carte d’étudiant.
          </div>

          <form v-else class="recovery-form" @submit.prevent="envoyerDemandeReset">
            <div class="form-group" style="margin-bottom: 0.65rem">
              <label for="reset-motif">Précision facultative (ex. nouveau téléphone, perte)</label>
              <input
                id="reset-motif"
                v-model="motifDemande"
                type="text"
                class="form-control"
                maxlength="300"
                placeholder="Ex. J’ai changé de téléphone / compte test oublié..."
              />
            </div>
            <button type="submit" class="btn-secondary btn-full-mobile" :disabled="envoiDemande">
              {{ envoiDemande ? 'Envoi en cours...' : 'Demander une réinitialisation à l’administration' }}
            </button>
          </form>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import { apiRequest } from '@/lib/api.js'
import { formatDateHeure } from '@/lib/format.js'
import { construireLocationRedirect, extraireRedirect } from '@/lib/redirect.js'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const oldPassword = ref('')
const password = ref('')
const passwordConfirm = ref('')
const erreur = ref('')
const succes = ref('')
const chargement = ref(false)

const appareil = ref(null)
const chargementAppareil = ref(false)
const motifDemande = ref('')
const envoiDemande = ref(false)
const erreurDemande = ref('')
const succesDemande = ref(false)

const partiesNom = computed(() => {
  const brut = String(auth.user?.nom || '').trim()
  if (!brut) return { prenom: '—', nom: '—' }
  const parts = brut.split(/\s+/)
  if (parts.length === 1) return { prenom: parts[0], nom: '—' }
  return {
    prenom: parts[0],
    nom: parts.slice(1).join(' '),
  }
})

const prenomAffiche = computed(() => partiesNom.value.prenom)
const nomFamilleAffiche = computed(() => partiesNom.value.nom)

const libelleRole = computed(() => {
  if (auth.role === 'administrateur') return 'Administrateur'
  if (auth.role === 'enseignant') return 'Enseignant'
  return 'Étudiant'
})

const badgeAppareil = computed(() => {
  if (!appareil.value) return { classe: 'badge-neutral', texte: '—' }
  if (appareil.value.associeAutreCompte) {
    return { classe: 'badge-danger', texte: 'Appareil associé à un autre compte' }
  }
  if (appareil.value.appareilLie && appareil.value.estAppareilActuel) {
    return { classe: 'badge-success', texte: 'Appareil reconnu' }
  }
  if (appareil.value.appareilLie) {
    return { classe: 'badge-warning', texte: 'Appareil différent' }
  }
  return { classe: 'badge-info', texte: 'Non associé' }
})

async function chargerAppareil() {
  if (!auth.estEtudiant) return
  chargementAppareil.value = true
  try {
    appareil.value = await apiRequest('/api/presenceqr/mon-appareil')
  } catch {
    appareil.value = null
  } finally {
    chargementAppareil.value = false
  }
}

async function envoyerDemandeReset() {
  erreurDemande.value = ''
  envoiDemande.value = true
  try {
    await apiRequest('/api/presenceqr/demande-reset-appareil', {
      method: 'POST',
      body: { motif: motifDemande.value.trim() },
    })
    succesDemande.value = true
    motifDemande.value = ''
  } catch (err) {
    erreurDemande.value = err.message || 'Impossible d’envoyer la demande.'
  } finally {
    envoiDemande.value = false
  }
}

async function soumettre() {
  erreur.value = ''
  succes.value = ''
  if (password.value.length < 10) {
    erreur.value = 'Le nouveau mot de passe doit contenir au moins 10 caractères.'
    return
  }
  if (password.value !== passwordConfirm.value) {
    erreur.value = 'Les deux mots de passe ne correspondent pas.'
    return
  }

  chargement.value = true
  try {
    await auth.changerMotDePasse(oldPassword.value, password.value, passwordConfirm.value)
    oldPassword.value = ''
    password.value = ''
    passwordConfirm.value = ''
    succes.value = 'Votre mot de passe a été mis à jour.'
    const redirectRaw = extraireRedirect(route.query.redirect)
    if (redirectRaw) {
      await router.replace(construireLocationRedirect(redirectRaw, '/'))
    }
  } catch {
    erreur.value = 'Impossible de modifier le mot de passe. Vérifiez votre mot de passe actuel.'
  } finally {
    chargement.value = false
  }
}

onMounted(chargerAppareil)
</script>

<style scoped>
.profile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.identity-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.device-card {
  grid-column: 1 / -1;
}

.device-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
  margin: 0.85rem 0 1rem;
  padding: 0.85rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-alt);
  border: 1px solid var(--color-border);
}

.device-meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.meta-label {
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.recovery-box {
  border-top: 1px solid var(--color-border);
  padding-top: 0.9rem;
}

@media (max-width: 780px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .identity-grid {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .btn-full-mobile {
    width: 100%;
  }
}
</style>
