import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import { useDataStore } from './stores/data.js'
import './style.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: () => import('./views/ProjectsView.vue') },
    { path: '/projekt/:name', component: () => import('./views/ProjectView.vue'), props: true },
    { path: '/mehr', component: () => import('./views/MoreView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

const app = createApp(App).use(createPinia()).use(router)
const store = useDataStore()
store.init()
setInterval(() => store.tick(), 15000)
navigator.storage?.persist?.().catch(() => {})
app.mount('#app')
