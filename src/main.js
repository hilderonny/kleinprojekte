import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import { useDataStore, persistDataStore } from './stores/data.js'
import './style.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: () => import('./views/TodayView.vue') },
    { path: '/projekte', component: () => import('./views/ProjectsView.vue') },
    { path: '/projekt/:id', component: () => import('./views/ProjectView.vue'), props: true },
    { path: '/kontakte', component: () => import('./views/ContactsView.vue') },
    { path: '/mehr', component: () => import('./views/MoreView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

const app = createApp(App).use(createPinia()).use(router)
persistDataStore(useDataStore())
app.mount('#app')
