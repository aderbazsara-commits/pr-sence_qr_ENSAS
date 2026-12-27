<script setup>
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import { useNotificationsStore } from '@/stores/notifications.js'
import { construireLocationRedirect, extraireRedirect } from '@/lib/redirect.js'

const auth = useAuthStore()
const notifs = useNotificationsStore()
const route = useRoute()
const router = useRouter()

const spaces = [
  { role: 'etudiant', label: 'Espace étudiant', who: 'un étudiant', domain: '@uca.ac.ma' },
  { role: 'enseignant', label: 'Espace enseignant', who: 'un enseignant', domain: '@uca.ac.ma' },
  { role: 'administrateur', label: 'Espace administration', who: 'un administrateur', domain: '@uca.ac.ma' },
]

const active = ref('etudiant')
const current = computed(() => spaces.find((s) => s.role === active.value) || spaces[0])

const email = ref('')
const password = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')
const fieldErrors = ref({})
const tabRefs = ref([])

function choose(role) {
  active.value = role
  error.value = ''
  fieldErrors.value = {}
}

function onTabKey(ev, index) {
  const last = spaces.length - 1
  let next = -1
  if (ev.key === 'ArrowRight') next = index === last ? 0 : index + 1
  else if (ev.key === 'ArrowLeft') next = index === 0 ? last : index - 1
  else if (ev.key === 'Home') next = 0
  else if (ev.key === 'End') next = last
  if (next < 0) return
  ev.preventDefault()
  choose(spaces[next].role)
  nextTick(() => tabRefs.value[next]?.focus())
}

function validate() {
  const errs = {}
  const e = email.value.trim().toLowerCase()
  if (!e) errs.email = 'Saisissez votre adresse e-mail.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) errs.email = 'L’adresse e-mail n’est pas valide.'
  else if (!e.endsWith(current.value.domain)) {
    errs.email = `L’adresse d’${current.value.who} se termine par ${current.value.domain}. Vérifiez l’espace choisi.`
  }
  if (!password.value) errs.password = 'Saisissez votre mot de passe.'
  fieldErrors.value = errs
  return Object.keys(errs).length === 0
}

async function submit() {
  error.value = ''
  if (!validate()) return
  busy.value = true
  try {
    const user = await auth.connexion(email.value.trim().toLowerCase(), password.value, active.value)
    await notifs.abonner(user.id)
    const redirectRaw = extraireRedirect(route.query.redirect)
    if (user.mustChangePassword) {
      await router.replace(
        redirectRaw ? { path: '/profil', query: { redirect: redirectRaw } } : '/profil',
      )
    } else {
      await router.replace(construireLocationRedirect(redirectRaw, '/'))
    }
  } catch (err) {
    if (err?.code === 'MAUVAIS_ESPACE') {
      error.value = `Ce compte n’est pas un compte ${current.value.who.replace('un ', '')}. Choisissez l’espace qui correspond à votre compte.`
    } else if (err?.status === 429) {
      error.value = 'Trop de tentatives de connexion. Patientez 5 minutes avant de réessayer.'
    } else if (err?.status === 400 || err?.status === 401 || err?.status === 403) {
      error.value = 'Adresse e-mail ou mot de passe incorrect. Seules les personnes inscrites par l’administration peuvent se connecter.'
    } else {
      error.value = 'Impossible de joindre le serveur. Vérifiez votre connexion locale.'
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login">
    <div class="photo">
      <img src="/img/ecole.jpg" alt="" />
      <div class="hero">
        <p class="hero-title">Votre espace numérique</p>
        <p class="hero-sub">La digitalisation au service de votre parcours académique</p>
      </div>
    </div>
    <main class="panel">
      <div class="inner">
        <img
          class="logo"
          src="/img/logo-uca-ensa.png"
          alt="Université Cadi Ayyad, École Nationale des Sciences Appliquées de Safi"
          width="732"
          height="181"
        />
        <h1>Bienvenue à PrésenceQR</h1>
        <p class="lead">Utilisez le compte qui vous a été remis par l’administration.</p>

        <div class="tabs-wrap">
          <div class="tabs" role="tablist" aria-label="Choix de l’espace">
            <button
              v-for="(s, i) in spaces"
              :id="`tab-${s.role}`"
              :key="s.role"
              :ref="(el) => { if (el) tabRefs[i] = el }"
              type="button"
              role="tab"
              class="tab"
              :class="{ on: active === s.role }"
              :aria-selected="active === s.role"
              :aria-controls="`panel-${s.role}`"
              :tabindex="active === s.role ? 0 : -1"
              @click="choose(s.role)"
              @keydown="onTabKey($event, i)"
            >{{ s.label }}</button>
          </div>
        </div>

        <div :id="`panel-${active}`" role="tabpanel" :aria-labelledby="`tab-${active}`">
          <form novalidate @submit.prevent="submit">
            <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
            <div class="field">
              <label for="email">Adresse e-mail</label>
              <input
                id="email"
                v-model="email"
                type="email"
                inputmode="email"
                autocomplete="username"
                autocapitalize="off"
                spellcheck="false"
                :aria-invalid="!!fieldErrors.email"
                :aria-describedby="fieldErrors.email ? 'email-err' : undefined"
              />
              <p v-if="fieldErrors.email" id="email-err" class="field-error">{{ fieldErrors.email }}</p>
            </div>
            <div class="field">
              <label for="password">Mot de passe</label>
              <input
                id="password"
                v-model="password"
                :type="show ? 'text' : 'password'"
                autocomplete="current-password"
                :aria-invalid="!!fieldErrors.password"
                :aria-describedby="fieldErrors.password ? 'password-err' : undefined"
              />
              <p v-if="fieldErrors.password" id="password-err" class="field-error">{{ fieldErrors.password }}</p>
            </div>
            <label class="check"><input v-model="show" type="checkbox" /> Afficher le mot de passe</label>
            <button class="btn block" type="submit" :disabled="busy">{{ busy ? 'Connexion…' : 'Se connecter' }}</button>
          </form>

          <details v-if="active === 'etudiant'" class="login-help">
            <summary>Compte oublié ou appareil déjà associé ?</summary>
            <div class="login-help-body">
              <p>
                Par sécurité, PrésenceQR associe un téléphone à un seul compte étudiant et
                n’affiche jamais l’identité ni l’e-mail d’un autre compte.
              </p>
              <ul>
                <li>
                  Connectez-vous avec votre adresse institutionnelle
                  <strong>@uca.ac.ma</strong> pour vérifier votre profil.
                </li>
                <li>
                  Si vous ne retrouvez plus le compte lié à ce téléphone ou si vous avez changé
                  d’appareil, contactez l’administration de l’ENSA Safi muni de votre carte
                  d’étudiant pour faire réinitialiser l’association.
                </li>
                <li>
                  Pendant un cours, votre enseignant peut accorder une autorisation exceptionnelle
                  à usage unique pour la séance en cours.
                </li>
              </ul>
            </div>
          </details>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login {
  --navy: #0f2a5c;
  --blue: #2478c2;
  --sky: #e8f1fa;
  --ink: #1b2433;
  --muted: #566176;
  --white: #ffffff;
  --radius: 6px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--white);
  color: var(--ink);
}
.photo { position: relative; overflow: hidden; background: var(--navy); container-type: inline-size; }
.photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; display: block; image-rendering: -webkit-optimize-contrast; filter: contrast(1.04) saturate(1.06); }
.photo::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(10, 40, 90, 0.28), rgba(10, 40, 90, 0) 38%); pointer-events: none; }
.hero { position: absolute; z-index: 1; top: clamp(1.6rem, 9vh, 4.8rem); left: 0; right: 0; padding: 0 clamp(1rem, 4vw, 3rem); text-align: center; color: #fff; font-family: 'Montserrat', 'Segoe UI', Arial, sans-serif; text-shadow: 0 2px 12px rgba(0, 20, 60, 0.45), 0 1px 2px rgba(0, 20, 60, 0.4); }
.hero p { margin: 0; }
.hero-title { font-weight: 700; text-transform: uppercase; letter-spacing: 0.01em; line-height: 1.1; font-size: clamp(1.1rem, 5.6cqw, 3rem); white-space: nowrap; }
.hero-sub { margin-top: 0.55rem; font-weight: 400; line-height: 1.3; font-size: clamp(0.72rem, 2.85cqw, 1.55rem); }
@container (min-width: 600px) { .hero-sub { white-space: nowrap; } }
.panel { display: flex; align-items: center; justify-content: center; padding: clamp(1.5rem, 4vw, 3rem); }
.inner { width: 100%; max-width: 520px; }
.logo { display: block; width: 100%; max-width: 380px; height: auto; margin: 0 auto 1.8rem; }
h1 {
  text-align: center;
  margin: 0 0 0.4rem;
  color: var(--navy);
  font-size: clamp(1.6rem, 2.4vw, 2.1rem);
  font-family: 'Source Sans 3', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  border-bottom: none;
  padding-bottom: 0;
  display: block;
}
.lead { text-align: center; color: var(--muted); font-size: 1.05rem; margin: 0 0 1.6rem; }
.tabs-wrap { container-type: inline-size; margin-bottom: 1.6rem; }
.tabs { display: grid; grid-template-columns: repeat(3, auto); justify-content: stretch; gap: 0.5rem; }
.tab {
  min-height: 46px; padding: 0.4rem 0.7rem; white-space: nowrap;
  font: inherit; font-weight: 600; font-size: 0.95rem; color: var(--ink);
  background: var(--white); border: 1px solid #9aa6bb; border-radius: var(--radius); cursor: pointer;
}
.tab:hover { background: var(--sky); }
.tab.on { background: var(--blue); border-color: var(--blue); color: var(--white); }
.field { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 1rem; }
.field label { font-weight: 600; color: var(--ink); }
.field input {
  min-height: 46px; padding: 0.55rem 0.8rem; font: inherit; color: var(--ink);
  border: 1px solid #9aa6bb; border-radius: var(--radius); background: var(--white);
}
.field input:focus-visible { outline: 2px solid var(--blue); outline-offset: 0; border-color: var(--blue); }
.field-error { color: #b91c1c; font-size: 0.88rem; margin: 0; }
.check { display: flex; align-items: center; gap: 0.5rem; margin: 0.25rem 0 1.15rem; font-size: 0.95rem; cursor: pointer; }
.btn {
  display: inline-flex; align-items: center; justify-content: center; min-height: 48px;
  padding: 0.65rem 1.2rem; border: none; border-radius: var(--radius);
  background: var(--blue); color: var(--white); font: inherit; font-weight: 700; cursor: pointer;
}
.btn:hover:not(:disabled) { background: var(--navy); }
.btn:disabled { opacity: 0.65; cursor: not-allowed; }
.btn.block { width: 100%; }
.login-help {
  margin-top: 1.1rem; border: 1px solid #d5dce4; border-radius: var(--radius);
  background: var(--sky); padding: 0.7rem 0.9rem; font-size: 0.9rem; color: var(--ink);
}
.login-help summary { cursor: pointer; font-weight: 600; color: var(--navy); list-style-position: inside; min-height: 28px; }
.login-help-body { margin-top: 0.55rem; line-height: 1.45; }
.login-help-body p { margin: 0 0 0.4rem; }
.login-help-body ul { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.3rem; }
@container (max-width: 470px) { .tabs { grid-template-columns: 1fr; } }

@media (max-width: 860px) {
  .login { grid-template-columns: 1fr; grid-template-rows: 180px auto; }
  .photo img { object-position: 50% 38%; }
  .hero { top: 0.8rem; padding: 0 1rem; }
  .hero-sub { margin-top: 0.3rem; }
  .panel { align-items: flex-start; }
}
</style>
