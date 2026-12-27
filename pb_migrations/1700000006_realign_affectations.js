/// <reference path="../pb_data/types.d.ts" />
// Réalignement contrôlé des affectations enseignants_modules.groupes :
// 1. Retire tout groupe incompatible (filière, année ou option).
// 2. Complète les modules tronc commun GIIA 2A/3A restés affectés uniquement à GI-2A/GI-3A
//    avant la création de IDIA-2A/IDIA-3A, en respectant les affectations explicites
//    GI2-S3-M5 -> GI-2A et GI2-S3-M6 -> IDIA-2A.
// Ne supprime aucun utilisateur, mot de passe, séance ou présence existante.
migrate(
  (app) => {
    const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'
    const allGroupes = app.findAllRecords('groupes')
    const grpById = {}
    const grpByNom = {}
    for (const g of allGroupes) {
      if (!g) continue
      grpById[g.id] = g
      grpByNom[g.getString('nom')] = g
    }

    const modById = {}
    for (const m of app.findAllRecords('modules')) {
      if (m) modById[m.id] = m
    }

    function estCompatible(mod, grp) {
      if (!mod || !grp) return false
      const modFil = String(mod.getString('filiere') || '').trim()
      const grpFil = String(grp.getString('filiere') || '').trim()
      if (modFil && grpFil !== modFil) return false
      const modAn = mod.getInt('annee') || 0
      const grpAn = grp.getInt('annee') || 0
      if (modAn > 0 && grpAn !== modAn) return false
      const modOpt = String(mod.getString('option') || '').trim()
      const grpOpt = String(grp.getString('option') || '').trim()
      if (modOpt && grpOpt !== modOpt) return false
      if (modAn === 1 && grpOpt) return false
      return true
    }

    const explicitesParCode = {
      'GI2-S3-M5': ['GI-2A'],
      'GI2-S3-M6': ['IDIA-2A'],
    }

    const gi2 = grpByNom['GI-2A']
    const idia2 = grpByNom['IDIA-2A']
    const gi3 = grpByNom['GI-3A']
    const idia3 = grpByNom['IDIA-3A']

    const allRatt = app.findAllRecords('enseignants_modules')
    for (const r of allRatt) {
      if (!r) continue
      const mod = modById[r.getString('module')]
      if (!mod) continue

      const code = mod.getString('code')
      const modFil = mod.getString('filiere')
      const modAn = mod.getInt('annee')
      const modOpt = mod.getString('option')
      const origIds = r.getStringSlice('groupes') || []

      // 1. Filtrer les groupes incompatibles
      let nextIds = origIds.filter((gid) => estCompatible(mod, grpById[gid]))

      // 2. Réaligner les cas explicites (GI2-S3-M5, GI2-S3-M6)
      if (explicitesParCode[code]) {
        const cibles = explicitesParCode[code]
          .map((nom) => grpByNom[nom])
          .filter((g) => g && estCompatible(mod, g))
          .map((g) => g.id)
        if (cibles.length > 0) {
          nextIds = cibles
        }
      } else if (modFil === FILIERE_GIIA && !modOpt && (modAn === 2 || modAn === 3)) {
        // 3. Tronc commun 2A/3A resté affecté uniquement à GI-*A avant création de IDIA-*A
        const gGi = modAn === 2 ? gi2 : gi3
        const gIdia = modAn === 2 ? idia2 : idia3
        if (gGi && gIdia && nextIds.length === 1 && nextIds[0] === gGi.id) {
          nextIds = [gGi.id, gIdia.id]
        }
      }

      // Dédupliquer en préservant l'ordre
      const seen = {}
      const dedup = []
      for (const gid of nextIds) {
        if (gid && !seen[gid]) {
          seen[gid] = true
          dedup.push(gid)
        }
      }

      const memeTaille = dedup.length === origIds.length
      const memeContenu = memeTaille && dedup.every((id) => origIds.indexOf(id) !== -1)
      if (!memeContenu) {
        r.set('groupes', dedup)
        app.save(r)
      }
    }
  },
  () => {
    // Migration corrective de cohérence : pas de retour arrière destructif.
  },
)
