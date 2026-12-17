<script setup lang="ts">
import { confirmSignUp, resendSignUpCode, signUp } from 'aws-amplify/auth'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { isCognitoConfigured } from '../lib/amplify'

type AccountRole = 'applicant' | 'recruiter' | ''
type FormErrors = Partial<Record<'role' | 'fullName' | 'companyName' | 'email' | 'password' | 'code', string>>

const fullName = ref('')
const companyName = ref('')
const email = ref('')
const password = ref('')
const accountRole = ref<AccountRole>('')
const confirmationCode = ref('')
const pendingUsername = ref('')
const codeDestination = ref('')
const isConfirmationStep = ref(false)
const accountConfirmed = ref(false)
const isLoading = ref(false)
const errorMessage = ref('')
const noticeMessage = ref('')
const errors = ref<FormErrors>({})

function validateForm() {
  errors.value = {}
  errorMessage.value = ''

  if (!accountRole.value) errors.value.role = 'Choose Applicant or Recruiter.'
  if (!fullName.value.trim()) errors.value.fullName = 'Please enter your name.'
  if (accountRole.value === 'recruiter' && !companyName.value.trim()) {
    errors.value.companyName = 'Please enter your company name.'
  }
  if (!email.value.trim()) {
    errors.value.email = 'Please enter your email address.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    errors.value.email = 'Please enter a valid email address.'
  }
  if (!password.value) errors.value.password = 'Please enter a password.'

  return Object.keys(errors.value).length === 0
}

function getAuthErrorMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return import.meta.env.DEV
      ? `Cognito sign-up failed: ${String(error)}`
      : 'Unable to create your account. Please try again.'
  }

  switch (error.name) {
    case 'UsernameExistsException':
      return 'An account with this email already exists. Try signing in instead.'
    case 'InvalidPasswordException':
      return 'This password does not meet the requirements for your account.'
    case 'CodeMismatchException':
      return 'That confirmation code is incorrect. Check the code and try again.'
    case 'ExpiredCodeException':
      return 'That confirmation code has expired. Request a new one and try again.'
    default:
      return import.meta.env.DEV
        ? `Cognito sign-up failed (${error.name}): ${error.message}`
        : 'Unable to complete sign-up. Check your details and try again.'
  }
}

async function handleSignUp() {
  if (!validateForm()) return

  if (!isCognitoConfigured) {
    errorMessage.value = 'Account registration is not configured yet. Please try again later.'
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  noticeMessage.value = ''

  try {
    const result = await signUp({
      username: email.value.trim(),
      password: password.value,
      options: {
        userAttributes: {
          email: email.value.trim(),
          name: fullName.value.trim(),
          'custom:role': accountRole.value
        }
      }
    })

    pendingUsername.value = email.value.trim()

    if (result.nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
      codeDestination.value = result.nextStep.codeDeliveryDetails?.destination ?? pendingUsername.value
      isConfirmationStep.value = true
    } else if (result.nextStep.signUpStep === 'DONE') {
      accountConfirmed.value = true
    } else {
      errorMessage.value = 'Sign-up needs another step. Please contact support.'
    }
  } catch (error) {
    errorMessage.value = getAuthErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

async function handleConfirmSignUp() {
  errors.value = {}
  errorMessage.value = ''
  noticeMessage.value = ''

  if (!confirmationCode.value.trim()) {
    errors.value.code = 'Enter the confirmation code from your email.'
    return
  }

  isLoading.value = true

  try {
    const result = await confirmSignUp({
      username: pendingUsername.value,
      confirmationCode: confirmationCode.value.trim()
    })

    if (result.isSignUpComplete) {
      accountConfirmed.value = true
      isConfirmationStep.value = false
    } else {
      errorMessage.value = 'We could not finish confirming your account. Please try again.'
    }
  } catch (error) {
    errorMessage.value = getAuthErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

async function handleResendCode() {
  errorMessage.value = ''
  noticeMessage.value = ''
  isLoading.value = true

  try {
    await resendSignUpCode({ username: pendingUsername.value })
    noticeMessage.value = 'A new confirmation code has been sent.'
  } catch (error) {
    errorMessage.value = getAuthErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-[#F1F5F4] px-6 py-12 font-sans">
    <section class="w-full max-w-[440px]" aria-labelledby="signup-title">
      <RouterLink
        class="mb-8 inline-block text-[36px] font-bold leading-none tracking-[-2.5px] text-[#10433F] no-underline"
        to="/"
        aria-label="MyCv home"
      >
        MyCv
      </RouterLink>

      <header class="mb-6">
        <h1
          id="signup-title"
          class="m-0 text-[36px] leading-[1.2] font-bold tracking-[-0.7px] text-[#202D2B]"
        >
          <template v-if="accountConfirmed">Email verified</template>
          <template v-else-if="isConfirmationStep">Check your email</template>
          <template v-else>Create your account</template>
        </h1>
        <p class="mt-1 text-[16px] leading-6 text-[#687773]">
          <template v-if="accountConfirmed">Your account is ready. You can now sign in.</template>
          <template v-else-if="isConfirmationStep">
            Enter the confirmation code sent to {{ codeDestination }}.
          </template>
          <template v-else>Join MyCv as an applicant or recruiter.</template>
        </p>
      </header>

      <div v-if="accountConfirmed" class="flex flex-col gap-5">
        <RouterLink
          class="flex h-[49px] w-full items-center justify-center rounded-lg bg-[#10433F] text-[15px] font-bold text-white no-underline transition hover:bg-[#185653]"
          to="/login"
        >
          Go to sign in
        </RouterLink>
      </div>

      <form
        v-else-if="isConfirmationStep"
        class="flex flex-col gap-5"
        novalidate
        @submit.prevent="handleConfirmSignUp"
      >
        <div>
          <label for="confirmation-code" class="mb-[5px] block text-sm font-semibold text-[#263330]">
            Confirmation code
          </label>
          <input
            id="confirmation-code"
            v-model="confirmationCode"
            class="h-[49px] w-full rounded-lg border border-[#9AADA7] bg-white px-[14px] text-[15px] text-[#263330] outline-none transition focus:border-[#10433F] focus:ring-2 focus:ring-[#10433F]/10 aria-invalid:border-red-700"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            placeholder="Enter your code"
            :aria-invalid="Boolean(errors.code)"
            :aria-describedby="errors.code ? 'code-error' : undefined"
          />
          <p v-if="errors.code" id="code-error" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.code }}
          </p>
        </div>

        <p v-if="errorMessage" class="text-sm text-red-700" role="alert">
          {{ errorMessage }}
        </p>
        <p v-if="noticeMessage" class="text-sm text-[#10433F]" role="status">
          {{ noticeMessage }}
        </p>

        <button
          class="h-[49px] w-full rounded-lg bg-[#10433F] text-[15px] font-bold text-white transition hover:bg-[#185653] disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          :disabled="isLoading"
        >
          {{ isLoading ? 'Verifying...' : 'Verify email' }}
        </button>
        <button
          class="self-center text-sm font-semibold text-[#10433F] underline underline-offset-2 disabled:opacity-60"
          type="button"
          :disabled="isLoading"
          @click="handleResendCode"
        >
          Resend confirmation code
        </button>
      </form>

      <form v-else class="flex flex-col gap-5" novalidate @submit.prevent="handleSignUp">
        <fieldset class="m-0 min-w-0 border-0 p-0">
          <legend class="mb-2 block text-sm font-semibold text-[#263330]">
            I’m joining as a
          </legend>
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              :aria-pressed="accountRole === 'applicant'"
              class="rounded-lg border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10433F]"
              :class="accountRole === 'applicant'
                ? 'border-[#10433F] bg-[#E5EFEC] text-[#10433F]'
                : 'border-[#9AADA7] bg-white text-[#263330] hover:border-[#10433F]'"
              @click="accountRole = 'applicant'; errors.role = ''"
            >
              Applicant
              <span class="mt-1 block text-xs font-normal text-[#687773]">
                I’m looking for work
              </span>
            </button>
            <button
              type="button"
              :aria-pressed="accountRole === 'recruiter'"
              class="rounded-lg border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10433F]"
              :class="accountRole === 'recruiter'
                ? 'border-[#10433F] bg-[#E5EFEC] text-[#10433F]'
                : 'border-[#9AADA7] bg-white text-[#263330] hover:border-[#10433F]'"
              @click="accountRole = 'recruiter'; errors.role = ''"
            >
              Recruiter
              <span class="mt-1 block text-xs font-normal text-[#687773]">
                I’m hiring
              </span>
            </button>
          </div>
          <p v-if="errors.role" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.role }}
          </p>
        </fieldset>

        <div>
          <label for="full-name" class="mb-[5px] block text-sm font-semibold text-[#263330]">
            Full name
          </label>
          <input
            id="full-name"
            v-model="fullName"
            class="h-[49px] w-full rounded-lg border border-[#9AADA7] bg-white px-[14px] text-[15px] text-[#263330] outline-none transition focus:border-[#10433F] focus:ring-2 focus:ring-[#10433F]/10 aria-invalid:border-red-700"
            type="text"
            autocomplete="name"
            placeholder="Your name"
            :aria-invalid="Boolean(errors.fullName)"
            :aria-describedby="errors.fullName ? 'full-name-error' : undefined"
          />
          <p v-if="errors.fullName" id="full-name-error" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.fullName }}
          </p>
        </div>

        <div v-if="accountRole === 'recruiter'">
          <label for="company-name" class="mb-[5px] block text-sm font-semibold text-[#263330]">
            Company name
          </label>
          <input
            id="company-name"
            v-model="companyName"
            class="h-[49px] w-full rounded-lg border border-[#9AADA7] bg-white px-[14px] text-[15px] text-[#263330] outline-none transition focus:border-[#10433F] focus:ring-2 focus:ring-[#10433F]/10 aria-invalid:border-red-700"
            type="text"
            autocomplete="organization"
            placeholder="Your company"
            :aria-invalid="Boolean(errors.companyName)"
            :aria-describedby="errors.companyName ? 'company-name-error' : undefined"
          />
          <p v-if="errors.companyName" id="company-name-error" class="mt-1.5 text-[13px] text-red-700" role="alert">
            {{ errors.companyName }}
          </p>
        </div>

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
            autocomplete="new-password"
            placeholder="Create a password"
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
          class="h-[49px] w-full rounded-lg bg-[#10433F] text-[15px] font-bold text-white transition hover:bg-[#185653] disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          :disabled="isLoading"
        >
          {{ isLoading ? 'Creating account...' : 'Create account' }}
        </button>
      </form>

      <p v-if="!accountConfirmed" class="mt-5 text-[16px] leading-6 text-[#687773]">
        Already have an account?
        <RouterLink class="font-semibold text-[#10433F] underline underline-offset-2 hover:text-[#185653]" to="/login">
          Sign in
        </RouterLink>
      </p>
    </section>
  </main>
</template>
