import { createApp } from 'vue'
import { createWebHistory, createRouter } from 'vue-router'
import './style.css'

const app = createApp(App)

import App from './App.vue'
import Landing from '@/views/Landing.vue'
import ShowDrawing from '@/views/ShowDrawing.vue'

const routes = [
  { 
    path: '/',
    name: 'landing',
    component: Landing
  },
  { 
    path: '/d/:id',
    name: 'drawing.show',
    component: ShowDrawing
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

app.use(router)

import PrimeVue from 'primevue/config'
app.use(PrimeVue, { unstyled: true })

import VueTippy from 'vue-tippy'
import 'tippy.js/dist/tippy.css'
app.use(VueTippy)

app.mount('#app')
