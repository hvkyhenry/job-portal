
import { createApp } from 'vue'
import './style.css'
import './lib/amplify'
import App from './App.vue'
import { pinia } from './stores/pinia'
import router from './router'

createApp(App)
  .use(pinia)
  .use(router)
  .mount('#app')
