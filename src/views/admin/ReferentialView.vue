<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <div>
        <h1 style="margin: 0">Référentiel pédagogique</h1>
        <p class="text-muted" style="margin: 0.25rem 0 0">
          Gestion centralisée des filières, options, groupes, modules et affectations des
          enseignants.
        </p>
      </div>
      <button
        type="button"
        class="btn-secondary"
        :disabled="chargement || filieresStats.length === 0"
        @click="ouvrirModalRenommer"
      >
        Renommer la filière
      </button>
    </div>

    <div v-if="erreur" class="alert alert-error flex-between" role="alert">
      <span>{{ erreur }}</span>
      <button type="button" class="btn-secondary btn-xs" @click="erreur = ''">Fermer</button>
    </div>

    <div v-if="chargement" class="card text-muted" role="status">
      Chargement du référentiel pédagogique...
    </div>

    <template v-else>
      <!-- Onglets principaux -->
      <div class="choix" role="tablist" aria-label="Sections du référentiel pédagogique">
        <button
          type="button"
          role="tab"
          :aria-selected="onglet === 'groupes'"
          :class="['choix-btn', { actif: onglet === 'groupes' }]"
          @click="choisirOnglet('groupes')"
        >
          <span class="choix-nb">{{ groupes.length }}</span>
          <span>Groupes</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="onglet === 'modules'"
          :class="['choix-btn', { actif: onglet === 'modules' }]"
          @click="choisirOnglet('modules')"
        >
          <span class="choix-nb">{{ modules.length }}</span>
          <span>Modules</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="onglet === 'rattachements'"
          :class="['choix-btn', { actif: onglet === 'rattachements' }]"
          @click="choisirOnglet('rattachements')"
        >
          <span class="choix-nb">{{ rattachements.length }}</span>
          <span>
            Rattachements
            <small v-if="nbModulesSansEnseignant > 0" class="tab-sub">
              ({{ nbModulesSansEnseignant }} sans ens.)
            </small>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="onglet === 'filieres'"
          :class="['choix-btn', { actif: onglet === 'filieres' }]"
          @click="choisirOnglet('filieres')"
        >
          <span class="choix-nb">{{ filieresStats.length }}</span>
          <span>Filières & options</span>
        </button>
      </div>

      <!-- ============================================================ -->
      <!-- ONGLET 1 : GROUPES                                           -->
      <!-- ============================================================ -->
      <div v-if="onglet === 'groupes'" class="card" role="tabpanel">
        <div class="flex-between" style="margin-bottom: 1rem">
          <h2 style="margin: 0">Groupes ({{ groupesFiltres.length }})</h2>
          <button
            type="button"
            class="btn-primary"
            @click="afficherFormGroupe = !afficherFormGroupe"
          >
            {{ afficherFormGroupe ? 'Fermer le formulaire' : '+ Nouveau groupe' }}
          </button>
        </div>

        <!-- Création d'un groupe -->
        <form
          v-if="afficherFormGroupe"
          class="sub-card"
          style="margin-bottom: 1rem"
          @submit.prevent="creerGroupe"
        >
          <h3 style="margin-top: 0; font-size: 1rem">Ajouter un groupe</h3>
          <div class="grid-3">
            <div class="form-group" style="margin-bottom: 0">
              <label for="grp-nom">Nom du groupe *</label>
              <input
                id="grp-nom"
                v-model="nouveauGroupe.nom"
                type="text"
                class="form-control"
                placeholder="ex. GI-2A, IDIA-2A, GIIA"
                required
              />
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="grp-filiere">Filière</label>
              <select
                id="grp-filiere"
                v-model="nouveauGroupe.filiere"
                class="form-control"
              >
                <option value="">Non classé</option>
                <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
                <option :value="NOUVELLE_FILIERE">+ Nouvelle filière…</option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="grp-annee">Année d’étude</label>
              <select id="grp-annee" v-model="nouveauGroupe.annee" class="form-control">
                <option :value="null">Non précisée</option>
                <option v-for="a in ANNEES_CHOIX" :key="a" :value="a">{{ libelleAnnee(a) }}</option>
              </select>
            </div>

            <div
              v-if="Number(nouveauGroupe.annee) >= 2 && optionsPourNouveauGroupe.length > 0"
              class="form-group"
              style="margin-bottom: 0"
            >
              <label for="grp-option">Option</label>
              <select id="grp-option" v-model="nouveauGroupe.option" class="form-control">
                <option value="">Aucune option</option>
                <option v-for="o in optionsPourNouveauGroupe" :key="o" :value="o">
                  {{ libelleOption(o) }}
                </option>
              </select>
            </div>
          </div>

          <div
            v-if="nouveauGroupe.filiere === NOUVELLE_FILIERE"
            class="form-group"
            style="margin-top: 0.75rem; margin-bottom: 0"
          >
            <label for="grp-nouvelle-filiere">Nom de la nouvelle filière *</label>
            <input
              id="grp-nouvelle-filiere"
              v-model="nouveauGroupe.nouvelleFiliere"
              type="text"
              class="form-control"
              placeholder="ex. Génie Civil"
              required
            />
            <p v-if="conflitFiliereNouveauGroupe" class="field-error">
              Une filière similaire existe déjà : « {{ conflitFiliereNouveauGroupe }} ».
              Sélectionnez-la dans la liste pour éviter les doublons.
            </p>
          </div>

          <div class="flex-wrap" style="margin-top: 1rem">
            <button
              type="submit"
              class="btn-primary"
              :disabled="enregistrement || Boolean(conflitFiliereNouveauGroupe)"
            >
              Enregistrer le groupe
            </button>
            <button type="button" class="btn-secondary" @click="afficherFormGroupe = false">
              Annuler
            </button>
          </div>
        </form>

        <!-- Filtres Groupes -->
        <div class="filtres" style="margin-bottom: 0.75rem">
          <input
            v-model="filtreGroupeRecherche"
            type="search"
            class="form-control"
            placeholder="Rechercher un groupe (nom, filière, option)…"
            aria-label="Rechercher un groupe"
          />
          <select
            v-model="filtreGroupeFiliere"
            class="form-control"
            aria-label="Filtrer les groupes par filière"
          >
            <option value="">Toutes les filières</option>
            <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
            <option v-if="groupes.some((g) => !g.filiere)" :value="SANS_FILIERE">
              {{ SANS_FILIERE }}
            </option>
          </select>
          <select
            v-model="filtreGroupeAnnee"
            class="form-control"
            aria-label="Filtrer les groupes par année"
          >
            <option value="">Toutes les années</option>
            <option v-for="a in anneesDisponibles" :key="a" :value="String(a)">
              {{ libelleAnnee(a) }}
            </option>
          </select>
          <select
            v-model="filtreGroupeOption"
            class="form-control"
            aria-label="Filtrer les groupes par option"
          >
            <option value="">Toutes les options</option>
            <option v-for="o in optionsDisponiblesGlobal" :key="o" :value="o">
              {{ libelleOption(o) }}
            </option>
            <option :value="AUCUNE">Sans option</option>
          </select>
          <button
            v-if="filtresGroupesActifs"
            type="button"
            class="btn-secondary"
            @click="reinitialiserFiltresGroupes"
          >
            Réinitialiser
          </button>
        </div>

        <div v-if="groupesFiltres.length === 0" class="empty-state">
          <p class="text-muted" style="margin: 0">Aucun groupe ne correspond aux critères.</p>
          <button
            v-if="filtresGroupesActifs"
            type="button"
            class="btn-secondary btn-xs"
            style="margin-top: 0.5rem"
            @click="reinitialiserFiltresGroupes"
          >
            Effacer les filtres
          </button>
        </div>

        <div v-else class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Groupe</th>
                <th>Filière</th>
                <th>Année</th>
                <th>Option</th>
                <th class="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="g in groupesFiltres" :key="g.id">
                <td>
                  <strong>{{ g.nom }}</strong>
                </td>
                <td>
                  <span v-if="g.filiere">{{ g.filiere }}</span>
                  <span v-else class="badge badge-danger">{{ SANS_FILIERE }}</span>
                </td>
                <td>{{ libelleAnnee(g.annee) }}</td>
                <td>
                  <span v-if="g.option" class="badge badge-info">{{ g.option }}</span>
                  <span v-else class="text-muted">—</span>
                </td>
                <td>
                  <div class="flex-wrap">
                    <button
                      type="button"
                      class="btn-secondary btn-xs"
                      @click="ouvrirEditionGroupe(g)"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      class="btn-danger btn-xs"
                      @click="demanderSuppression('groupes', g)"
                    >
                      Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ============================================================ -->
      <!-- ONGLET 2 : MODULES                                           -->
      <!-- ============================================================ -->
      <div v-else-if="onglet === 'modules'" class="card" role="tabpanel">
        <div class="flex-between" style="margin-bottom: 1rem">
          <h2 style="margin: 0">Modules ({{ paginationModules.total }})</h2>
          <button
            type="button"
            class="btn-primary"
            @click="afficherFormModule = !afficherFormModule"
          >
            {{ afficherFormModule ? 'Fermer le formulaire' : '+ Nouveau module' }}
          </button>
        </div>

        <!-- Création d'un module -->
        <form
          v-if="afficherFormModule"
          class="sub-card"
          style="margin-bottom: 1rem"
          @submit.prevent="creerModule"
        >
          <h3 style="margin-top: 0; font-size: 1rem">Ajouter un module</h3>
          <div class="grid-3">
            <div class="form-group" style="margin-bottom: 0">
              <label for="mod-code">Code *</label>
              <input
                id="mod-code"
                v-model="nouveauModule.code"
                type="text"
                class="form-control mono"
                placeholder="ex. GI2-S3-M1 ou IDIA2-S4-M1"
                required
              />
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="mod-intitule">Intitulé *</label>
              <input
                id="mod-intitule"
                v-model="nouveauModule.intitule"
                type="text"
                class="form-control"
                placeholder="Nom complet du module"
                required
              />
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="mod-semestre">Semestre</label>
              <select
                id="mod-semestre"
                v-model="nouveauModule.semestre"
                class="form-control"
              >
                <option value="">Non précisé</option>
                <option v-for="s in optionsSemestresForm" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="mod-filiere">Filière</label>
              <select id="mod-filiere" v-model="nouveauModule.filiere" class="form-control">
                <option value="">Non classé</option>
                <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
                <option :value="NOUVELLE_FILIERE">+ Nouvelle filière…</option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="mod-annee">Année d’étude</label>
              <select id="mod-annee" v-model="nouveauModule.annee" class="form-control">
                <option :value="null">Non précisée</option>
                <option v-for="a in ANNEES_CHOIX" :key="a" :value="a">{{ libelleAnnee(a) }}</option>
              </select>
            </div>

            <div
              v-if="Number(nouveauModule.annee) >= 2 && optionsPourNouveauModule.length > 0"
              class="form-group"
              style="margin-bottom: 0"
            >
              <label for="mod-option">Option</label>
              <select id="mod-option" v-model="nouveauModule.option" class="form-control">
                <option value="">Tronc commun (toutes options)</option>
                <option v-for="o in optionsPourNouveauModule" :key="o" :value="o">
                  {{ libelleOption(o) }}
                </option>
              </select>
            </div>
          </div>

          <div
            v-if="nouveauModule.filiere === NOUVELLE_FILIERE"
            class="form-group"
            style="margin-top: 0.75rem; margin-bottom: 0"
          >
            <label for="mod-nouvelle-filiere">Nom de la nouvelle filière *</label>
            <input
              id="mod-nouvelle-filiere"
              v-model="nouveauModule.nouvelleFiliere"
              type="text"
              class="form-control"
              placeholder="ex. Génie Industriel"
              required
            />
            <p v-if="conflitFiliereNouveauModule" class="field-error">
              Une filière similaire existe déjà : « {{ conflitFiliereNouveauModule }} ».
            </p>
          </div>

          <div class="flex-wrap" style="margin-top: 1rem">
            <button
              type="submit"
              class="btn-primary"
              :disabled="enregistrement || Boolean(conflitFiliereNouveauModule)"
            >
              Enregistrer le module
            </button>
            <button type="button" class="btn-secondary" @click="afficherFormModule = false">
              Annuler
            </button>
          </div>
        </form>

        <!-- Recherche & Filtres combinés Modules -->
        <div class="filtres" style="margin-bottom: 0.75rem">
          <input
            v-model="rechercheModule"
            type="search"
            class="form-control"
            placeholder="Rechercher par nom ou code du module…"
            aria-label="Rechercher un module par nom ou code"
          />

          <select
            v-model="filtreModuleFiliere"
            class="form-control"
            aria-label="Filtrer les modules par filière"
          >
            <option value="">Toutes les filières</option>
            <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
            <option v-if="modules.some((m) => !m.filiere)" :value="SANS_FILIERE">
              {{ SANS_FILIERE }}
            </option>
          </select>

          <select
            v-model="filtreModuleAnnee"
            class="form-control"
            aria-label="Filtrer les modules par année d'étude"
          >
            <option value="">Toutes les années</option>
            <option v-for="a in anneesDisponibles" :key="a" :value="String(a)">
              {{ libelleAnnee(a) }}
            </option>
          </select>

          <select
            v-model="filtreModuleOption"
            class="form-control"
            aria-label="Filtrer les modules par option"
          >
            <option value="">Toutes les options</option>
            <option v-for="o in optionsDisponiblesGlobal" :key="o" :value="o">
              {{ libelleOption(o) }}
            </option>
            <option :value="AUCUNE">Tronc commun / Sans option</option>
          </select>

          <select
            v-model="filtreModuleSemestre"
            class="form-control"
            aria-label="Filtrer les modules par semestre"
          >
            <option value="">Tous les semestres</option>
            <option v-for="s in semestresDisponibles" :key="s" :value="s">{{ s }}</option>
          </select>

          <button
            v-if="filtresModulesActifs"
            type="button"
            class="btn-secondary"
            @click="reinitialiserFiltresModules"
          >
            Réinitialiser
          </button>
        </div>

        <div class="flex-between text-muted" style="margin-bottom: 0.75rem; font-size: 0.92rem">
          <span aria-live="polite">
            <strong>{{ paginationModules.total }}</strong> résultat(s)
            <template v-if="paginationModules.total > 0">
              · Affichage {{ paginationModules.debut }}–{{ paginationModules.fin }}
            </template>
          </span>
          <span v-if="paginationModules.totalPages > 1">
            Page {{ paginationModules.page }} sur {{ paginationModules.totalPages }}
          </span>
        </div>

        <div v-if="paginationModules.total === 0" class="empty-state">
          <p class="text-muted" style="margin: 0">Aucun module ne correspond à votre recherche.</p>
          <button
            v-if="filtresModulesActifs"
            type="button"
            class="btn-secondary btn-xs"
            style="margin-top: 0.5rem"
            @click="reinitialiserFiltresModules"
          >
            Effacer les filtres
          </button>
        </div>

        <template v-else>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Intitulé</th>
                  <th>Filière</th>
                  <th>Année</th>
                  <th>Option</th>
                  <th>Semestre</th>
                  <th class="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in paginationModules.items" :key="m.id">
                  <td class="mono">
                    <strong>{{ m.code }}</strong>
                  </td>
                  <td>{{ m.intitule }}</td>
                  <td>
                    <span v-if="m.filiere">{{ m.filiere }}</span>
                    <span v-else class="badge badge-danger">{{ SANS_FILIERE }}</span>
                  </td>
                  <td>{{ libelleAnnee(m.annee) }}</td>
                  <td>
                    <span v-if="m.option" class="badge badge-info">{{ m.option }}</span>
                    <span v-else class="text-muted">
                      {{ Number(m.annee) > 1 ? 'Tronc commun' : '—' }}
                    </span>
                  </td>
                  <td>
                    <span v-if="m.semestre" class="badge badge-neutral">{{ m.semestre }}</span>
                    <span v-else class="text-muted">—</span>
                  </td>
                  <td>
                    <div class="flex-wrap">
                      <button
                        type="button"
                        class="btn-secondary btn-xs"
                        @click="ouvrirEditionModule(m)"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        class="btn-danger btn-xs"
                        @click="demanderSuppression('modules', m)"
                      >
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            v-if="paginationModules.totalPages > 1"
            class="pagination-bar"
            role="navigation"
            aria-label="Pagination des modules"
          >
            <button
              type="button"
              class="btn-secondary btn-xs"
              :disabled="paginationModules.page <= 1"
              @click="pageModules = paginationModules.page - 1"
            >
              ← Précédent
            </button>
            <span class="text-muted">
              Page {{ paginationModules.page }} / {{ paginationModules.totalPages }}
            </span>
            <button
              type="button"
              class="btn-secondary btn-xs"
              :disabled="paginationModules.page >= paginationModules.totalPages"
              @click="pageModules = paginationModules.page + 1"
            >
              Suivant →
            </button>
          </div>
        </template>
      </div>

      <!-- ============================================================ -->
      <!-- ONGLET 3 : RATTACHEMENTS (CENTRÉ MODULE + GROUPES)           -->
      <!-- ============================================================ -->
      <div v-else-if="onglet === 'rattachements'" class="card" role="tabpanel">
        <div class="flex-between" style="margin-bottom: 0.75rem">
          <div>
            <h2 style="margin: 0">Rattachements enseignant ↔ module ↔ groupes</h2>
            <p class="text-muted" style="margin: 0.25rem 0 0; font-size: 0.92rem">
              Affectez chaque enseignant à ses modules et aux groupes compatibles concernés.
            </p>
          </div>
          <div class="flex-wrap">
            <button
              type="button"
              class="badge badge-success badge-btn"
              title="Filtrer les modules affectés"
              @click="filtreRattStatut = filtreRattStatut === 'affecte' ? '' : 'affecte'"
            >
              {{ nbModulesAffectes }} affecté(s)
            </button>
            <button
              type="button"
              :class="[
                'badge badge-btn',
                nbModulesSansEnseignant > 0 ? 'badge-warning' : 'badge-neutral',
              ]"
              title="Filtrer les modules sans enseignant"
              @click="
                filtreRattStatut = filtreRattStatut === 'sans_enseignant' ? '' : 'sans_enseignant'
              "
            >
              {{ nbModulesSansEnseignant }} sans enseignant
            </button>
            <button
              type="button"
              class="btn-primary"
              @click="afficherFormRatt = !afficherFormRatt"
            >
              {{ afficherFormRatt ? 'Fermer l’ajout' : '+ Ajouter un rattachement' }}
            </button>
          </div>
        </div>

        <!-- Formulaire d'ajout de rattachement -->
        <form
          v-if="afficherFormRatt"
          class="sub-card"
          style="margin-bottom: 1rem"
          @submit.prevent="creerRattachement"
        >
          <h3 style="margin-top: 0; font-size: 1rem">
            Ajouter un rattachement enseignant ↔ module ↔ groupes
          </h3>
          <div class="grid-3">
            <div class="form-group" style="margin-bottom: 0">
              <label for="ajout-ratt-filiere">1. Filière</label>
              <select id="ajout-ratt-filiere" v-model="ajoutRatt.filiere" class="form-control">
                <option value="">Toutes les filières</option>
                <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
                <option v-if="modules.some((m) => !m.filiere)" :value="SANS_FILIERE">
                  {{ SANS_FILIERE }}
                </option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="ajout-ratt-annee">2. Année d’étude</label>
              <select id="ajout-ratt-annee" v-model="ajoutRatt.annee" class="form-control">
                <option value="">Toutes les années</option>
                <option v-for="a in anneesDisponibles" :key="a" :value="String(a)">
                  {{ libelleAnnee(a) }}
                </option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="ajout-ratt-rech">3. Rechercher un module</label>
              <input
                id="ajout-ratt-rech"
                v-model="ajoutRatt.recherche"
                type="search"
                class="form-control"
                placeholder="Nom ou code…"
              />
            </div>
          </div>

          <div class="grid-2" style="margin-top: 0.75rem">
            <div class="form-group" style="margin-bottom: 0">
              <label for="ajout-ratt-module">
                4. Module * ({{ modulesPourAjout.length }} disponible(s))
              </label>
              <select
                id="ajout-ratt-module"
                v-model="ajoutRatt.module"
                class="form-control"
                required
              >
                <option value="" disabled>
                  {{
                    modulesPourAjout.length === 0
                      ? 'Aucun module pour ces critères'
                      : 'Choisir un module'
                  }}
                </option>
                <option v-for="m in modulesPourAjout" :key="m.id" :value="m.id">
                  {{ m.code }}: {{ m.intitule }}
                  <template v-if="m.option"> [Option {{ m.option }}]</template>
                </option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom: 0">
              <label for="ajout-ratt-ens">5. Enseignant *</label>
              <select
                id="ajout-ratt-ens"
                v-model="ajoutRatt.enseignant"
                class="form-control"
                required
              >
                <option value="" disabled>Choisir un enseignant</option>
                <option v-for="e in enseignants" :key="e.id" :value="e.id">
                  {{ e.nom }} ({{ e.email }})
                </option>
              </select>
            </div>
          </div>

          <!-- 6. Groupes compatibles à affecter -->
          <div v-if="moduleAjoutSelectionne" style="margin-top: 0.75rem">
            <label style="font-weight: 600; font-size: 0.92rem; display: block; margin-bottom: 0.35rem">
              6. Groupes enseignés pour ce module *
            </label>
            <p
              v-if="moduleAjoutSelectionne.groupesCompatibles.length === 0"
              class="field-error"
              style="margin-top: 0"
            >
              Aucun groupe compatible existant pour ce module (vérifiez sa filière, son année et son
              option).
            </p>
            <div v-else class="group-checks">
              <label
                v-for="g in moduleAjoutSelectionne.groupesCompatibles"
                :key="g.id"
                class="group-check-chip"
              >
                <input v-model="ajoutRatt.groupes" type="checkbox" :value="g.id" />
                <span>
                  <strong>{{ g.nom }}</strong>
                  <small v-if="g.option" class="text-muted"> ({{ g.option }})</small>
                </span>
              </label>
            </div>
          </div>

          <p v-if="rattachementEstDoublon" class="field-error" style="margin-top: 0.5rem">
            Cet enseignant est déjà rattaché à ce module. Utilisez la liste ci-dessous pour modifier
            ses groupes ou le retirer.
          </p>

          <div class="flex-wrap" style="margin-top: 1rem">
            <button
              type="submit"
              class="btn-primary"
              :disabled="ajoutRattDesactive"
            >
              Rattacher au module
            </button>
            <button type="button" class="btn-secondary" @click="afficherFormRatt = false">
              Annuler
            </button>
          </div>
        </form>

        <!-- Filtres principaux de gestion des rattachements -->
        <div class="filtres-ratt" style="margin-bottom: 0.75rem">
          <select
            v-model="filtreRattFiliere"
            class="form-control"
            aria-label="Sélectionner une filière"
          >
            <option value="">Toutes les filières</option>
            <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
            <option v-if="modules.some((m) => !m.filiere)" :value="SANS_FILIERE">
              {{ SANS_FILIERE }}
            </option>
          </select>

          <select
            v-model="filtreRattAnnee"
            class="form-control"
            aria-label="Sélectionner une année d'étude"
          >
            <option value="">Toutes les années</option>
            <option v-for="a in anneesDisponibles" :key="a" :value="String(a)">
              {{ libelleAnnee(a) }}
            </option>
          </select>

          <select
            v-model="filtreRattOption"
            class="form-control"
            aria-label="Filtrer par option"
          >
            <option value="">Toutes les options</option>
            <option v-for="o in optionsDisponiblesGlobal" :key="o" :value="o">
              {{ libelleOption(o) }}
            </option>
            <option :value="AUCUNE">Tronc commun / Sans option</option>
          </select>

          <input
            v-model="filtreRattRecherche"
            type="search"
            class="form-control"
            placeholder="Rechercher un module (nom ou code)…"
            aria-label="Rechercher un module"
          />

          <select
            v-model="filtreRattEnseignant"
            class="form-control"
            aria-label="Filtrer par enseignant"
          >
            <option value="">Tous les enseignants</option>
            <option v-for="e in enseignants" :key="e.id" :value="e.id">{{ e.nom }}</option>
          </select>

          <select
            v-model="filtreRattStatut"
            class="form-control"
            aria-label="Filtrer par statut d'affectation"
          >
            <option value="">Tous les statuts</option>
            <option value="affecte">Affecté</option>
            <option value="sans_enseignant">Sans enseignant</option>
          </select>

          <button
            v-if="filtresRattActifs"
            type="button"
            class="btn-secondary"
            @click="reinitialiserFiltresRatt"
          >
            Réinitialiser
          </button>
        </div>

        <div class="flex-between text-muted" style="margin-bottom: 0.75rem; font-size: 0.92rem">
          <span aria-live="polite">
            <strong>{{ paginationRatt.total }}</strong> module(s) affiché(s)
            <template v-if="paginationRatt.total > 0">
              · {{ paginationRatt.debut }}–{{ paginationRatt.fin }}
            </template>
          </span>
          <span v-if="paginationRatt.totalPages > 1">
            Page {{ paginationRatt.page }} sur {{ paginationRatt.totalPages }}
          </span>
        </div>

        <div v-if="paginationRatt.total === 0" class="empty-state">
          <p class="text-muted" style="margin: 0">
            Aucun module ne correspond aux filtres sélectionnés.
          </p>
          <button
            v-if="filtresRattActifs"
            type="button"
            class="btn-secondary btn-xs"
            style="margin-top: 0.5rem"
            @click="reinitialiserFiltresRatt"
          >
            Effacer les filtres
          </button>
        </div>

        <template v-else>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Enseignant(s) & groupes affectés</th>
                  <th>Statut</th>
                  <th class="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in paginationRatt.items" :key="m.id">
                  <td>
                    <div>
                      <strong class="mono">{{ m.code }}</strong>
                      <span v-if="m.intitule">: {{ m.intitule }}</span>
                    </div>
                    <div class="text-muted" style="font-size: 0.84rem">
                      {{ m.filiereAffichee }}
                      <template v-if="m.annee"> · {{ libelleAnnee(m.annee) }}</template>
                      <template v-if="m.option"> · Option {{ m.option }}</template>
                      <template v-if="m.semestre"> · {{ m.semestre }}</template>
                    </div>
                  </td>

                  <td>
                    <!-- Mode modification en ligne -->
                    <template v-if="editionRatt.moduleId === m.id">
                      <div v-if="m.rattachements.length <= 1">
                        <select
                          v-model="editionRatt.enseignantId"
                          class="form-control"
                          style="min-width: 220px; margin-bottom: 0.5rem"
                          aria-label="Nouvel enseignant du module"
                        >
                          <option value="">— Sans enseignant (retirer) —</option>
                          <option v-for="e in enseignants" :key="e.id" :value="e.id">
                            {{ e.nom }}
                          </option>
                        </select>
                        <div
                          v-if="editionRatt.enseignantId && m.groupesCompatibles.length > 0"
                          class="group-checks"
                        >
                          <label
                            v-for="g in m.groupesCompatibles"
                            :key="g.id"
                            class="group-check-chip"
                          >
                            <input
                              v-model="editionRatt.groupesIds"
                              type="checkbox"
                              :value="g.id"
                            />
                            <span>{{ g.nom }}</span>
                          </label>
                        </div>
                      </div>

                      <div v-else class="multi-ens">
                        <div
                          v-for="r in m.rattachements"
                          :key="r.id"
                          style="margin-bottom: 0.5rem"
                        >
                          <div class="flex-wrap">
                            <span class="badge badge-info" style="gap: 0.35rem">
                              {{ r.enseignantNom }}
                              <button
                                type="button"
                                class="chip-remove"
                                :aria-label="`Retirer ${r.enseignantNom}`"
                                @click="retirerRattachementUnique(r, m)"
                              >
                                ×
                              </button>
                            </span>
                            <span
                              v-for="gNom in r.groupesNoms"
                              :key="gNom"
                              class="badge badge-neutral"
                            >
                              {{ gNom }}
                            </span>
                          </div>
                        </div>
                        <div class="flex-wrap">
                          <select
                            v-model="editionRatt.enseignantAjoutId"
                            class="form-control"
                            style="min-width: 200px"
                            aria-label="Ajouter un enseignant au module"
                          >
                            <option value="">+ Ajouter un enseignant…</option>
                            <option
                              v-for="e in enseignants"
                              :key="e.id"
                              :value="e.id"
                              :disabled="m.enseignantIds.includes(e.id)"
                            >
                              {{ e.nom }}
                            </option>
                          </select>
                        </div>
                        <div
                          v-if="editionRatt.enseignantAjoutId && m.groupesCompatibles.length > 0"
                          class="group-checks"
                          style="margin-top: 0.4rem"
                        >
                          <label
                            v-for="g in m.groupesCompatibles"
                            :key="g.id"
                            class="group-check-chip"
                          >
                            <input
                              v-model="editionRatt.groupesAjoutIds"
                              type="checkbox"
                              :value="g.id"
                            />
                            <span>{{ g.nom }}</span>
                          </label>
                        </div>
                      </div>
                    </template>

                    <!-- Mode lecture -->
                    <template v-else>
                      <span v-if="m.rattachements.length === 0" class="text-muted">
                        Aucun enseignant
                      </span>
                      <div v-else class="ratt-list">
                        <div v-for="r in m.rattachements" :key="r.id" class="ratt-item">
                          <strong>{{ r.enseignantNom }}</strong>
                          <span class="text-muted" style="font-size: 0.82rem; margin-left: 0.35rem">
                            ({{ r.enseignantEmail }})
                          </span>
                          <div class="flex-wrap" style="margin-top: 0.25rem">
                            <span
                              v-for="gNom in r.groupesNoms"
                              :key="gNom"
                              class="badge badge-info"
                            >
                              {{ gNom }}
                            </span>
                            <span
                              v-if="r.groupesNoms.length === 0"
                              class="badge badge-warning"
                            >
                              Aucun groupe affecté
                            </span>
                          </div>
                        </div>
                      </div>
                    </template>
                  </td>

                  <td>
                    <span
                      :class="[
                        'badge',
                        m.statut === 'affecte' ? 'badge-success' : 'badge-warning',
                      ]"
                    >
                      {{ m.statut === 'affecte' ? 'Affecté' : 'Sans enseignant' }}
                    </span>
                  </td>

                  <td>
                    <div v-if="editionRatt.moduleId === m.id" class="flex-wrap">
                      <button
                        v-if="m.rattachements.length <= 1"
                        type="button"
                        class="btn-primary btn-xs"
                        :disabled="enregistrement"
                        @click="enregistrerEditionRatt(m)"
                      >
                        Enregistrer
                      </button>
                      <button
                        v-else-if="editionRatt.enseignantAjoutId"
                        type="button"
                        class="btn-primary btn-xs"
                        :disabled="enregistrement"
                        @click="ajouterCoEnseignant(m)"
                      >
                        Ajouter
                      </button>
                      <button
                        type="button"
                        class="btn-secondary btn-xs"
                        @click="annulerEditionRatt"
                      >
                        {{ m.rattachements.length > 1 ? 'Fermer' : 'Annuler' }}
                      </button>
                    </div>
                    <div v-else class="flex-wrap">
                      <button
                        type="button"
                        class="btn-secondary btn-xs"
                        @click="commencerEditionRatt(m)"
                      >
                        Modifier
                      </button>
                      <button
                        v-if="m.rattachements.length > 0"
                        type="button"
                        class="btn-danger btn-xs"
                        @click="demanderRetraitEnseignant(m)"
                      >
                        Retirer
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            v-if="paginationRatt.totalPages > 1"
            class="pagination-bar"
            role="navigation"
            aria-label="Pagination des rattachements"
          >
            <button
              type="button"
              class="btn-secondary btn-xs"
              :disabled="paginationRatt.page <= 1"
              @click="pageRatt = paginationRatt.page - 1"
            >
              ← Précédent
            </button>
            <span class="text-muted">
              Page {{ paginationRatt.page }} / {{ paginationRatt.totalPages }}
            </span>
            <button
              type="button"
              class="btn-secondary btn-xs"
              :disabled="paginationRatt.page >= paginationRatt.totalPages"
              @click="pageRatt = paginationRatt.page + 1"
            >
              Suivant →
            </button>
          </div>
        </template>
      </div>

      <!-- ============================================================ -->
      <!-- ONGLET 4 : FILIÈRES & OPTIONS                                -->
      <!-- ============================================================ -->
      <div v-else class="card" role="tabpanel">
        <div class="flex-between" style="margin-bottom: 1rem">
          <div>
            <h2 style="margin: 0">Filières et options ({{ filieresDetaillees.length }})</h2>
            <p class="text-muted" style="margin: 0.25rem 0 0; font-size: 0.92rem">
              Vue structurée par filière, année universitaire, option et groupes associés.
            </p>
          </div>
          <button
            type="button"
            class="btn-secondary"
            :disabled="filieresStats.length === 0"
            @click="ouvrirModalRenommer"
          >
            Renommer une filière
          </button>
        </div>

        <div v-if="filieresDetaillees.length === 0" class="text-muted">
          Aucune filière configurée.
        </div>

        <div v-else class="filieres-grid">
          <div v-for="fil in filieresDetaillees" :key="fil.nom" class="sub-card">
            <div class="flex-between" style="margin-bottom: 0.65rem">
              <h3 style="margin: 0; font-size: 1.05rem">{{ fil.nom }}</h3>
              <div class="flex-wrap">
                <span class="badge badge-info">{{ fil.nbGroupes }} groupe(s)</span>
                <span class="badge badge-neutral">{{ fil.nbModules }} module(s)</span>
              </div>
            </div>

            <div class="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Année</th>
                    <th>Option</th>
                    <th>Groupes</th>
                    <th>Modules</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="ligne in fil.lignes" :key="`${fil.nom}-${ligne.annee}-${ligne.option}`">
                    <td>{{ libelleAnnee(ligne.annee) }}</td>
                    <td>
                      <span v-if="ligne.option" class="badge badge-info">
                        {{ libelleOption(ligne.option) }}
                      </span>
                      <span v-else class="text-muted">
                        {{ ligne.annee === 1 ? 'Aucune (promotion unique)' : 'Aucune / Tronc commun' }}
                      </span>
                    </td>
                    <td>
                      <span v-for="g in ligne.groupes" :key="g" class="badge badge-neutral" style="margin-right: 0.25rem">
                        {{ g }}
                      </span>
                      <span v-if="ligne.groupes.length === 0" class="text-muted">—</span>
                    </td>
                    <td>{{ ligne.nbModules }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ============================================================ -->
    <!-- MODALE : MODIFIER UN GROUPE                                  -->
    <!-- ============================================================ -->
    <div
      v-if="editionGroupe.ouvert"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-edit-groupe"
    >
      <form class="card dialog-box" @submit.prevent="enregistrerGroupe">
        <h3 id="titre-edit-groupe" style="margin-top: 0">Modifier le groupe</h3>

        <div class="form-group">
          <label for="edit-grp-nom">Nom du groupe *</label>
          <input
            id="edit-grp-nom"
            v-model="editionGroupe.nom"
            type="text"
            class="form-control"
            required
          />
        </div>

        <div class="form-group">
          <label for="edit-grp-filiere">Filière</label>
          <select id="edit-grp-filiere" v-model="editionGroupe.filiere" class="form-control">
            <option value="">Non classé</option>
            <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
            <option :value="NOUVELLE_FILIERE">+ Nouvelle filière…</option>
          </select>
        </div>

        <div v-if="editionGroupe.filiere === NOUVELLE_FILIERE" class="form-group">
          <label for="edit-grp-nouvelle-filiere">Nom de la nouvelle filière *</label>
          <input
            id="edit-grp-nouvelle-filiere"
            v-model="editionGroupe.nouvelleFiliere"
            type="text"
            class="form-control"
            required
          />
          <p v-if="conflitFiliereEditionGroupe" class="field-error">
            Une filière similaire existe déjà : « {{ conflitFiliereEditionGroupe }} ».
          </p>
        </div>

        <div class="grid-2">
          <div class="form-group" style="margin-bottom: 0">
            <label for="edit-grp-annee">Année d’étude</label>
            <select id="edit-grp-annee" v-model="editionGroupe.annee" class="form-control">
              <option :value="null">Non précisée</option>
              <option v-for="a in ANNEES_CHOIX" :key="a" :value="a">{{ libelleAnnee(a) }}</option>
            </select>
          </div>

          <div
            v-if="Number(editionGroupe.annee) >= 2 && optionsPourEditionGroupe.length > 0"
            class="form-group"
            style="margin-bottom: 0"
          >
            <label for="edit-grp-option">Option</label>
            <select id="edit-grp-option" v-model="editionGroupe.option" class="form-control">
              <option value="">Aucune option</option>
              <option v-for="o in optionsPourEditionGroupe" :key="o" :value="o">
                {{ libelleOption(o) }}
              </option>
            </select>
          </div>
        </div>

        <div class="flex-wrap" style="justify-content: flex-end; margin-top: 1.25rem">
          <button type="button" class="btn-secondary" @click="editionGroupe.ouvert = false">
            Annuler
          </button>
          <button
            type="submit"
            class="btn-primary"
            :disabled="enregistrement || Boolean(conflitFiliereEditionGroupe)"
          >
            Enregistrer
          </button>
        </div>
      </form>
    </div>

    <!-- ============================================================ -->
    <!-- MODALE : MODIFIER UN MODULE                                  -->
    <!-- ============================================================ -->
    <div
      v-if="editionModule.ouvert"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-edit-module"
    >
      <form class="card dialog-box" @submit.prevent="enregistrerModule">
        <h3 id="titre-edit-module" style="margin-top: 0">Modifier le module</h3>

        <div class="form-group">
          <label for="edit-mod-code">Code *</label>
          <input
            id="edit-mod-code"
            v-model="editionModule.code"
            type="text"
            class="form-control mono"
            required
          />
        </div>

        <div class="form-group">
          <label for="edit-mod-intitule">Intitulé *</label>
          <input
            id="edit-mod-intitule"
            v-model="editionModule.intitule"
            type="text"
            class="form-control"
            required
          />
        </div>

        <div class="form-group">
          <label for="edit-mod-filiere">Filière</label>
          <select id="edit-mod-filiere" v-model="editionModule.filiere" class="form-control">
            <option value="">Non classé</option>
            <option v-for="f in filieresConnues" :key="f" :value="f">{{ f }}</option>
            <option :value="NOUVELLE_FILIERE">+ Nouvelle filière…</option>
          </select>
        </div>

        <div v-if="editionModule.filiere === NOUVELLE_FILIERE" class="form-group">
          <label for="edit-mod-nouvelle-filiere">Nom de la nouvelle filière *</label>
          <input
            id="edit-mod-nouvelle-filiere"
            v-model="editionModule.nouvelleFiliere"
            type="text"
            class="form-control"
            required
          />
          <p v-if="conflitFiliereEditionModule" class="field-error">
            Une filière similaire existe déjà : « {{ conflitFiliereEditionModule }} ».
          </p>
        </div>

        <div class="grid-2">
          <div class="form-group" style="margin-bottom: 0">
            <label for="edit-mod-annee">Année d’étude</label>
            <select id="edit-mod-annee" v-model="editionModule.annee" class="form-control">
              <option :value="null">Non précisée</option>
              <option v-for="a in ANNEES_CHOIX" :key="a" :value="a">{{ libelleAnnee(a) }}</option>
            </select>
          </div>

          <div class="form-group" style="margin-bottom: 0">
            <label for="edit-mod-semestre">Semestre</label>
            <select id="edit-mod-semestre" v-model="editionModule.semestre" class="form-control">
              <option value="">Non précisé</option>
              <option v-for="s in optionsSemestresForm" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
        </div>

        <div
          v-if="Number(editionModule.annee) >= 2 && optionsPourEditionModule.length > 0"
          class="form-group"
          style="margin-top: 0.75rem; margin-bottom: 0"
        >
          <label for="edit-mod-option">Option</label>
          <select id="edit-mod-option" v-model="editionModule.option" class="form-control">
            <option value="">Tronc commun (toutes options)</option>
            <option v-for="o in optionsPourEditionModule" :key="o" :value="o">
              {{ libelleOption(o) }}
            </option>
          </select>
        </div>

        <div class="flex-wrap" style="justify-content: flex-end; margin-top: 1.25rem">
          <button type="button" class="btn-secondary" @click="editionModule.ouvert = false">
            Annuler
          </button>
          <button
            type="submit"
            class="btn-primary"
            :disabled="enregistrement || Boolean(conflitFiliereEditionModule)"
          >
            Enregistrer
          </button>
        </div>
      </form>
    </div>

    <!-- ============================================================ -->
    <!-- MODALE : RENOMMER UNE FILIÈRE                                -->
    <!-- ============================================================ -->
    <div
      v-if="modalRenommer.ouvert"
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-renommer-filiere"
    >
      <form class="card dialog-box" @submit.prevent="renommerFiliere">
        <h3 id="titre-renommer-filiere" style="margin-top: 0">Renommer une filière</h3>
        <p class="text-muted" style="margin-top: 0; font-size: 0.92rem">
          Tous les groupes et modules associés seront mis à jour en une seule opération sécurisée,
          sans perte de relation.
        </p>

        <div class="form-group">
          <label for="ren-ancien">Filière à renommer *</label>
          <select id="ren-ancien" v-model="modalRenommer.ancienNom" class="form-control" required>
            <option v-for="f in filieresStats" :key="f.nom" :value="f.nom">
              {{ f.nom }} ({{ f.nbGroupes }} groupe(s), {{ f.nbModules }} module(s))
            </option>
          </select>
        </div>

        <div class="form-group">
          <label for="ren-nouveau">Nouveau nom *</label>
          <input
            id="ren-nouveau"
            v-model="modalRenommer.nouveauNom"
            type="text"
            class="form-control"
            maxlength="120"
            required
          />
          <p v-if="conflitRenommage" class="field-error">
            Une autre filière porte déjà ce nom : « {{ conflitRenommage }} ».
          </p>
        </div>

        <div v-if="statsFiliereSelectionnee" class="alert alert-info" style="margin-bottom: 0">
          Impact : <strong>{{ statsFiliereSelectionnee.nbGroupes }}</strong> groupe(s) et
          <strong>{{ statsFiliereSelectionnee.nbModules }}</strong> module(s) seront mis à jour.
        </div>

        <div class="flex-wrap" style="justify-content: flex-end; margin-top: 1.25rem">
          <button type="button" class="btn-secondary" @click="modalRenommer.ouvert = false">
            Annuler
          </button>
          <button type="submit" class="btn-primary" :disabled="renommageDesactive">
            Renommer la filière
          </button>
        </div>
      </form>
    </div>

    <!-- ============================================================ -->
    <!-- CONFIRMATION DE SUPPRESSION                                  -->
    <!-- ============================================================ -->
    <ConfirmDialog
      :ouvert="confirmDialog.ouvert"
      :titre="confirmDialog.titre"
      :message="confirmDialog.message"
      :label-confirmer="confirmDialog.labelConfirmer"
      danger
      @confirmer="executerConfirmation"
      @annuler="confirmDialog.ouvert = false"
    />
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { useToastStore } from '@/stores/toast.js'
import { AUCUNE, SANS_FILIERE, libelleAnnee } from '@/logic/utilisateurs.js'
import {
  PAR_PAGE_MODULES,
  construireModulesAvecRattachements,
  extraireAnnees,
  extraireFilieres,
  extraireOptions,
  extraireSemestres,
  filiereExisteDeja,
  filtrerGroupes,
  filtrerModules,
  filtrerModulesRattachements,
  formaterErreurPB,
  libelleOption,
  optionsDisponiblesPour,
  paginer,
  rattachementExiste,
  statsFilieres,
} from '@/logic/referentiel.js'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

const NOUVELLE_FILIERE = '__nouvelle_filiere__'
const ANNEES_CHOIX = [1, 2, 3, 4, 5, 6]
const SEMESTRES_BASE = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6']

const route = useRoute()
const toast = useToastStore()

const groupes = ref([])
const modules = ref([])
const enseignants = ref([])
const rattachements = ref([])
const chargement = ref(true)
const enregistrement = ref(false)
const erreur = ref('')

const ongletsValides = ['groupes', 'modules', 'rattachements', 'filieres']
const onglet = ref(
  ongletsValides.includes(route.query.onglet) ? String(route.query.onglet) : 'groupes',
)

// Formulaires d'ajout
const afficherFormGroupe = ref(false)
const nouveauGroupe = reactive({ nom: '', filiere: '', nouvelleFiliere: '', annee: null, option: '' })

const afficherFormModule = ref(false)
const nouveauModule = reactive({
  code: '',
  intitule: '',
  semestre: '',
  filiere: '',
  nouvelleFiliere: '',
  annee: null,
  option: '',
})

const afficherFormRatt = ref(false)
const ajoutRatt = reactive({
  filiere: '',
  annee: '',
  recherche: '',
  module: '',
  enseignant: '',
  groupes: [],
})

// Filtres Groupes
const filtreGroupeRecherche = ref('')
const filtreGroupeFiliere = ref('')
const filtreGroupeAnnee = ref('')
const filtreGroupeOption = ref('')

// Filtres & Pagination Modules
const rechercheModule = ref('')
const filtreModuleFiliere = ref('')
const filtreModuleAnnee = ref('')
const filtreModuleOption = ref('')
const filtreModuleSemestre = ref('')
const pageModules = ref(1)

// Filtres & Pagination Rattachements
const filtreRattFiliere = ref('')
const filtreRattAnnee = ref('')
const filtreRattOption = ref('')
const filtreRattRecherche = ref('')
const filtreRattEnseignant = ref('')
const filtreRattStatut = ref('')
const pageRatt = ref(1)

// Éditions / Modales
const editionGroupe = reactive({
  ouvert: false,
  id: '',
  nom: '',
  filiere: '',
  nouvelleFiliere: '',
  annee: null,
  option: '',
})

const editionModule = reactive({
  ouvert: false,
  id: '',
  code: '',
  intitule: '',
  semestre: '',
  filiere: '',
  nouvelleFiliere: '',
  annee: null,
  option: '',
})

const editionRatt = reactive({
  moduleId: '',
  enseignantId: '',
  groupesIds: [],
  enseignantAjoutId: '',
  groupesAjoutIds: [],
})

const modalRenommer = reactive({
  ouvert: false,
  ancienNom: '',
  nouveauNom: '',
})

const confirmDialog = reactive({
  ouvert: false,
  titre: '',
  message: '',
  labelConfirmer: 'Supprimer',
  action: null,
})

// Données dérivées
const filieresConnues = computed(() => extraireFilieres(groupes.value, modules.value))
const filieresStats = computed(() => statsFilieres(groupes.value, modules.value))
const semestresDisponibles = computed(() => extraireSemestres(modules.value))
const optionsSemestresForm = computed(() =>
  [...new Set([...SEMESTRES_BASE, ...semestresDisponibles.value])].sort((a, b) =>
    a.localeCompare(b, 'fr', { numeric: true }),
  ),
)
const anneesDisponibles = computed(() => extraireAnnees(groupes.value, modules.value))
const optionsDisponiblesGlobal = computed(() => extraireOptions(groupes.value, modules.value))

const optionsPourNouveauGroupe = computed(() =>
  optionsDisponiblesPour(nouveauGroupe.filiere, nouveauGroupe.annee, groupes.value, modules.value),
)
const optionsPourEditionGroupe = computed(() =>
  optionsDisponiblesPour(editionGroupe.filiere, editionGroupe.annee, groupes.value, modules.value),
)
const optionsPourNouveauModule = computed(() =>
  optionsDisponiblesPour(nouveauModule.filiere, nouveauModule.annee, groupes.value, modules.value),
)
const optionsPourEditionModule = computed(() =>
  optionsDisponiblesPour(editionModule.filiere, editionModule.annee, groupes.value, modules.value),
)

// Effacer l'option si on passe en 1re année ou sur une filière sans option
watch([() => nouveauGroupe.filiere, () => nouveauGroupe.annee], () => {
  if (Number(nouveauGroupe.annee) === 1 || !optionsPourNouveauGroupe.value.includes(nouveauGroupe.option)) {
    nouveauGroupe.option = ''
  }
})
watch([() => editionGroupe.filiere, () => editionGroupe.annee], () => {
  if (Number(editionGroupe.annee) === 1 || !optionsPourEditionGroupe.value.includes(editionGroupe.option)) {
    editionGroupe.option = ''
  }
})
watch([() => nouveauModule.filiere, () => nouveauModule.annee], () => {
  if (Number(nouveauModule.annee) === 1 || !optionsPourNouveauModule.value.includes(nouveauModule.option)) {
    nouveauModule.option = ''
  }
})
watch([() => editionModule.filiere, () => editionModule.annee], () => {
  if (Number(editionModule.annee) === 1 || !optionsPourEditionModule.value.includes(editionModule.option)) {
    editionModule.option = ''
  }
})

// Vérifications anti-doublons filière
const conflitFiliereNouveauGroupe = computed(() =>
  nouveauGroupe.filiere === NOUVELLE_FILIERE
    ? filiereExisteDeja(nouveauGroupe.nouvelleFiliere, filieresConnues.value)
    : null,
)
const conflitFiliereNouveauModule = computed(() =>
  nouveauModule.filiere === NOUVELLE_FILIERE
    ? filiereExisteDeja(nouveauModule.nouvelleFiliere, filieresConnues.value)
    : null,
)
const conflitFiliereEditionGroupe = computed(() =>
  editionGroupe.filiere === NOUVELLE_FILIERE
    ? filiereExisteDeja(editionGroupe.nouvelleFiliere, filieresConnues.value)
    : null,
)
const conflitFiliereEditionModule = computed(() =>
  editionModule.filiere === NOUVELLE_FILIERE
    ? filiereExisteDeja(editionModule.nouvelleFiliere, filieresConnues.value)
    : null,
)
const conflitRenommage = computed(() =>
  filiereExisteDeja(modalRenommer.nouveauNom, filieresConnues.value, modalRenommer.ancienNom),
)
const renommageDesactive = computed(
  () =>
    enregistrement.value ||
    !modalRenommer.nouveauNom.trim() ||
    modalRenommer.nouveauNom.trim() === modalRenommer.ancienNom ||
    Boolean(conflitRenommage.value),
)
const statsFiliereSelectionnee = computed(() =>
  filieresStats.value.find((f) => f.nom === modalRenommer.ancienNom) || null,
)

// Groupes filtrés
const groupesFiltres = computed(() =>
  filtrerGroupes(groupes.value, {
    recherche: filtreGroupeRecherche.value,
    filiere: filtreGroupeFiliere.value,
    annee: filtreGroupeAnnee.value,
    option: filtreGroupeOption.value,
  }),
)
const filtresGroupesActifs = computed(() =>
  Boolean(
    filtreGroupeRecherche.value ||
      filtreGroupeFiliere.value ||
      filtreGroupeAnnee.value ||
      filtreGroupeOption.value,
  ),
)

// Modules filtrés et paginés (25 / page)
const modulesFiltres = computed(() =>
  filtrerModules(modules.value, {
    recherche: rechercheModule.value,
    filiere: filtreModuleFiliere.value,
    annee: filtreModuleAnnee.value,
    option: filtreModuleOption.value,
    semestre: filtreModuleSemestre.value,
  }),
)
const paginationModules = computed(() =>
  paginer(modulesFiltres.value, pageModules.value, PAR_PAGE_MODULES),
)
const filtresModulesActifs = computed(() =>
  Boolean(
    rechercheModule.value ||
      filtreModuleFiliere.value ||
      filtreModuleAnnee.value ||
      filtreModuleOption.value ||
      filtreModuleSemestre.value,
  ),
)

// Rattachements centrés module
const modulesAvecRattachements = computed(() =>
  construireModulesAvecRattachements(
    modules.value,
    rattachements.value,
    enseignants.value,
    groupes.value,
  ),
)
const nbModulesAffectes = computed(
  () => modulesAvecRattachements.value.filter((m) => m.statut === 'affecte').length,
)
const nbModulesSansEnseignant = computed(
  () => modulesAvecRattachements.value.filter((m) => m.statut === 'sans_enseignant').length,
)

const modulesRattFiltres = computed(() =>
  filtrerModulesRattachements(modulesAvecRattachements.value, {
    recherche: filtreRattRecherche.value,
    filiere: filtreRattFiliere.value,
    annee: filtreRattAnnee.value,
    option: filtreRattOption.value,
    enseignant: filtreRattEnseignant.value,
    statut: filtreRattStatut.value,
  }),
)
const paginationRatt = computed(() =>
  paginer(modulesRattFiltres.value, pageRatt.value, PAR_PAGE_MODULES),
)
const filtresRattActifs = computed(() =>
  Boolean(
    filtreRattFiliere.value ||
      filtreRattAnnee.value ||
      filtreRattOption.value ||
      filtreRattRecherche.value ||
      filtreRattEnseignant.value ||
      filtreRattStatut.value,
  ),
)

// Vue détaillée Filières & Options
const filieresDetaillees = computed(() =>
  filieresStats.value.map((fs) => {
    const grpsFil = groupes.value.filter((g) => g.filiere === fs.nom)
    const modsFil = modules.value.filter((m) => m.filiere === fs.nom)
    const cles = new Map()
    const keyOf = (annee, option) => `${annee || 0}::${option || ''}`
    const ensure = (annee, option) => {
      const k = keyOf(annee, option)
      if (!cles.has(k)) {
        cles.set(k, { annee: annee || 0, option: option || '', groupes: [], nbModules: 0 })
      }
      return cles.get(k)
    }
    for (const g of grpsFil) {
      ensure(g.annee, Number(g.annee) === 1 ? '' : g.option).groupes.push(g.nom)
    }
    for (const m of modsFil) {
      ensure(m.annee, Number(m.annee) === 1 ? '' : m.option).nbModules += 1
    }
    const lignes = [...cles.values()]
      .map((l) => ({ ...l, groupes: l.groupes.sort((a, b) => a.localeCompare(b, 'fr')) }))
      .sort((a, b) => a.annee - b.annee || a.option.localeCompare(b.option, 'fr'))
    return { ...fs, lignes }
  }),
)

// Formulaire d'ajout de rattachement
const modulesPourAjout = computed(() =>
  filtrerModulesRattachements(modulesAvecRattachements.value, {
    filiere: ajoutRatt.filiere,
    annee: ajoutRatt.annee,
    recherche: ajoutRatt.recherche,
  }),
)
const moduleAjoutSelectionne = computed(
  () => modulesAvecRattachements.value.find((m) => m.id === ajoutRatt.module) || null,
)
const rattachementEstDoublon = computed(() =>
  rattachementExiste(rattachements.value, ajoutRatt.enseignant, ajoutRatt.module),
)
const ajoutRattDesactive = computed(
  () =>
    enregistrement.value ||
    !ajoutRatt.module ||
    !ajoutRatt.enseignant ||
    rattachementEstDoublon.value ||
    (moduleAjoutSelectionne.value?.groupesCompatibles.length > 0 &&
      ajoutRatt.groupes.length === 0),
)

// Pré-sélectionner automatiquement les groupes compatibles lors du choix d'un module dans le formulaire d'ajout
watch(moduleAjoutSelectionne, (mod) => {
  if (!mod) {
    ajoutRatt.groupes = []
    return
  }
  ajoutRatt.groupes = mod.groupesCompatibles.map((g) => g.id)
})

watch([rechercheModule, filtreModuleFiliere, filtreModuleAnnee, filtreModuleOption, filtreModuleSemestre], () => {
  pageModules.value = 1
})
watch(
  [
    filtreRattFiliere,
    filtreRattAnnee,
    filtreRattOption,
    filtreRattRecherche,
    filtreRattEnseignant,
    filtreRattStatut,
  ],
  () => {
    pageRatt.value = 1
    annulerEditionRatt()
  },
)
watch(modulesPourAjout, (liste) => {
  if (ajoutRatt.module && !liste.some((m) => m.id === ajoutRatt.module)) {
    ajoutRatt.module = ''
  }
})

function choisirOnglet(cle) {
  onglet.value = cle
  annulerEditionRatt()
}

function reinitialiserFiltresGroupes() {
  filtreGroupeRecherche.value = ''
  filtreGroupeFiliere.value = ''
  filtreGroupeAnnee.value = ''
  filtreGroupeOption.value = ''
}

function reinitialiserFiltresModules() {
  rechercheModule.value = ''
  filtreModuleFiliere.value = ''
  filtreModuleAnnee.value = ''
  filtreModuleOption.value = ''
  filtreModuleSemestre.value = ''
  pageModules.value = 1
}

function reinitialiserFiltresRatt() {
  filtreRattFiliere.value = ''
  filtreRattAnnee.value = ''
  filtreRattOption.value = ''
  filtreRattRecherche.value = ''
  filtreRattEnseignant.value = ''
  filtreRattStatut.value = ''
  pageRatt.value = 1
}

async function charger(silencieux = false) {
  if (!silencieux) chargement.value = true
  erreur.value = ''
  try {
    const [g, m, u, r] = await Promise.all([
      pb.collection('groupes').getFullList({ sort: 'nom' }),
      pb.collection('modules').getFullList({ sort: 'code' }),
      pb.collection('users').getFullList({ filter: "role = 'enseignant'", sort: 'nom' }),
      pb.collection('enseignants_modules').getFullList(),
    ])
    groupes.value = g
    modules.value = m
    enseignants.value = u
    rattachements.value = r
  } catch (err) {
    erreur.value = formaterErreurPB(err)
  } finally {
    chargement.value = false
  }
}

function resoudreFiliere(valeurSelect, valeurNouvelle) {
  if (valeurSelect === NOUVELLE_FILIERE) return String(valeurNouvelle || '').trim()
  return String(valeurSelect || '').trim()
}

function nettoyerPayload(obj) {
  const copie = { ...obj }
  if (!copie.annee) delete copie.annee
  return copie
}

// CRUD Groupes
async function creerGroupe() {
  if (conflitFiliereNouveauGroupe.value) return
  erreur.value = ''
  enregistrement.value = true
  try {
    const filiere = resoudreFiliere(nouveauGroupe.filiere, nouveauGroupe.nouvelleFiliere)
    const option = Number(nouveauGroupe.annee) === 1 ? '' : String(nouveauGroupe.option || '').trim()
    await pb.collection('groupes').create(
      nettoyerPayload({
        nom: nouveauGroupe.nom.trim(),
        filiere,
        annee: nouveauGroupe.annee || null,
        option,
      }),
    )
    nouveauGroupe.nom = ''
    nouveauGroupe.filiere = ''
    nouveauGroupe.nouvelleFiliere = ''
    nouveauGroupe.annee = null
    nouveauGroupe.option = ''
    afficherFormGroupe.value = false
    toast.push('Groupe ajouté.', 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

function ouvrirEditionGroupe(g) {
  editionGroupe.id = g.id
  editionGroupe.nom = g.nom || ''
  editionGroupe.filiere = g.filiere || ''
  editionGroupe.nouvelleFiliere = ''
  editionGroupe.annee = g.annee || null
  editionGroupe.option = Number(g.annee) === 1 ? '' : g.option || ''
  editionGroupe.ouvert = true
}

async function enregistrerGroupe() {
  if (conflitFiliereEditionGroupe.value) return
  erreur.value = ''
  enregistrement.value = true
  try {
    const filiere = resoudreFiliere(editionGroupe.filiere, editionGroupe.nouvelleFiliere)
    const option = Number(editionGroupe.annee) === 1 ? '' : String(editionGroupe.option || '').trim()
    await pb.collection('groupes').update(editionGroupe.id, {
      nom: editionGroupe.nom.trim(),
      filiere,
      annee: editionGroupe.annee || null,
      option,
    })
    editionGroupe.ouvert = false
    toast.push('Groupe mis à jour.', 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

// CRUD Modules
async function creerModule() {
  if (conflitFiliereNouveauModule.value) return
  erreur.value = ''
  enregistrement.value = true
  try {
    const filiere = resoudreFiliere(nouveauModule.filiere, nouveauModule.nouvelleFiliere)
    const option = Number(nouveauModule.annee) === 1 ? '' : String(nouveauModule.option || '').trim()
    await pb.collection('modules').create(
      nettoyerPayload({
        code: nouveauModule.code.trim(),
        intitule: nouveauModule.intitule.trim(),
        semestre: nouveauModule.semestre.trim(),
        filiere,
        annee: nouveauModule.annee || null,
        option,
      }),
    )
    nouveauModule.code = ''
    nouveauModule.intitule = ''
    nouveauModule.semestre = ''
    nouveauModule.filiere = ''
    nouveauModule.nouvelleFiliere = ''
    nouveauModule.annee = null
    nouveauModule.option = ''
    afficherFormModule.value = false
    toast.push('Module ajouté.', 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

function ouvrirEditionModule(m) {
  editionModule.id = m.id
  editionModule.code = m.code || ''
  editionModule.intitule = m.intitule || ''
  editionModule.semestre = m.semestre || ''
  editionModule.filiere = m.filiere || ''
  editionModule.nouvelleFiliere = ''
  editionModule.annee = m.annee || null
  editionModule.option = Number(m.annee) === 1 ? '' : m.option || ''
  editionModule.ouvert = true
}

async function enregistrerModule() {
  if (conflitFiliereEditionModule.value) return
  erreur.value = ''
  enregistrement.value = true
  try {
    const filiere = resoudreFiliere(editionModule.filiere, editionModule.nouvelleFiliere)
    const option = Number(editionModule.annee) === 1 ? '' : String(editionModule.option || '').trim()
    await pb.collection('modules').update(editionModule.id, {
      code: editionModule.code.trim(),
      intitule: editionModule.intitule.trim(),
      semestre: editionModule.semestre.trim(),
      filiere,
      annee: editionModule.annee || null,
      option,
    })
    editionModule.ouvert = false
    toast.push('Module mis à jour.', 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

// CRUD Rattachements
async function creerRattachement() {
  if (rattachementEstDoublon.value) return
  erreur.value = ''
  enregistrement.value = true
  try {
    await pb.collection('enseignants_modules').create({
      enseignant: ajoutRatt.enseignant,
      module: ajoutRatt.module,
      groupes: ajoutRatt.groupes,
    })
    ajoutRatt.module = ''
    ajoutRatt.groupes = []
    toast.push('Rattachement enregistré.', 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

function commencerEditionRatt(m) {
  editionRatt.moduleId = m.id
  editionRatt.enseignantId = m.enseignantPrincipalId || ''
  const existant = m.rattachements[0]
  editionRatt.groupesIds = existant
    ? [...existant.groupesIds]
    : m.groupesCompatibles.map((g) => g.id)
  editionRatt.enseignantAjoutId = ''
  editionRatt.groupesAjoutIds = m.groupesCompatibles.map((g) => g.id)
}

function annulerEditionRatt() {
  editionRatt.moduleId = ''
  editionRatt.enseignantId = ''
  editionRatt.groupesIds = []
  editionRatt.enseignantAjoutId = ''
  editionRatt.groupesAjoutIds = []
}

async function enregistrerEditionRatt(m) {
  erreur.value = ''
  enregistrement.value = true
  try {
    const existant = m.rattachements[0] || null
    const cibleEns = editionRatt.enseignantId
    const compatiblesIds = new Set(m.groupesCompatibles.map((g) => g.id))
    const groupesValides = editionRatt.groupesIds.filter((gid) => compatiblesIds.has(gid))

    if (cibleEns && m.groupesCompatibles.length > 0 && groupesValides.length === 0) {
      erreur.value = `Sélectionnez au moins un groupe compatible pour le module ${m.code}.`
      toast.push(erreur.value, 'error')
      return
    }

    if (!existant && !cibleEns) {
      annulerEditionRatt()
      return
    }
    if (!existant && cibleEns) {
      await pb.collection('enseignants_modules').create({
        enseignant: cibleEns,
        module: m.id,
        groupes: groupesValides,
      })
      toast.push(`Enseignant affecté au module ${m.code}.`, 'success')
    } else if (existant && !cibleEns) {
      await pb.collection('enseignants_modules').delete(existant.id)
      toast.push(`Enseignant retiré du module ${m.code}.`, 'info')
    } else if (existant) {
      await pb.collection('enseignants_modules').update(existant.id, {
        enseignant: cibleEns,
        groupes: groupesValides,
      })
      toast.push(`Affectation mise à jour pour ${m.code}.`, 'success')
    }

    annulerEditionRatt()
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

async function ajouterCoEnseignant(m) {
  if (!editionRatt.enseignantAjoutId) return
  erreur.value = ''
  enregistrement.value = true
  try {
    const compatiblesIds = new Set(m.groupesCompatibles.map((g) => g.id))
    const groupesValides = editionRatt.groupesAjoutIds.filter((gid) => compatiblesIds.has(gid))
    if (m.groupesCompatibles.length > 0 && groupesValides.length === 0) {
      erreur.value = `Sélectionnez au moins un groupe compatible pour le module ${m.code}.`
      toast.push(erreur.value, 'error')
      return
    }
    await pb.collection('enseignants_modules').create({
      enseignant: editionRatt.enseignantAjoutId,
      module: m.id,
      groupes: groupesValides,
    })
    editionRatt.enseignantAjoutId = ''
    editionRatt.groupesAjoutIds = m.groupesCompatibles.map((g) => g.id)
    toast.push(`Enseignant ajouté au module ${m.code}.`, 'success')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

async function retirerRattachementUnique(ratt, m) {
  erreur.value = ''
  enregistrement.value = true
  try {
    await pb.collection('enseignants_modules').delete(ratt.id)
    toast.push(`${ratt.enseignantNom} retiré du module ${m.code}.`, 'info')
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

function demanderRetraitEnseignant(m) {
  const noms = m.rattachements.map((r) => r.enseignantNom).join(', ')
  confirmDialog.titre = 'Retirer l’affectation'
  confirmDialog.message = `Voulez-vous retirer ${noms} du module ${m.code} (${m.intitule}) ?`
  confirmDialog.labelConfirmer = 'Retirer'
  confirmDialog.action = async () => {
    for (const r of m.rattachements) {
      await pb.collection('enseignants_modules').delete(r.id)
    }
    toast.push(`Affectation retirée pour ${m.code}.`, 'info')
    await charger(true)
  }
  confirmDialog.ouvert = true
}

function demanderSuppression(collection, item) {
  if (collection === 'groupes') {
    confirmDialog.titre = 'Supprimer le groupe'
    confirmDialog.message = `Voulez-vous vraiment supprimer le groupe « ${item.nom} » ?`
  } else {
    confirmDialog.titre = 'Supprimer le module'
    confirmDialog.message = `Voulez-vous vraiment supprimer le module « ${item.code}: ${item.intitule} » ?`
  }
  confirmDialog.labelConfirmer = 'Supprimer'
  confirmDialog.action = async () => {
    const contexte = collection === 'groupes' ? 'delete_groupe' : 'delete_module'
    try {
      await pb.collection(collection).delete(item.id)
      toast.push(collection === 'groupes' ? 'Groupe supprimé.' : 'Module supprimé.', 'info')
      await charger(true)
    } catch (err) {
      const msg = formaterErreurPB(err, contexte)
      erreur.value = msg
      toast.push(msg, 'error', 6500)
    }
  }
  confirmDialog.ouvert = true
}

async function executerConfirmation() {
  const action = confirmDialog.action
  confirmDialog.ouvert = false
  if (!action) return
  erreur.value = ''
  try {
    await action()
  } catch (err) {
    const msg = formaterErreurPB(err)
    erreur.value = msg
    toast.push(msg, 'error')
  }
}

function ouvrirModalRenommer() {
  const defaut =
    filtreModuleFiliere.value && filtreModuleFiliere.value !== SANS_FILIERE
      ? filtreModuleFiliere.value
      : filtreRattFiliere.value && filtreRattFiliere.value !== SANS_FILIERE
        ? filtreRattFiliere.value
        : filieresConnues.value[0] || ''
  modalRenommer.ancienNom = defaut
  modalRenommer.nouveauNom = defaut
  modalRenommer.ouvert = true
}

async function renommerFiliere() {
  if (conflitRenommage.value) return
  const ancienNom = modalRenommer.ancienNom
  const nouveauNom = modalRenommer.nouveauNom.trim()
  if (!ancienNom || !nouveauNom || ancienNom === nouveauNom) return

  erreur.value = ''
  enregistrement.value = true
  try {
    const res = await apiRequest('/api/presenceqr/admin/filieres/renommer', {
      method: 'POST',
      body: { ancienNom, nouveauNom },
    })

    if (filtreGroupeFiliere.value === ancienNom) filtreGroupeFiliere.value = res.nouveauNom
    if (filtreModuleFiliere.value === ancienNom) filtreModuleFiliere.value = res.nouveauNom
    if (filtreRattFiliere.value === ancienNom) filtreRattFiliere.value = res.nouveauNom
    if (ajoutRatt.filiere === ancienNom) ajoutRatt.filiere = res.nouveauNom

    modalRenommer.ouvert = false
    toast.push(
      `Filière renommée (${res.groupesMaj} groupe(s), ${res.modulesMaj} module(s) mis à jour).`,
      'success',
    )
    await charger(true)
  } catch (err) {
    erreur.value = formaterErreurPB(err)
    toast.push(erreur.value, 'error')
  } finally {
    enregistrement.value = false
  }
}

onMounted(charger)
</script>

<style scoped>
.choix {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: inherit;
  font-weight: 600;
  cursor: pointer;
}

.choix-btn.actif {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #ffffff;
}

.choix-nb {
  font-size: 1.4rem;
  font-weight: 700;
}

.tab-sub {
  display: block;
  font-size: 0.78rem;
  font-weight: 500;
  opacity: 0.9;
}

.sub-card {
  background-color: var(--color-surface-alt);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 1rem;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0.75rem;
}

.filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 0.5rem;
  align-items: center;
}

.filtres-ratt {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
  gap: 0.5rem;
  align-items: center;
}

.filieres-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.group-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.group-check-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.7rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  cursor: pointer;
  font-size: 0.9rem;
}

.ratt-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.btn-xs {
  min-height: 36px;
  padding: 0.25rem 0.65rem;
  font-size: 0.84rem;
}

.col-actions {
  width: 1%;
  white-space: nowrap;
}

.empty-state {
  text-align: center;
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-sm);
}

.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--color-border);
}

.badge-btn {
  border: none;
  cursor: pointer;
  min-height: 32px;
  padding: 0.25rem 0.7rem;
}

.field-error {
  color: var(--color-danger);
  font-size: 0.86rem;
  margin: 0.35rem 0 0;
}

.chip-remove {
  min-height: 20px;
  min-width: 20px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-weight: 700;
  line-height: 1;
}

.dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 60;
}

.dialog-box {
  width: 100%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
}
</style>
