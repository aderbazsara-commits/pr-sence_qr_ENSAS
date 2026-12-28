<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <h1 style="margin: 0">Gestion des utilisateurs</h1>
      <button type="button" class="btn-primary" @click="ouvrirCreation">
        + Ajouter un utilisateur
      </button>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div v-if="motDePasseTemp" class="alert alert-warning" role="status">
      <strong>Mot de passe temporaire généré pour {{ motDePasseTemp.email }} :</strong>
      <code class="mono" style="margin-left: 0.5rem; font-size: 1.05rem">{{
        motDePasseTemp.valeur
      }}</code>
      <div style="margin-top: 0.35rem; font-size: 0.9rem">
        Ce mot de passe ne sera affiché qu’une seule fois. L’utilisateur devra le modifier a partir de  sa
        prochaine connexion.
      </div>
    </div>

    <div v-if="chargement" class="card text-muted">Chargement des utilisateurs...</div>

    <template v-else>
      <!-- Choix : enseignants / étudiants / administration -->
      <div class="choix" role="tablist" aria-label="Type d’utilisateur">
        <button
          v-for="o in onglets"
          :key="o.cle"
          type="button"
          role="tab"
          :aria-selected="onglet === o.cle"
          :class="['choix-btn', { actif: onglet === o.cle }]"
          @click="choisirOnglet(o.cle)"
        >
          <span class="choix-nb">{{ o.nb }}</span>
          <span>{{ o.label }}</span>
        </button>
      </div>

      <div class="card">
        <!-- Onglet Appareils : recherche, statut d'association, réinitialisation sécurisée et historique -->
        <template v-if="onglet === 'appareils'">
          <div class="filtres" style="margin-bottom: 0.75rem">
            <input
              v-model="rechercheAppareil"
              type="search"
              class="form-control"
              placeholder="Rechercher un étudiant (nom ou e-mail)"
              aria-label="Rechercher un étudiant par nom ou e-mail"
            />
            <select
              v-model="filtreStatutAppareil"
              class="form-control"
              aria-label="Filtrer par état d'association"
            >
              <option value="">Tous les statuts</option>
              <option value="lie">Appareil associé</option>
              <option value="libre">Aucun appareil associé</option>
            </select>
            <button type="button" class="btn-secondary" @click="chargerAppareils">
              Actualiser
            </button>
          </div>

          <p class="text-muted" style="margin: 0.5rem 0" aria-live="polite">
            {{ appareilsFiltres.length }} étudiant(s) · Aucun identifiant secret, hash ou cookie
            n’est affiché.
          </p>

          <div v-if="appareilsFiltres.length === 0" class="text-muted">
            Aucun étudiant ne correspond à votre recherche.
          </div>
          <div v-else class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Étudiant</th>
                  <th>Groupe</th>
                  <th>Statut appareil</th>
                  <th>Type d’appareil</th>
                  <th>Date d’association</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in appareilsFiltres" :key="a.id">
                  <td>
                    <strong>{{ a.nom }}</strong>
                    <div class="text-muted" style="font-size: 0.84rem; overflow-wrap: anywhere">
                      {{ a.email }}
                    </div>
                  </td>
                  <td>
                    <strong>{{ a.groupeNom }}</strong>
                    <span v-if="a.option" class="badge badge-info" style="margin-left: 0.35rem">
                      {{ a.option }}
                    </span>
                  </td>
                  <td>
                    <span :class="['badge', a.appareilLie ? 'badge-success' : 'badge-neutral']">
                      {{ a.appareilLie ? 'Associé' : 'Non associé' }}
                    </span>
                  </td>
                  <td>{{ a.appareilLie ? a.appareilLabel || 'Appareil enregistré' : '—' }}</td>
                  <td>{{ a.appareilLieLe ? formatDateHeure(a.appareilLieLe) : '—' }}</td>
                  <td>
                    <button
                      type="button"
                      :class="a.appareilLie ? 'btn-danger btn-sm' : 'btn-secondary btn-sm'"
                      :disabled="!a.appareilLie"
                      @click="ouvrirResetAppareil(a)"
                    >
                      Réinitialiser
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="history-section">
            <div class="flex-between" style="margin-bottom: 0.5rem">
              <h2 style="margin: 0; font-size: 1.15rem">
                Historique des réinitialisations et opérations appareils
              </h2>
              <span class="badge badge-neutral">{{ historiqueAppareils.length }}</span>
            </div>
            <div v-if="historiqueAppareils.length === 0" class="text-muted">
              Aucune opération enregistrée pour le moment.
            </div>
            <div v-else class="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Horodatage</th>
                    <th>Opération</th>
                    <th>Auteur</th>
                    <th>Détails</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="h in historiqueAppareils" :key="h.id">
                    <td style="white-space: nowrap">{{ formatDateHeureSecondes(h.ts) }}</td>
                    <td>
                      <span :class="['badge', badgeActionAppareil(h.action)]">
                        {{ libelleActionAppareil(h.action) }}
                      </span>
                    </td>
                    <td style="overflow-wrap: anywhere">{{ h.auteurLabel }}</td>
                    <td style="font-size: 0.85rem; overflow-wrap: anywhere">
                      {{ resumeAuditAppareil(h) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <template v-else>
          <!-- Filtres -->
          <div class="filtres">
            <input
              v-model="recherche"
              type="search"
              class="form-control"
              placeholder="Rechercher (nom ou e-mail)"
              aria-label="Rechercher un utilisateur"
            />

            <select
              v-if="onglet !== 'administrateur'"
              v-model="filtreFiliere"
              class="form-control"
              aria-label="Filtrer par filière"
            >
              <option value="">Toutes les filières</option>
              <option v-for="f in optionsFilieres" :key="f" :value="f">{{ f }}</option>
              <option v-if="onglet === 'enseignant'" :value="AUCUNE">Sans filière</option>
              <option v-if="onglet === 'etudiant' && aDesNonClasses" :value="SANS_FILIERE">
                {{ SANS_FILIERE }}
              </option>
            </select>

            <select
              v-if="onglet === 'etudiant'"
              v-model="filtreAnnee"
              class="form-control"
              aria-label="Filtrer par niveau"
            >
              <option value="">Tous les niveaux</option>
              <option v-for="a in optionsAnnees" :key="a" :value="a">{{ libelleAnnee(a) }}</option>
            </select>

            <select
              v-if="onglet === 'etudiant'"
              v-model="filtreOption"
              class="form-control"
              aria-label="Filtrer par option"
            >
              <option value="">Toutes les options</option>
              <option v-for="o in optionsDisponiblesFiltre" :key="o" :value="o">
                {{ libelleOption(o) }}
              </option>
              <option :value="AUCUNE">Sans option</option>
            </select>

            <select
              v-if="onglet === 'etudiant'"
              v-model="filtreGroupe"
              class="form-control"
              aria-label="Filtrer par groupe"
            >
              <option value="">Tous les groupes</option>
              <option v-for="g in optionsGroupes" :key="g.id" :value="g.id">{{ g.nom }}</option>
            </select>

            <button v-if="filtresActifs" type="button" class="btn-secondary" @click="reinitialiserFiltres">
              Effacer les filtres
            </button>
          </div>

          <p class="text-muted" style="margin: 0.5rem 0" aria-live="polite">
            {{ resultats.length }} résultat(s)
          </p>

          <div v-if="resultats.length === 0" class="text-muted">Aucun utilisateur ne correspond.</div>
          <div v-else class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>E-mail</th>
                  <template v-if="onglet === 'etudiant'">
                    <th>Filière</th>
                    <th>Niveau</th>
                    <th>Option</th>
                    <th>Groupe</th>
                    <th>Appareil</th>
                  </template>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="u in visibles" :key="u.id">
                  <tr :class="{ 'ligne-ouverte': ouvert === u.id }">
                    <td>
                      <button
                        v-if="onglet === 'enseignant'"
                        type="button"
                        class="lien-nom"
                        :aria-expanded="ouvert === u.id"
                        :aria-controls="`detail-${u.id}`"
                        @click="basculerDetail(u.id)"
                      >
                        <span aria-hidden="true">{{ ouvert === u.id ? '▾' : '▸' }}</span>
                        {{ u.nom }}
                      </button>
                      <template v-else>{{ u.nom }}</template>
                    </td>
                    <td>{{ u.email }}</td>
                    <template v-if="onglet === 'etudiant'">
                      <td>{{ u.filiere }}</td>
                      <td>{{ libelleAnnee(u.annee) }}</td>
                      <td>
                        <span v-if="u.option" class="badge badge-info">{{ u.option }}</span>
                        <span v-else class="text-muted">—</span>
                      </td>
                      <td>
                        <strong>{{ u.groupeNom }}</strong>
                      </td>
                      <td>
                        <template v-if="appareilParId.get(u.id)?.appareilLie">
                          <span class="badge badge-success">Associé</span>
                          <div class="text-muted" style="font-size: 0.78rem">
                            {{ appareilParId.get(u.id).appareilLabel || 'Enregistré' }}
                          </div>
                        </template>
                        <span v-else class="badge badge-neutral">Non associé</span>
                      </td>
                    </template>
                    <td>
                      <select
                        :value="u.role"
                        class="form-control"
                        style="min-width: 140px"
                        aria-label="Rôle de l'utilisateur"
                        @change="(e) => changerRole(u, e.target.value)"
                      >
                        <option value="etudiant">Étudiant</option>
                        <option value="enseignant">Enseignant</option>
                        <option value="administrateur">Administrateur</option>
                      </select>
                    </td>
                    <td>
                      <span :class="['badge', u.actif ? 'badge-success' : 'badge-danger']">
                        {{ u.actif ? 'Actif' : 'Désactivé' }}
                      </span>
                    </td>
                    <td>
                      <div class="flex-wrap">
                        <button type="button" class="btn-secondary btn-sm" @click="ouvrirEdition(u)">
                          Modifier
                        </button>
                        <button type="button" class="btn-secondary btn-sm" @click="reinitialiserMdp(u)">
                          Réinit. MDP
                        </button>
                        <button
                          v-if="u.role === 'etudiant'"
                          type="button"
                          class="btn-secondary btn-sm"
                          title="Délier l’appareil de confiance et révoquer les sessions actives"
                          @click="ouvrirResetAppareil(u)"
                        >
                          Réinit. appareil
                        </button>
                        <button
                          v-if="u.id !== auth.user?.id"
                          type="button"
                          :class="u.actif ? 'btn-danger btn-sm' : 'btn-success btn-sm'"
                          @click="basculerActif(u)"
                        >
                          {{ u.actif ? 'Désactiver' : 'Réactiver' }}
                        </button>
                      </div>
                    </td>
                  </tr>

                  <!-- Détail d'un enseignant : filières, options, modules et groupes affectés -->
                  <tr v-if="onglet === 'enseignant' && ouvert === u.id" class="detail">
                    <td :id="`detail-${u.id}`" colspan="5">
                      <h3 class="detail-titre">Enseignements de {{ u.nom }}</h3>
                      <p v-if="u.detailModules.length === 0" class="text-muted">
                        Aucun module rattaché à cet enseignant.
                      </p>
                      <template v-else>
                        <p>
                          <strong>Filières ({{ u.filieres.length }}) :</strong>
                          <span v-if="u.filieres.length === 0" class="text-muted"> aucune</span>
                          <span v-for="f in u.filieres" :key="f" class="badge badge-neutral tag">{{ f }}</span>
                        </p>
                        <div v-for="bloc in modulesParFiliere(u.detailModules)" :key="bloc.filiere" class="bloc">
                          <strong>{{ bloc.filiere }}</strong>
                          <div class="table-responsive">
                            <table>
                              <thead>
                                <tr>
                                  <th>Module</th>
                                  <th>Intitulé</th>
                                  <th>Niveau</th>
                                  <th>Option</th>
                                  <th>Semestre</th>
                                  <th>Groupes affectés</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr v-for="m in bloc.modules" :key="m.id">
                                  <td>
                                    <strong>{{ m.code }}</strong>
                                  </td>
                                  <td>{{ m.intitule }}</td>
                                  <td>{{ libelleAnnee(m.annee) }}</td>
                                  <td>
                                    <span v-if="m.option" class="badge badge-info">{{ m.option }}</span>
                                    <span v-else class="text-muted">
                                      {{ Number(m.annee) > 1 ? 'Tronc commun' : '—' }}
                                    </span>
                                  </td>
                                  <td>{{ m.semestre || '—' }}</td>
                                  <td>{{ m.groupes.join(', ') || 'Aucun groupe affecté' }}</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </template>
                      <router-link to="/admin/referentiel?onglet=rattachements" class="btn-secondary btn-sm lien-ref">
                        Modifier les rattachements (Référentiel)
                      </router-link>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>

          <div v-if="resultats.length > visibles.length" style="margin-top: 0.75rem">
            <button type="button" class="btn-secondary" @click="afficheN += 50">
              Afficher plus ({{ visibles.length }} sur {{ resultats.length }})
            </button>
          </div>
        </template>
      </div>
    </template>

    <!-- MODALE : CONFIRMATION RÉINITIALISATION D'APPAREIL -->
    <div
      v-if="cibleResetAppareil"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-reset-appareil"
    >
      <form class="card dialog-box" @submit.prevent="confirmerResetAppareil">
        <h3 id="titre-reset-appareil" style="margin-top: 0">Réinitialiser l’appareil de confiance</h3>
        <p style="margin-top: 0">
          Étudiant : <strong>{{ cibleResetAppareil.nom }}</strong>
          <br />
          <span class="text-muted">{{ cibleResetAppareil.email }}</span>
        </p>
        <p class="text-muted" style="font-size: 0.9rem">
          Cette opération supprime l’association d’appareil de confiance, révoque immédiatement les
          sessions actives de l’étudiant et est inscrite dans le journal d’audit.
        </p>
        <div class="form-group">
          <label for="admin-reset-motif">Motif / vérification d’identité *</label>
          <input
            id="admin-reset-motif"
            v-model="motifResetAppareil"
            type="text"
            class="form-control"
            maxlength="300"
            required
            placeholder="Ex. Carte d’étudiant vérifiée, changement de téléphone..."
          />
        </div>
        <div class="flex-wrap" style="justify-content: flex-end">
          <button type="button" class="btn-secondary" @click="cibleResetAppareil = null">
            Annuler
          </button>
          <button type="submit" class="btn-danger" :disabled="resetAppareilEnCours">
            {{ resetAppareilEnCours ? 'Réinitialisation...' : 'Confirmer la réinitialisation' }}
          </button>
        </div>
      </form>
    </div>

    <!-- ============================================================ -->
    <!-- MODALE : AJOUTER / MODIFIER UN UTILISATEUR (ETUDIANT / PROF) -->
    <!-- ============================================================ -->
    <div
      v-if="modalUser.ouvert"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-modal-user"
    >
      <form class="card dialog-box" @submit.prevent="enregistrerUtilisateur">
        <h3 id="titre-modal-user" style="margin-top: 0">
          {{ modalUser.id ? 'Modifier l’utilisateur' : 'Ajouter un utilisateur' }}
        </h3>

        <div v-if="modalUser.erreur" class="alert alert-error" role="alert">
          {{ modalUser.erreur }}
        </div>

        <div class="form-group">
          <label for="u-nom">Nom complet *</label>
          <input
            id="u-nom"
            v-model="modalUser.nom"
            type="text"
            class="form-control"
            minlength="2"
            required
          />
        </div>

        <div class="form-group">
          <label for="u-email">Adresse e-mail *</label>
          <input
            id="u-email"
            v-model="modalUser.email"
            type="email"
            class="form-control"
            :placeholder="modalUser.role === 'etudiant' ? 'p.nom@uca.ac.ma' : 'nom@uca.ac.ma'"
            required
          />
        </div>

        <div class="form-group">
          <label for="u-role">Rôle *</label>
          <select id="u-role" v-model="modalUser.role" class="form-control" required>
            <option value="etudiant">Étudiant</option>
            <option value="enseignant">Enseignant</option>
            <option value="administrateur">Administrateur</option>
          </select>
        </div>

        <!-- Organisation académique en cascade pour les étudiants -->
        <template v-if="modalUser.role === 'etudiant'">
          <div class="sub-card" style="margin-bottom: 1rem">
            <h4 style="margin: 0 0 0.75rem; font-size: 0.96rem">Affectation académique</h4>

            <div class="form-group">
              <label for="u-filiere">1. Filière principale *</label>
              <select id="u-filiere" v-model="modalUser.filiere" class="form-control" required>
                <option value="" disabled>Choisir une filière</option>
                <option v-for="f in optionsFilieres" :key="f" :value="f">{{ f }}</option>
              </select>
            </div>

            <div class="form-group">
              <label for="u-annee">2. Année *</label>
              <select
                id="u-annee"
                v-model="modalUser.annee"
                class="form-control"
                :disabled="!modalUser.filiere"
                required
              >
                <option :value="null" disabled>Choisir une année</option>
                <option v-for="a in anneesPourModal" :key="a" :value="a">
                  {{ libelleAnnee(a) }}
                </option>
              </select>
            </div>

            <div
              v-if="Number(modalUser.annee) >= 2 && optionsPourModal.length > 0"
              class="form-group"
            >
              <label for="u-option">3. Option *</label>
              <select id="u-option" v-model="modalUser.option" class="form-control" required>
                <option value="" disabled>Choisir une option</option>
                <option v-for="o in optionsPourModal" :key="o" :value="o">
                  {{ libelleOption(o) }}
                </option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="u-groupe">
                {{ Number(modalUser.annee) >= 2 && optionsPourModal.length > 0 ? '4.' : '3.' }}
                Groupe *
              </label>
              <select
                id="u-groupe"
                v-model="modalUser.groupeId"
                class="form-control"
                :disabled="groupesPourModal.length === 0"
                required
              >
                <option value="" disabled>
                  {{
                    groupesPourModal.length === 0
                      ? 'Aucun groupe disponible pour ces critères'
                      : 'Choisir un groupe'
                  }}
                </option>
                <option v-for="g in groupesPourModal" :key="g.id" :value="g.id">
                  {{ g.nom }}
                </option>
              </select>
            </div>
          </div>
        </template>

        <div class="flex-wrap" style="justify-content: flex-end">
          <button type="button" class="btn-secondary" @click="modalUser.ouvert = false">
            Annuler
          </button>
          <button type="submit" class="btn-primary" :disabled="enregistrementModal">
            {{ enregistrementModal ? 'Enregistrement...' : 'Enregistrer' }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { formatDateHeure, formatDateHeureSecondes } from '@/lib/format.js'
import { useAuthStore } from '@/stores/auth.js'
import { useToastStore } from '@/stores/toast.js'
import {
  AUCUNE,
  SANS_FILIERE,
  construireEnseignants,
  construireEtudiants,
  filtrerEnseignants,
  filtrerEtudiants,
  libelleAnnee,
  modulesParFiliere,
} from '@/logic/utilisateurs.js'
import {
  extraireOptions,
  formaterErreurPB,
  libelleOption,
  optionsDisponiblesPour,
} from '@/logic/referentiel.js'

const auth = useAuthStore()
const toast = useToastStore()
const route = useRoute()

const users = ref([])
const groupes = ref([])
const modules = ref([])
const liens = ref([])
const appareils = ref([])
const historiqueAppareils = ref([])
const chargement = ref(true)
const erreur = ref('')
const motDePasseTemp = ref(null)

const onglet = ref(route.query.onglet === 'appareils' ? 'appareils' : 'enseignant')
const rechercheAppareil = ref('')
const filtreStatutAppareil = ref('')
const cibleResetAppareil = ref(null)
const motifResetAppareil = ref('')
const resetAppareilEnCours = ref(false)
const recherche = ref('')
const filtreFiliere = ref('')
const filtreAnnee = ref('')
const filtreOption = ref('')
const filtreGroupe = ref('')
const afficheN = ref(50)

const enregistrementModal = ref(false)
const modalUser = reactive({
  ouvert: false,
  id: '',
  nom: '',
  email: '',
  role: 'etudiant',
  filiere: '',
  annee: null,
  option: '',
  groupeId: '',
  erreur: '',
})

const enseignants = computed(() =>
  construireEnseignants(users.value, liens.value, modules.value, groupes.value),
)
const ouvert = ref(null)
function basculerDetail(id) {
  ouvert.value = ouvert.value === id ? null : id
}
const etudiants = computed(() => construireEtudiants(users.value, groupes.value))
const administrateurs = computed(() => users.value.filter((u) => u.role === 'administrateur'))

const onglets = computed(() => [
  { cle: 'enseignant', label: 'Enseignants', nb: enseignants.value.length },
  { cle: 'etudiant', label: 'Étudiants', nb: etudiants.value.length },
  { cle: 'appareils', label: 'Appareils', nb: appareils.value.filter((a) => a.appareilLie).length },
  { cle: 'administrateur', label: 'Administration', nb: administrateurs.value.length },
])

const appareilParId = computed(() => {
  const m = new Map()
  for (const a of appareils.value) m.set(a.id, a)
  return m
})

const appareilsFiltres = computed(() => {
  const q = rechercheAppareil.value.trim().toLowerCase()
  return appareils.value.filter((a) => {
    if (q && !`${a.nom} ${a.email} ${a.groupeNom}`.toLowerCase().includes(q)) return false
    if (filtreStatutAppareil.value === 'lie' && !a.appareilLie) return false
    if (filtreStatutAppareil.value === 'libre' && a.appareilLie) return false
    return true
  })
})

const optionsFilieres = computed(() => {
  const set = new Set()
  for (const g of groupes.value) if (g.filiere) set.add(g.filiere)
  for (const m of modules.value) if (m.filiere) set.add(m.filiere)
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'))
})
const optionsAnnees = computed(() =>
  [...new Set(groupes.value.map((g) => g.annee).filter(Boolean))].sort((a, b) => a - b),
)
const optionsDisponiblesFiltre = computed(() => extraireOptions(groupes.value, modules.value))
const aDesNonClasses = computed(() => etudiants.value.some((e) => e.filiere === SANS_FILIERE))

const optionsGroupes = computed(() =>
  groupes.value
    .filter((g) => !filtreFiliere.value || (g.filiere || SANS_FILIERE) === filtreFiliere.value)
    .filter((g) => !filtreAnnee.value || String(g.annee) === String(filtreAnnee.value))
    .filter((g) => {
      if (!filtreOption.value) return true
      if (filtreOption.value === AUCUNE) return !g.option
      return g.option === filtreOption.value
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
)

// Cascade dans la modale Ajouter / Modifier un étudiant
const anneesPourModal = computed(() => {
  const set = new Set()
  for (const g of groupes.value) {
    if (!modalUser.filiere || g.filiere === modalUser.filiere) {
      if (g.annee) set.add(Number(g.annee))
    }
  }
  const arr = [...set].filter((n) => n > 0).sort((a, b) => a - b)
  return arr.length > 0 ? arr : [1, 2, 3]
})

const optionsPourModal = computed(() =>
  optionsDisponiblesPour(modalUser.filiere, modalUser.annee, groupes.value, modules.value),
)

const groupesPourModal = computed(() => {
  if (!modalUser.filiere || !modalUser.annee) return []
  const an = Number(modalUser.annee)
  const aOptions = an >= 2 && optionsPourModal.value.length > 0
  if (aOptions && !modalUser.option) return []
  return groupes.value
    .filter((g) => g.filiere === modalUser.filiere && Number(g.annee) === an)
    .filter((g) => {
      if (an === 1) return !g.option
      if (aOptions) return g.option === modalUser.option
      return true
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
})

watch(
  () => modalUser.filiere,
  () => {
    if (!modalUser.ouvert) return
    if (modalUser.annee && !anneesPourModal.value.includes(Number(modalUser.annee))) {
      modalUser.annee = null
    }
    if (!optionsPourModal.value.includes(modalUser.option)) {
      modalUser.option = ''
    }
    if (groupesPourModal.value.length === 1) {
      modalUser.groupeId = groupesPourModal.value[0].id
    } else if (!groupesPourModal.value.some((g) => g.id === modalUser.groupeId)) {
      modalUser.groupeId = ''
    }
  },
)

watch(
  () => modalUser.annee,
  () => {
    if (!modalUser.ouvert) return
    if (Number(modalUser.annee) === 1 || !optionsPourModal.value.includes(modalUser.option)) {
      modalUser.option = ''
    }
    if (groupesPourModal.value.length === 1) {
      modalUser.groupeId = groupesPourModal.value[0].id
    } else if (!groupesPourModal.value.some((g) => g.id === modalUser.groupeId)) {
      modalUser.groupeId = ''
    }
  },
)

watch(
  () => modalUser.option,
  () => {
    if (!modalUser.ouvert) return
    if (groupesPourModal.value.length === 1) {
      modalUser.groupeId = groupesPourModal.value[0].id
    } else if (!groupesPourModal.value.some((g) => g.id === modalUser.groupeId)) {
      modalUser.groupeId = ''
    }
  },
)

const resultats = computed(() => {
  if (onglet.value === 'enseignant') {
    return filtrerEnseignants(enseignants.value, {
      recherche: recherche.value,
      filiere: filtreFiliere.value,
    })
  }
  if (onglet.value === 'etudiant') {
    return filtrerEtudiants(etudiants.value, {
      recherche: recherche.value,
      filiere: filtreFiliere.value,
      annee: filtreAnnee.value,
      option: filtreOption.value,
      groupeId: filtreGroupe.value,
    })
  }
  const r = recherche.value.trim().toLowerCase()
  return administrateurs.value.filter((u) => !r || `${u.nom} ${u.email}`.toLowerCase().includes(r))
})
const visibles = computed(() => resultats.value.slice(0, afficheN.value))
const filtresActifs = computed(
  () =>
    recherche.value ||
    filtreFiliere.value ||
    filtreAnnee.value ||
    filtreOption.value ||
    filtreGroupe.value,
)

function reinitialiserFiltres() {
  recherche.value = ''
  filtreFiliere.value = ''
  filtreAnnee.value = ''
  filtreOption.value = ''
  filtreGroupe.value = ''
}
function choisirOnglet(cle) {
  onglet.value = cle
  ouvert.value = null
  reinitialiserFiltres()
}
watch([recherche, filtreFiliere, filtreAnnee, filtreOption, filtreGroupe], () => {
  afficheN.value = 50
})
watch(
  () => route.query.onglet,
  (val) => {
    if (val === 'appareils') {
      onglet.value = 'appareils'
      chargerAppareils()
    }
  },
)
watch([filtreFiliere, filtreAnnee, filtreOption], () => {
  if (filtreGroupe.value && !optionsGroupes.value.some((g) => g.id === filtreGroupe.value)) {
    filtreGroupe.value = ''
  }
})

function genererMotDePasseAleatoire() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$'
  let mdp = ''
  for (let i = 0; i < 12; i++) {
    mdp += chars[Math.floor(Math.random() * chars.length)]
  }
  return mdp
}

function ouvrirCreation() {
  modalUser.ouvert = false
  modalUser.id = ''
  modalUser.nom = ''
  modalUser.email = ''
  modalUser.role = onglet.value === 'administrateur' ? 'administrateur' : onglet.value === 'enseignant' ? 'enseignant' : 'etudiant'
  modalUser.filiere = optionsFilieres.value[0] || ''
  modalUser.annee = 1
  modalUser.option = ''
  modalUser.groupeId = ''
  modalUser.erreur = ''
  modalUser.ouvert = true
  if (groupesPourModal.value.length === 1) {
    modalUser.groupeId = groupesPourModal.value[0].id
  }
}

function ouvrirEdition(u) {
  modalUser.ouvert = false
  modalUser.id = u.id
  modalUser.nom = u.nom || ''
  modalUser.email = u.email || ''
  modalUser.role = u.role || 'etudiant'
  const grp = groupes.value.find((g) => g.id === u.groupeId) || null
  modalUser.filiere = grp?.filiere || optionsFilieres.value[0] || ''
  modalUser.annee = grp?.annee || null
  modalUser.option = grp && Number(grp.annee) !== 1 ? grp.option || '' : ''
  modalUser.groupeId = u.groupeId || ''
  modalUser.erreur = ''
  modalUser.ouvert = true
}

async function enregistrerUtilisateur() {
  modalUser.erreur = ''
  const email = modalUser.email.trim().toLowerCase()
  const nom = modalUser.nom.trim()
  if (!nom || nom.length < 2) {
    modalUser.erreur = 'Le nom doit contenir au moins 2 caractères.'
    return
  }
  if (modalUser.role === 'etudiant' && !email.endsWith('@uca.ac.ma')) {
    modalUser.erreur = 'L’adresse e-mail d’un étudiant doit se terminer par @uca.ac.ma.'
    return
  }
  if (modalUser.role === 'etudiant' && !modalUser.groupeId) {
    modalUser.erreur = 'Veuillez sélectionner la filière, l’année, l’option éventuelle et le groupe.'
    return
  }

  enregistrementModal.value = true
  try {
    if (modalUser.id) {
      await pb.collection('users').update(modalUser.id, {
        nom,
        email,
        role: modalUser.role,
        groupeId: modalUser.role === 'etudiant' ? modalUser.groupeId : '',
      })
      toast.push(`Compte mis à jour pour ${nom}.`, 'success')
    } else {
      const mdpTemp = genererMotDePasseAleatoire()
      await pb.collection('users').create({
        nom,
        email,
        role: modalUser.role,
        groupeId: modalUser.role === 'etudiant' ? modalUser.groupeId : '',
        actif: true,
        mustChangePassword: true,
        emailVisibility: true,
        password: mdpTemp,
        passwordConfirm: mdpTemp,
      })
      motDePasseTemp.value = { email, valeur: mdpTemp }
      toast.push(`Utilisateur ${nom} créé.`, 'success')
    }
    modalUser.ouvert = false
    await charger()
  } catch (err) {
    modalUser.erreur = formaterErreurPB(err)
  } finally {
    enregistrementModal.value = false
  }
}

async function chargerAppareils() {
  try {
    const [resApp, resHist] = await Promise.all([
      apiRequest('/api/presenceqr/admin/appareils'),
      apiRequest('/api/presenceqr/admin/appareils/historique'),
    ])
    appareils.value = resApp.items || []
    historiqueAppareils.value = resHist.items || []
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger les appareils.'
  }
}

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const [u, g, m, l] = await Promise.all([
      pb.collection('users').getFullList({ sort: 'nom' }),
      pb.collection('groupes').getFullList({ sort: 'nom' }),
      pb.collection('modules').getFullList({ sort: 'code' }),
      pb.collection('enseignants_modules').getFullList(),
    ])
    users.value = u
    groupes.value = g
    modules.value = m
    liens.value = l
    await chargerAppareils()
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger les utilisateurs.'
  } finally {
    chargement.value = false
  }
}

function libelleActionAppareil(action) {
  const map = {
    REINITIALISATION_APPAREIL: 'Réinitialisation',
    DEMANDE_REINITIALISATION_APPAREIL: 'Demande étudiant',
    APPAREIL_CONFIANCE_LIE: 'Association',
    TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE: 'Pointage refusé (autre compte)',
    TENTATIVE_POINTAGE_APPAREIL_DIFERENT: 'Pointage refusé (appareil différent)',
    TENTATIVE_POINTAGE_MEME_APPAREIL: 'Pointage refusé (verrou séance)',
    CONNEXION_APPAREIL_AUTRE_COMPTE: 'Connexion (appareil autre compte)',
    CONNEXION_NOUVEL_APPAREIL: 'Connexion (nouvel appareil)',
    CONNEXION_NOUVEL_APPAREIL_SIMULTANEE: 'Connexion simultanée',
    AUTORISATION_EXCEPTIONNELLE_APPAREIL: 'Autorisation exceptionnelle',
    POINTAGE_EXCEPTION_APPAREIL_UTILISEE: 'Exception utilisée',
  }
  return map[action] || action
}

function badgeActionAppareil(action) {
  if (action === 'REINITIALISATION_APPAREIL') return 'badge-warning'
  if (action === 'APPAREIL_CONFIANCE_LIE' || action === 'POINTAGE_EXCEPTION_APPAREIL_UTILISEE') {
    return 'badge-success'
  }
  if (action.startsWith('TENTATIVE_')) return 'badge-danger'
  return 'badge-info'
}

function resumeAuditAppareil(h) {
  const apres = h.apres || {}
  const avant = h.avant || {}
  const parts = []
  if (apres.etudiantNom) parts.push(`Étudiant : ${apres.etudiantNom}`)
  if (apres.label) parts.push(`Type : ${apres.label}`)
  if (avant.appareilLabel) parts.push(`Ancien : ${avant.appareilLabel}`)
  if (apres.nouvelAppareil) parts.push(`Appareil : ${apres.nouvelAppareil}`)
  if (apres.motif) parts.push(`Motif : ${apres.motif}`)
  return parts.join(' · ') || '—'
}

async function changerRole(u, nouveauRole) {
  erreur.value = ''
  try {
    await pb.collection('users').update(u.id, { role: nouveauRole })
    toast.push(`Rôle mis à jour pour ${u.nom}.`, 'success')
  } catch (err) {
    erreur.value = err.message || 'Impossible de changer le rôle.'
  }
  await charger()
}

async function reinitialiserMdp(u) {
  erreur.value = ''
  motDePasseTemp.value = null
  try {
    const res = await apiRequest(`/api/presenceqr/admin/users/${u.id}/reset-password`, {
      method: 'POST',
    })
    motDePasseTemp.value = { email: res.email, valeur: res.motDePasseTemporaire }
    toast.push('Mot de passe temporaire généré.', 'info')
  } catch (err) {
    erreur.value = err.message
  }
}

function ouvrirResetAppareil(u) {
  cibleResetAppareil.value = u
  motifResetAppareil.value = ''
  erreur.value = ''
}

async function confirmerResetAppareil() {
  if (!cibleResetAppareil.value) return
  const motif = motifResetAppareil.value.trim()
  if (motif.length < 3) {
    erreur.value = 'Veuillez saisir un motif de vérification (au moins 3 caractères).'
    return
  }
  resetAppareilEnCours.value = true
  erreur.value = ''
  try {
    await apiRequest(`/api/presenceqr/admin/users/${cibleResetAppareil.value.id}/reset-device`, {
      method: 'POST',
      body: { motif },
    })
    toast.push(`Appareil de confiance réinitialisé pour ${cibleResetAppareil.value.nom}.`, 'success')
    cibleResetAppareil.value = null
    await chargerAppareils()
  } catch (err) {
    erreur.value = err.message
  } finally {
    resetAppareilEnCours.value = false
  }
}

async function basculerActif(u) {
  erreur.value = ''
  try {
    const res = await apiRequest(`/api/presenceqr/admin/users/${u.id}/statut`, {
      method: 'POST',
      body: { actif: !u.actif },
    })
    const cible = users.value.find((x) => x.id === u.id)
    if (cible) cible.actif = res.actif
    toast.push(res.actif ? 'Compte réactivé.' : 'Compte désactivé.', 'info')
  } catch (err) {
    erreur.value = err.message
  }
}

onMounted(charger)
</script>

<style scoped>
.btn-sm {
  min-height: 36px;
  padding: 0.35rem 0.7rem;
  font-size: 0.85rem;
}

.choix {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.choix-btn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  justify-content: center;
  min-height: 56px;
  padding: 0.75rem 1rem;
  border: 2px solid var(--color-border, #d0d7de);
  border-radius: 10px;
  background: var(--color-surface, #fff);
  color: inherit;
  font-weight: 600;
  cursor: pointer;
}

.choix-btn.actif {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.choix-nb {
  font-size: 1.4rem;
  font-weight: 700;
}

.filtres {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.filtres .form-control {
  flex: 1 1 180px;
  min-width: 0;
}

.tag {
  margin: 0 0.25rem 0.25rem 0.35rem;
  white-space: normal;
}

.lien-nom {
  background: none;
  border: none;
  padding: 0.25rem 0;
  min-height: 36px;
  color: var(--color-primary);
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.lien-nom:hover {
  text-decoration: underline;
}

.ligne-ouverte td {
  background: rgba(0, 0, 0, 0.03);
}

.detail > td {
  padding: 1rem;
  background: rgba(0, 0, 0, 0.03);
}

.detail-titre {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}

.bloc {
  margin-bottom: 0.75rem;
}

.lien-ref {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
}

.sub-card {
  background-color: var(--color-surface-alt);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 1rem;
}

.dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right))
    max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
  z-index: 95;
}

.dialog-box {
  width: 100%;
  max-width: 520px;
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
}

.history-section {
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 640px) {
  .choix {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .choix-btn {
    padding: 0.6rem 0.65rem;
    min-height: 52px;
    gap: 0.45rem;
    font-size: 0.9rem;
  }

  .choix-nb {
    font-size: 1.2rem;
  }
}
</style>
