import { fetchAuthSession, signIn, signOut } from 'aws-amplify/auth'
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export type UserRole = 'applicant' | 'recruiter' | null

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
}

function readStringClaim(value: unknown) {
  return typeof value === 'string' ? value : ''
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const isLoading = ref(false)
  const sessionChecked = ref(false)
  const isAuthenticated = computed(() => user.value !== null)
  const role = computed(() => user.value?.role ?? null)

  async function refreshSession(force = false) {
    if (sessionChecked.value && !force) return

    isLoading.value = true
    try {
      const session = await fetchAuthSession()
      const payload = session.tokens?.idToken?.payload

      if (!payload) {
        user.value = null
        return
      }

      const groupsClaim = payload['cognito:groups']
      const groups = Array.isArray(groupsClaim)
        ? groupsClaim.filter((group): group is string => typeof group === 'string')
        : []
      const customRole = readStringClaim(payload['custom:role']).toLowerCase()
      const roleFromGroup: UserRole = groups.some((group) => group.toLowerCase() === 'recruiters')
        ? 'recruiter'
        : groups.some((group) => group.toLowerCase() === 'applicants')
          ? 'applicant'
          : null
      const roleFromAttribute: UserRole =
        customRole === 'recruiter' || customRole === 'applicant' ? customRole : null

      user.value = {
        id: readStringClaim(payload.sub),
        email: readStringClaim(payload.email),
        name: readStringClaim(payload.name),
        role: roleFromGroup ?? roleFromAttribute
      }
    } catch {
      user.value = null
    } finally {
      sessionChecked.value = true
      isLoading.value = false
    }
  }

  async function authenticate(username: string, password: string) {
    const result = await signIn({ username, password })

    if (result.isSignedIn) {
      await refreshSession(true)
    }

    return result
  }

  async function endSession() {
    await signOut()
    user.value = null
    sessionChecked.value = true
  }

  return {
    user,
    role,
    isLoading,
    isAuthenticated,
    refreshSession,
    authenticate,
    endSession
  }
})
