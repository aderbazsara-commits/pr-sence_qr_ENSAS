<template>
  <nav v-if="auth.estConnecte && !auth.doitChangerMotDePasse" class="app-nav" aria-label="Menu principal">
    <div class="container nav-inner">
      <router-link to="/" class="nav-link">Accueil</router-link>

      <template v-if="auth.estEtudiant">
        <router-link to="/etudiant/code" class="nav-link">Saisir un code</router-link>
        <router-link to="/etudiant/historique" class="nav-link">Mon historique</router-link>
      </template>

      <template v-if="auth.estEnseignant">
        <router-link to="/enseignant/seances" class="nav-link">Mes séances</router-link>
        <router-link to="/enseignant/tableau-de-bord" class="nav-link">Tableau de bord</router-link>
        <router-link to="/enseignant/justifications" class="nav-link">Justifications</router-link>
      </template>

      <template v-if="auth.estAdmin">
        <router-link to="/admin/apercu" class="nav-link">Vue d’ensemble</router-link>
        <router-link to="/admin/utilisateurs" class="nav-link">Utilisateurs</router-link>
        <router-link to="/admin/import" class="nav-link">Import CSV</router-link>
        <router-link to="/admin/referentiel" class="nav-link">Référentiel</router-link>
        <router-link to="/admin/seances" class="nav-link">Séances & présences</router-link>
        <router-link to="/admin/audit" class="nav-link">Journal d’audit</router-link>
      </template>

      <router-link to="/profil" class="nav-link">Profil</router-link>
    </div>
  </nav>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth.js'

const auth = useAuthStore()
</script>

<style scoped>
.app-nav {
  background-color: var(--color-surface-alt);
  border-bottom: 1px solid var(--color-border);
  width: 100%;
  overflow: hidden;
}

.nav-inner {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding-top: 0.4rem;
  padding-bottom: 0.4rem;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.4rem 0.85rem;
  border-radius: var(--radius-sm);
  font-weight: 600;
  color: var(--color-text-muted);
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.nav-link:hover {
  background-color: #e2e8f0;
  color: var(--color-text);
  text-decoration: none;
}

.nav-link.router-link-active {
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
}

@media (max-width: 720px) {
  .nav-inner {
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    gap: 0.3rem;
    padding-top: 0.35rem;
    padding-bottom: 0.35rem;
  }

  .nav-inner::-webkit-scrollbar {
    display: none;
  }

  .nav-link {
    padding: 0.4rem 0.75rem;
    font-size: 0.9rem;
  }
}
</style>
