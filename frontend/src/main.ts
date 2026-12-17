
import { createApp } from 'vue'
import './style.css'
import './lib/amplify'
import App from './App.vue'
import { pinia } from './stores/pinia'
import router from './router'

async function startApp() {
  const useLocalMocks =
    import.meta.env.DEV &&
    import.meta.env.VITE_API_MOCKS !== 'false' &&
    (!import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE_URL.startsWith('/'))

  if (useLocalMocks) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledFrame: 'bypass' })
  }

  createApp(App).use(pinia).use(router).mount('#app')
}

void startApp()
