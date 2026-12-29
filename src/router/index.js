import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import { construireLocationRedirect, extraireRedirect } from '@/lib/redirect.js'

const routes = [
  {
    path: '/connexion',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
  },
  {
    path: '/profil',
    name: 'profile',
    component: () => import('@/views/ProfileView.vue'),
  },
  // Pointage étudiant (QR + code court)
  {
    path: '/p/:id',
    name: 'checkin',
    component: () => import('@/views/student/CheckInView.vue'),
    meta: { roles: ['etudiant'] },
  },
  {
    path: '/etudiant/code',
    name: 'student-code',
    component: () => import('@/views/student/CheckInView.vue'),
    meta: { roles: ['etudiant'] },
  },
  {
    path: '/etudiant/historique',
    name: 'student-history',
    component: () => import('@/views/student/HistoryView.vue'),
    meta: { roles: ['etudiant'] },
  },
  // Enseignant
  {
    path: '/enseignant/seances',
    name: 'teacher-sessions',
    component: () => import('@/views/teacher/SessionsView.vue'),
    meta: { roles: ['enseignant', 'administrateur'] },
  },
  {
    path: '/enseignant/seances/:id/direct',
    name: 'teacher-session-live',
    component: () => import('@/views/teacher/SessionLiveView.vue'),
    meta: { roles: ['enseignant', 'administrateur'] },
  },
  {
    path: '/enseignant/seances/:id/feuille',
    name: 'teacher-session-sheet',
    component: () => import('@/views/teacher/SheetView.vue'),
    meta: { roles: ['enseignant', 'administrateur'] },
  },
  {
    path: '/enseignant/tableau-de-bord',
    name: 'teacher-dashboard',
    component: () => import('@/views/teacher/DashboardView.vue'),
    meta: { roles: ['enseignant', 'administrateur'] },
  },
  {
    path: '/enseignant/justifications',
    name: 'teacher-justifications',
    component: () => import('@/views/teacher/JustificationsView.vue'),
    meta: { roles: ['enseignant', 'administrateur'] },
  },
  // Administration
  {
    path: '/admin/apercu',
    name: 'admin-overview',
    component: () => import('@/views/admin/OverviewView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/admin/utilisateurs',
    name: 'admin-users',
    component: () => import('@/views/admin/UsersView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/admin/import',
    name: 'admin-import',
    component: () => import('@/views/admin/ImportView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/admin/referentiel',
    name: 'admin-referential',
    component: () => import('@/views/admin/ReferentialView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/admin/seances',
    name: 'admin-sessions',
    component: () => import('@/views/admin/SessionsAdminView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/admin/audit',
    name: 'admin-audit',
    component: () => import('@/views/admin/AuditView.vue'),
    meta: { roles: ['administrateur'] },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory('/'),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.pret) {
    await auth.initialiser()
  }

  if (to.meta.public) {
    if (auth.estConnecte && to.name === 'login') {
      const dest = construireLocationRedirect(to.query.redirect, '/')
      if (auth.doitChangerMotDePasse) {
        const raw = extraireRedirect(to.query.redirect)
        return raw ? { path: '/profil', query: { redirect: raw } } : '/profil'
      }
      return dest
    }
    return true
  }

  if (!auth.estConnecte) {
    return {
      path: '/connexion',
      query: { redirect: to.fullPath },
    }
  }

  if (auth.doitChangerMotDePasse && to.name !== 'profile') {
    return {
      path: '/profil',
      query: { redirect: to.fullPath },
    }
  }

  const allowedRoles = to.meta.roles
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    if (!allowedRoles.includes(auth.role)) {
      return '/'
    }
  }

  return true
})

export default router
