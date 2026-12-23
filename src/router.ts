import { createRouter, createWebHistory } from 'vue-router'
import AdminView from './views/AdminView.vue'
import AdminPasswordView from './views/AdminPasswordView.vue'
import PlayerView from './views/PlayerView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/player' },
    { path: '/admin', name: 'Admin', component: AdminView },
    { path: '/admin/password', name: 'AdminPassword', component: AdminPasswordView },
    { path: '/player/:code?', name: 'Player', component: PlayerView },
  ],
})

export default router
