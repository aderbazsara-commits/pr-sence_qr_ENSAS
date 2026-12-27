<template>
  <div class="app-shell">
    <AppHeader v-if="!route.meta.projection && !estPageConnexion" />
    <AppNav v-if="!route.meta.projection && !estPageConnexion" />
    <main :class="classeMain">
      <router-view />
    </main>
    <ToastContainer />
  </div>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import AppNav from '@/components/AppNav.vue'
import ToastContainer from '@/components/ToastContainer.vue'
import { useAuthStore } from '@/stores/auth.js'
import { useNotificationsStore } from '@/stores/notifications.js'

const auth = useAuthStore()
const notifs = useNotificationsStore()
const route = useRoute()

const estPageConnexion = computed(() => route.name === 'login')
const classeMain = computed(() => {
  if (estPageConnexion.value) return 'login-main'
  return route.meta.projection ? 'projection-main' : 'container'
})

onMounted(async () => {
  await auth.initialiser()
  if (auth.estConnecte && auth.user?.id) {
    await notifs.abonner(auth.user.id)
  }
})

watch(
  () => auth.user?.id,
  async (uid) => {
    if (uid && auth.estConnecte) {
      await notifs.abonner(uid)
    } else {
      await notifs.desabonner()
    }
  },
)
</script>

<style scoped>
.projection-main {
  min-height: 100vh;
  padding: 1rem;
}

.login-main {
  min-height: 100vh;
}
</style>
