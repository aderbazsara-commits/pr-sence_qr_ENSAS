import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { libelleAnnee } from '@/logic/utilisateurs.js'
import { libelleOption } from '@/logic/referentiel.js'

export class MauvaisEspaceError extends Error {
  constructor() {
    super(
      "Ce compte n'a pas accès à cet espace. Choisissez l'espace correspondant à votre profil.",
    )
    this.name = 'MauvaisEspaceError'
    this.code = 'MAUVAIS_ESPACE'
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(pb.authStore.record || null)
  const token = ref(pb.authStore.token || '')
  const groupe = ref(null)
  const pret = ref(false)

  pb.authStore.onChange((newToken, newRecord) => {
    token.value = newToken
    user.value = newRecord
  })

  const estConnecte = computed(() => Boolean(token.value && user.value && user.value.actif !== false))
  const role = computed(() => user.value?.role || '')
  const estEtudiant = computed(() => role.value === 'etudiant')
  const estEnseignant = computed(() => role.value === 'enseignant')
  const estAdmin = computed(() => role.value === 'administrateur')
  const doitChangerMotDePasse = computed(() => Boolean(user.value?.mustChangePassword))

  const groupeNom = computed(() => groupe.value?.nom || '')
  const filiere = computed(() => groupe.value?.filiere || '')
  const annee = computed(() => groupe.value?.annee || null)
  const anneeLibelle = computed(() => (annee.value ? libelleAnnee(annee.value) : ''))
  const option = computed(() => {
    if (!groupe.value || Number(groupe.value.annee) === 1) return ''
    return groupe.value.option || ''
  })
  const optionLibelle = computed(() => (option.value ? libelleOption(option.value) : ''))

  async function chargerGroupe() {
    if (!user.value?.groupeId) {
      groupe.value = null
      return
    }
    try {
      groupe.value = await pb.collection('groupes').getOne(user.value.groupeId)
    } catch {
      groupe.value = null
    }
  }

  async function initialiser() {
    if (pret.value) return
    if (pb.authStore.isValid) {
      try {
        await pb.collection('users').authRefresh()
        user.value = pb.authStore.record
        if (user.value?.actif === false) {
          pb.authStore.clear()
        } else {
          await chargerGroupe()
        }
      } catch {
        pb.authStore.clear()
      }
    }
    pret.value = true
  }

  async function connexion(email, password, espaceAttendu) {
    const authData = await pb.collection('users').authWithPassword(email.trim().toLowerCase(), password)
    if (espaceAttendu !== undefined && authData.record?.role !== espaceAttendu) {
      deconnexion()
      throw new MauvaisEspaceError()
    }
    user.value = authData.record
    token.value = authData.token
    await chargerGroupe()
    return authData.record
  }

  function deconnexion() {
    pb.authStore.clear()
    user.value = null
    token.value = ''
    groupe.value = null
  }

  async function changerMotDePasse(oldPassword, password, passwordConfirm) {
    if (!user.value) throw new Error('Non connecté.')
    const updated = await pb.collection('users').update(user.value.id, {
      oldPassword,
      password,
      passwordConfirm,
    })
    // Rafraîchir le token et l'enregistrement (car le changement de mot de passe réinitialise le tokenKey)
    await pb.collection('users').authWithPassword(updated.email, password)
    user.value = pb.authStore.record
    return user.value
  }

  return {
    user,
    token,
    groupe,
    groupeNom,
    filiere,
    annee,
    anneeLibelle,
    option,
    optionLibelle,
    pret,
    estConnecte,
    role,
    estEtudiant,
    estEnseignant,
    estAdmin,
    doitChangerMotDePasse,
    initialiser,
    connexion,
    deconnexion,
    changerMotDePasse,
  }
})
