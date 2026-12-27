<template>
  <header class="app-header">
    <div class="container header-inner">
      <router-link to="/" class="brand">
        <img src="/img/logo-ensa.png" alt="ENSA Safi" width="64" height="35" class="brand-logo" />
        <span class="brand-text">PrésenceQR</span>
      </router-link>

      <div v-if="auth.estConnecte" class="header-actions">
        <div ref="notifWrapperRef" class="notif-wrapper">
          <button
            ref="notifBtnRef"
            type="button"
            class="btn-secondary notif-btn"
            aria-label="Notifications"
            :aria-expanded="ouvrirNotifs"
            aria-haspopup="dialog"
            @click="basculerNotifs"
          >
            <span>Notifications</span>
            <span v-if="notifs.nonLues > 0" class="badge badge-info notif-count">
              {{ notifs.nonLues }}
            </span>
          </button>
        </div>

        <router-link to="/profil" class="user-chip">
          <span class="user-name">{{ auth.user?.nom }}</span>
          <span class="badge badge-neutral">{{ libelleRole(auth.role) }}</span>
        </router-link>

        <button type="button" class="btn-secondary logout-btn" @click="seDeconnecter">
          Déconnexion
        </button>
      </div>
    </div>

    <!-- Panneau de notifications téléporté dans body pour ne jamais être coupé par le header ou un parent -->
    <Teleport to="body">
      <div
        v-if="ouvrirNotifs"
        class="notif-backdrop"
        aria-hidden="true"
        @click="fermerNotifs"
      />
      <div
        v-if="ouvrirNotifs"
        ref="notifPanelRef"
        class="notif-panel card"
        :style="panelStyle"
        role="dialog"
        aria-modal="true"
        aria-label="Notifications récentes"
        @keydown.esc="fermerNotifs"
      >
        <div class="notif-header">
          <div class="notif-header-title">
            <strong>Notifications</strong>
            <span v-if="notifs.nonLues > 0" class="badge badge-info">{{ notifs.nonLues }} non lue(s)</span>
          </div>
          <div class="notif-header-actions">
            <button
              v-if="notifs.items.length > 0"
              type="button"
              class="btn-secondary btn-sm notif-clear-btn"
              :disabled="suppressionEnCours"
              @click="confirmerToutSupprimer = true"
            >
              Tout supprimer
            </button>
            <button
              ref="closeBtnRef"
              type="button"
              class="btn-secondary btn-sm notif-close-btn"
              aria-label="Fermer les notifications"
              @click="fermerNotifs"
            >
              Fermer
            </button>
          </div>
        </div>

        <div v-if="notifs.nonLues > 0" class="notif-subbar">
          <button
            type="button"
            class="notif-markall-link"
            @click="notifs.toutMarquerLu()"
          >
            Tout marquer comme lu
          </button>
        </div>

        <div class="notif-body">
          <p v-if="notifs.items.length === 0" class="text-muted notif-empty">
            Aucune notification
          </p>
          <ul v-else class="notif-list">
            <li
              v-for="n in notifs.items"
              :key="n.id"
              :class="['notif-item', { 'notif-unread': !n.lu, 'notif-clickable': Boolean(n.lien) }]"
              @click="n.lien ? ouvrirNotification(n) : null"
            >
              <div class="notif-item-top">
                <div class="notif-title">{{ n.titre }}</div>
                <div class="notif-item-top-right" @click.stop>
                  <span v-if="!n.lu" class="notif-dot" aria-label="Non lue" />
                  <button
                    type="button"
                    class="notif-trash-btn"
                    aria-label="Supprimer cette notification"
                    title="Supprimer cette notification"
                    @click="supprimerUne(n.id)"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="17"
                      height="17"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                    </svg>
                  </button>
                </div>
              </div>
              <div class="notif-msg">{{ n.message }}</div>
              <div class="notif-item-footer">
                <span class="notif-date">{{ formatDateHeure(n.creeLe) }}</span>
                <div class="notif-item-actions" @click.stop>
                  <button
                    v-if="n.lien"
                    type="button"
                    class="btn-primary btn-xs"
                    @click="ouvrirNotification(n)"
                  >
                    Ouvrir
                  </button>
                  <button
                    v-if="!n.lu"
                    type="button"
                    class="btn-secondary btn-xs"
                    @click="notifs.marquerLue(n.id)"
                  >
                    Marquer lue
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <ConfirmDialog
        :ouvert="confirmerToutSupprimer"
        titre="Supprimer toutes les notifications"
        message="Voulez-vous vraiment supprimer toutes vos notifications ?"
        label-confirmer="Tout supprimer"
        :danger="true"
        @annuler="confirmerToutSupprimer = false"
        @confirmer="supprimerToutes"
      />
    </Teleport>
  </header>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import { useNotificationsStore } from '@/stores/notifications.js'
import { useToastStore } from '@/stores/toast.js'
import { formatDateHeure } from '@/lib/format.js'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

const auth = useAuthStore()
const notifs = useNotificationsStore()
const toast = useToastStore()
const router = useRouter()
const route = useRoute()

const ouvrirNotifs = ref(false)
const confirmerToutSupprimer = ref(false)
const suppressionEnCours = ref(false)
const notifWrapperRef = ref(null)
const notifBtnRef = ref(null)
const notifPanelRef = ref(null)
const closeBtnRef = ref(null)
const panelStyle = ref({})

function estMobile() {
  if (typeof window === 'undefined') return false
  return window.innerWidth <= 640
}

function calculerPositionDesktop() {
  if (typeof window === 'undefined' || estMobile()) {
    panelStyle.value = {}
    return
  }
  const btn = notifBtnRef.value
  if (!btn) {
    panelStyle.value = {}
    return
  }
  const rect = btn.getBoundingClientRect()
  const margin = 12
  const panelWidth = Math.min(400, window.innerWidth - margin * 2)
  const top = Math.max(margin, Math.min(rect.bottom + 8, window.innerHeight - 160))
  let left = rect.right - panelWidth
  if (left < margin) left = margin
  if (left + panelWidth > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - margin - panelWidth)
  }
  const maxHeight = Math.max(200, window.innerHeight - top - margin)
  panelStyle.value = {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    width: `${Math.round(panelWidth)}px`,
    maxHeight: `${Math.round(maxHeight)}px`,
  }
}

function mettreAJourScrollBody() {
  if (typeof document === 'undefined') return
  if (ouvrirNotifs.value && estMobile()) {
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
}

async function basculerNotifs() {
  ouvrirNotifs.value = !ouvrirNotifs.value
  if (ouvrirNotifs.value) {
    if (auth.user?.id) {
      notifs.charger(auth.user.id)
    }
    await nextTick()
    calculerPositionDesktop()
    mettreAJourScrollBody()
    closeBtnRef.value?.focus()
  } else {
    confirmerToutSupprimer.value = false
    mettreAJourScrollBody()
  }
}

function fermerNotifs() {
  if (!ouvrirNotifs.value) return
  confirmerToutSupprimer.value = false
  ouvrirNotifs.value = false
  mettreAJourScrollBody()
}

async function ouvrirNotification(n) {
  const lien = n.lien
  if (!n.lu) {
    await notifs.marquerLue(n.id)
  }
  fermerNotifs()
  if (lien) {
    await router.push(lien)
  }
}

async function supprimerUne(id) {
  try {
    await notifs.supprimer(id)
  } catch (err) {
    toast.push(err.message || 'Impossible de supprimer la notification.', 'error')
  }
}

async function supprimerToutes() {
  confirmerToutSupprimer.value = false
  suppressionEnCours.value = true
  try {
    await notifs.toutSupprimer()
    toast.push('Toutes vos notifications ont été supprimées.', 'info')
  } catch (err) {
    toast.push(err.message || 'Impossible de supprimer les notifications.', 'error')
  } finally {
    suppressionEnCours.value = false
  }
}

function libelleRole(r) {
  if (r === 'administrateur') return 'Admin'
  if (r === 'enseignant') return 'Enseignant'
  return 'Étudiant'
}

async function seDeconnecter() {
  fermerNotifs()
  await notifs.desabonner()
  auth.deconnexion()
  router.push('/connexion')
}

function surResize() {
  if (!ouvrirNotifs.value) return
  calculerPositionDesktop()
  mettreAJourScrollBody()
}

function surKeydown(e) {
  if (e.key === 'Escape') {
    if (confirmerToutSupprimer.value) {
      confirmerToutSupprimer.value = false
    } else if (ouvrirNotifs.value) {
      fermerNotifs()
    }
  }
}

watch(
  () => route.fullPath,
  () => fermerNotifs(),
)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', surResize)
    window.addEventListener('keydown', surKeydown)
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', surResize)
    window.removeEventListener('keydown', surKeydown)
  }
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<style scoped>
.app-header {
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 30;
  padding-top: env(safe-area-inset-top);
}

.header-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  padding-top: 0.6rem;
  padding-bottom: 0.6rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-weight: 800;
  font-size: 1.1rem;
  color: var(--color-text);
  text-decoration: none;
  min-width: 0;
}

.brand-text {
  white-space: nowrap;
}

.brand-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 8px;
  background-color: var(--color-primary);
  color: #ffffff;
  font-size: 0.9rem;
}

.brand-sub {
  font-weight: 500;
  color: var(--color-text-muted);
  font-size: 0.82rem;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.notif-wrapper {
  position: relative;
}

.notif-btn {
  gap: 0.4rem;
}

.notif-count {
  padding: 0.1rem 0.45rem;
  font-size: 0.78rem;
}

.user-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.35rem 0.65rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  text-decoration: none;
  max-width: 100%;
}

.user-name {
  font-weight: 600;
  font-size: 0.9rem;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .header-inner {
    gap: 0.5rem;
  }

  .header-actions {
    width: 100%;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.4rem;
  }

  .notif-btn,
  .logout-btn {
    padding: 0.45rem 0.65rem;
    font-size: 0.86rem;
    white-space: nowrap;
  }

  .user-chip {
    min-width: 0;
    justify-content: center;
    padding: 0.35rem 0.5rem;
  }

  .user-name {
    max-width: 90px;
    font-size: 0.84rem;
  }

  .user-chip .badge {
    display: none;
  }
}

@media (max-width: 360px) {
  .brand-sub {
    display: none;
  }

  .header-actions {
    grid-template-columns: 1fr 1fr;
  }

  .user-chip {
    grid-column: 1 / -1;
    order: -1;
    justify-content: space-between;
  }

  .user-name {
    max-width: none;
  }

  .user-chip .badge {
    display: inline-flex;
  }
}
</style>

<!-- Styles non scopés car le panneau est téléporté dans <body> -->
<style>
.notif-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(15, 23, 42, 0.25);
}

.notif-panel {
  position: fixed;
  z-index: 100;
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
}

.notif-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 0.9rem;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
  flex-shrink: 0;
}

.notif-header-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}

.notif-header-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.notif-subbar {
  display: flex;
  justify-content: flex-end;
  padding: 0.35rem 0.9rem;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-alt);
  flex-shrink: 0;
}

.notif-markall-link {
  min-height: 28px;
  padding: 0.15rem 0.35rem;
  border: none;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.82rem;
  font-weight: 600;
}

.notif-markall-link:hover {
  text-decoration: underline;
}

.notif-body {
  flex: 1 1 auto;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0.75rem 0.9rem;
  overscroll-behavior: contain;
}

.notif-empty {
  margin: 1.5rem 0;
  text-align: center;
  font-size: 0.95rem;
}

.notif-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.notif-item {
  padding: 0.7rem 0.75rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface-alt);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.notif-clickable {
  cursor: pointer;
}

.notif-clickable:hover {
  border-color: #93c5fd;
}

.notif-unread {
  border-left: 4px solid var(--color-primary);
  background: var(--color-primary-soft);
}

.notif-item-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.45rem;
}

.notif-item-top-right {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.notif-title {
  font-weight: 700;
  font-size: 0.92rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
  min-width: 0;
}

.notif-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--color-primary);
  flex-shrink: 0;
}

.notif-trash-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  min-height: 34px;
  padding: 0.25rem;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
}

.notif-trash-btn:hover {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.notif-msg {
  font-size: 0.87rem;
  line-height: 1.4;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
  overflow-wrap: anywhere;
}

.notif-item-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.45rem;
  margin-top: 0.5rem;
}

.notif-date {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.notif-item-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.notif-clear-btn {
  color: var(--color-danger);
  border-color: #fecaca;
}

.notif-clear-btn:hover:not(:disabled) {
  background: var(--color-danger-soft);
}

.notif-panel .btn-sm {
  min-height: 38px;
  padding: 0.35rem 0.65rem;
  font-size: 0.84rem;
}

.notif-panel .btn-xs {
  min-height: 34px;
  padding: 0.28rem 0.6rem;
  font-size: 0.8rem;
}

@media (max-width: 640px) {
  .notif-backdrop {
    background: rgba(15, 23, 42, 0.52);
  }

  .notif-panel {
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    max-width: 100vw;
    max-height: calc(100dvh - env(safe-area-inset-top) - 1rem);
    border-radius: 16px 16px 0 0;
    border-bottom: none;
    border-left: none;
    border-right: none;
  }

  .notif-header {
    padding: 0.85rem 1rem;
    padding-left: max(1rem, env(safe-area-inset-left));
    padding-right: max(1rem, env(safe-area-inset-right));
  }

  .notif-subbar {
    padding-left: max(1rem, env(safe-area-inset-left));
    padding-right: max(1rem, env(safe-area-inset-right));
  }

  .notif-body {
    padding: 0.8rem 1rem;
    padding-left: max(1rem, env(safe-area-inset-left));
    padding-right: max(1rem, env(safe-area-inset-right));
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }

  .notif-trash-btn {
    min-width: 40px;
    min-height: 40px;
  }

  .notif-panel .btn-sm {
    min-height: 42px;
    padding: 0.4rem 0.75rem;
    font-size: 0.86rem;
  }

  .notif-panel .btn-xs {
    min-height: 40px;
    padding: 0.35rem 0.75rem;
    font-size: 0.86rem;
  }

  .notif-item-actions {
    width: 100%;
  }

  .notif-item-actions button {
    flex: 1 1 auto;
  }
}
</style>
