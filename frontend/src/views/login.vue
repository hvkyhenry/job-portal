<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { isCognitoConfigured } from '../lib/amplify'

const email = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const errors = ref({
  email: '',
  password: ''
})

function validateForm() {
  errors.value = { email: '', password: '' }
  errorMessage.value = ''

  if (!email.value.trim()) {
    errors.value.email = 'Please enter your email address.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    errors.value.email = 'Please enter a valid email address.'
  }

  if (!password.value) {
    errors.value.password = 'Please enter your password.'
  }

  return !errors.value.email && !errors.value.password
}

async function handleLogin() {
  if (!validateForm()) return

  if (!isCognitoConfigured) {
    errorMessage.value = 'Sign-in is not configured yet. Please try again later.'
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const result = await auth.authenticate(email.value.trim(), password.value)

    if (!result.isSignedIn) {
      errorMessage.value = result.nextStep.signInStep === 'CONFIRM_SIGN_UP'
        ? 'Confirm your email address before signing in.'
        : 'Sign-in needs an additional verification step that is not set up yet.'
      return
    }

    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    const safeRedirect = redirect.startsWith('/') && !redirect.startsWith('//')
      ? redirect
      : { name: 'dashboard' }
    await router.replace(safeRedirect)
  } catch (error) {
    if (error instanceof Error) {
      switch (error.name) {
        case 'UserNotConfirmedException':
          errorMessage.value = 'Confirm your email address before signing in.'
          break
        case 'NotAuthorizedException':
        case 'UserNotFoundException':
          errorMessage.value = import.meta.env.DEV
            ? `Sign-in failed (${error.name}): ${error.message}`
            : 'The email or password is incorrect.'
          break
        default:
          errorMessage.value = import.meta.env.DEV
            ? `Sign-in failed (${error.name}): ${error.message}`
            : 'Unable to sign in. Please try again.'
      }
    } else {
      errorMessage.value = 'Unable to sign in. Please try again.'
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-[#F1F5F4] px-6 py-12 font-sans">
    <section class="w-full max-w-[400px]" aria-labelledby="login-title">
      <a
        class="mb-[34px] inline-block text-[36px] font-bold leading-none tracking-[-2.5px] text-[#10433F] no-underline"
        href="/"
        aria-label="MyCv home"
      >
        MyCv
      </a>

      <header class="mb-[17px]">
        <h1
          id="login-title"
          class="m-0 text-[36px] leading-[1.2] font-bold tracking-[-0.7px] text-[#202D2B]"
        >
          Sign in
        </h1>
        <p class="mt-1 text-[16px] leading-6 text-[#687773]">
          Welcome back. Pick up where you left off.
        </p>
      </header>

      <form class="flex flex-col gap-[18px]" @submit.prevent="handleLogin">
        <div>
          <label for="email" class="mb-[5px] block text-sm font-semibold text-[#263330]">
            Email
          </label>
          <input
            id="email"
            v-model="email"
            class="h-[49px] w-full rounded-lg border border-[#9AADA7] bg-white px-[14px] text-[15px] text-[#263330] outline-none transition focus:border-[#10433F] focus:ring-2 focus:ring-[#10433F]/10 aria-invalid:border-red-700"
            type="email"
            autocomplete="email"
            placeholder="maya@example.com"
            :aria-invalid="Boolean(errors.email)"
            :aria-describedby="errors.email ? 'email-error' : undefined"
          />
          <p v-if="errors.email" id="email-error" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.email }}
          </p>
        </div>

        <div>
          <label for="password" class="mb-[5px] block text-sm font-semibold text-[#263330]">
            Password
          </label>
          <input
            id="password"
            v-model="password"
            class="h-[49px] w-full rounded-lg border border-[#9AADA7] bg-white px-[14px] text-[15px] text-[#263330] outline-none transition focus:border-[#10433F] focus:ring-2 focus:ring-[#10433F]/10 aria-invalid:border-red-700"
            type="password"
            autocomplete="current-password"
            placeholder="Enter your password"
            :aria-invalid="Boolean(errors.password)"
            :aria-describedby="errors.password ? 'password-error' : undefined"
          />
          <p v-if="errors.password" id="password-error" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.password }}
          </p>
        </div>

        <p v-if="errorMessage" class="text-sm text-red-700" role="alert">
          {{ errorMessage }}
        </p>

        <button
          class="mt-px h-[49px] w-full rounded-lg bg-[#10433F] text-[15px] font-bold text-white transition hover:bg-[#185653] disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          :disabled="loading"
        >
          {{ loading ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>

      <p class="mt-[17px] text-[16px] leading-6 text-[#687773]">
        New here?
        <RouterLink
          class="font-semibold text-[#10433F] underline underline-offset-2 hover:text-[#185653]"
          to="/register"
        >
          Create an account
        </RouterLink>
      </p>
    </section>
  </main>
</template>
