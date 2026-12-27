import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { useToastStore } from './toast.js'

export const useNotificationsStore = defineStore('notifications', () => {
  const items = ref([])
  let unsubscribeFn = null
  let abonnePour = ''
  let timerSecours = null

  const nonLues = computed(() => items.value.filter((n) => !n.lu).length)

  async function charger(userId) {
    if (!userId) return
    try {
      const res = await pb.collection('notifications').getList(1, 30, {
        sort: '-creeLe',
        filter: `destinataire = "${userId}"`,
      })
      items.value = res.items
    } catch {
      // ignorer si non autorisé
    }
  }

  async function abonner(userId) {
    if (!userId || abonnePour === userId) return
    await desabonner()
    abonnePour = userId
    await charger(userId)

    const toast = useToastStore()
    let sseOk = false
    try {
      unsubscribeFn = await pb.collection('notifications').subscribe('*', (evt) => {
        if (evt.record?.destinataire !== userId) return
        if (evt.action === 'create') {
          const existe = items.value.some((n) => n.id === evt.record.id)
          if (!existe) {
            items.value = [evt.record, ...items.value].slice(0, 30)
            toast.push(`${evt.record.titre}: ${evt.record.message}`, 'info', 6000)
          }
        } else if (evt.action === 'update') {
          items.value = items.value.map((n) => (n.id === evt.record.id ? evt.record : n))
        } else if (evt.action === 'delete') {
          items.value = items.value.filter((n) => n.id !== evt.record.id)
        }
      })
      sseOk = true
    } catch {
      // SSE non bloquant : rafraîchissement périodique de secours
    }

    const delai = sseOk ? 30000 : 12000
    timerSecours = setInterval(() => {
      if (abonnePour === userId && (typeof document === 'undefined' || !document.hidden)) {
        charger(userId)
      }
    }, delai)
  }

  async function desabonner() {
    if (timerSecours) {
      clearInterval(timerSecours)
      timerSecours = null
    }
    if (unsubscribeFn) {
      try {
        await unsubscribeFn()
      } catch {
        // ignore
      }
      unsubscribeFn = null
    }
    abonnePour = ''
    items.value = []
  }

  async function marquerLue(id) {
    const cible = items.value.find((n) => n.id === id)
    if (!cible || cible.lu) return
    items.value = items.value.map((n) => (n.id === id ? { ...n, lu: true } : n))
    try {
      const updated = await pb.collection('notifications').update(id, { lu: true })
      items.value = items.value.map((n) => (n.id === id ? updated : n))
    } catch {
      // ignore
    }
  }

  async function toutMarquerLu() {
    const nonLuesList = items.value.filter((n) => !n.lu)
    if (nonLuesList.length === 0) return
    await Promise.allSettled(nonLuesList.map((n) => marquerLue(n.id)))
  }

  async function supprimer(id) {
    const precedent = items.value
    items.value = items.value.filter((n) => n.id !== id)
    try {
      await pb.collection('notifications').delete(id)
    } catch (err) {
      items.value = precedent
      throw err
    }
  }

  async function toutSupprimer() {
    const precedent = items.value
    items.value = []
    try {
      await apiRequest('/api/presenceqr/notifications/supprimer-tout', { method: 'POST' })
    } catch (err) {
      items.value = precedent
      throw err
    }
  }

  return { items, nonLues, charger, abonner, desabonner, marquerLue, toutMarquerLu, supprimer, toutSupprimer }
})
