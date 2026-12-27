import { defineStore } from 'pinia'
import { ref } from 'vue'

let seq = 0

export const useToastStore = defineStore('toast', () => {
  const items = ref([])

  function push(message, type = 'info', dureeMs = 4500) {
    const id = ++seq
    items.value.push({ id, message, type })
    if (dureeMs > 0) {
      setTimeout(() => retirer(id), dureeMs)
    }
    return id
  }

  function retirer(id) {
    items.value = items.value.filter((i) => i.id !== id)
  }

  return { items, push, retirer }
})
