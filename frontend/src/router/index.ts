import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import LoginView from '../views/login.vue'
import SignUpView from '../views/signup.vue'
import DashboardView from '../views/DashboardView.vue'
import RolePendingView from '../views/RolePendingView.vue'
import { pinia } from '../stores/pinia'
import { useAuthStore, type UserRole } from '../stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    role?: Exclude<UserRole, null>
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guestOnly: true }
  },
  {
    path: '/register',
    name: 'register',
    component: SignUpView,
    meta: { guestOnly: true }
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: DashboardView,
    meta: { requiresAuth: true }
  },
  {
    path: '/applicant',
    name: 'applicant-dashboard',
    component: DashboardView,
    meta: { requiresAuth: true, role: 'applicant' }
  },
  {
    path: '/recruiter',
    name: 'recruiter-dashboard',
    component: DashboardView,
    meta: { requiresAuth: true, role: 'recruiter' }
  },
  {
    path: '/role-pending',
    name: 'role-pending',
    component: RolePendingView,
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

function routeForRole(role: UserRole) {
  if (role === 'recruiter') return { name: 'recruiter-dashboard' }
  if (role === 'applicant') return { name: 'applicant-dashboard' }
  return { name: 'role-pending' }
}

router.beforeEach(async (to) => {
  const auth = useAuthStore(pinia)
  await auth.refreshSession()

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return routeForRole(auth.role)
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.name === 'dashboard') {
    return routeForRole(auth.role)
  }

  if (to.meta.role && to.meta.role !== auth.role) {
    return routeForRole(auth.role)
  }
})

export default router
