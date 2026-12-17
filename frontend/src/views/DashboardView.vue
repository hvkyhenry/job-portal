<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()

async function handleSignOut() {
  await auth.endSession()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-[#F1F5F4] px-6 py-12 font-sans">
    <section class="w-full max-w-[440px] rounded-2xl bg-white p-8 shadow-sm">
      <a class="mb-8 inline-block text-[32px] font-bold leading-none tracking-[-2.5px] text-[#10433F] no-underline" href="/">
        MyCv
      </a>
      <h1 class="mb-2 text-3xl font-bold text-[#202D2B]">
        {{ auth.role === 'recruiter' ? 'Recruiter dashboard' : 'Applicant dashboard' }}
      </h1>
      <p class="mb-6 text-[#687773]">
        Signed in as {{ auth.user?.name || auth.user?.email || 'user' }}.
      </p>

      <div class="rounded-lg bg-[#E5EFEC] px-4 py-3 text-[#10433F]">
        <span class="font-semibold">Your role:</span>
        {{ auth.role }}
      </div>

      <button
        class="mt-6 h-12 w-full rounded-lg bg-[#10433F] text-sm font-bold text-white transition hover:bg-[#185653]"
        type="button"
        @click="handleSignOut"
      >
        Sign out
      </button>
    </section>
  </main>
</template>
