import { mkdirSync, writeFileSync } from 'node:fs'
import { genere, H1, H2, core } from './generateur.mjs'

function csv(H, seed) {
  const lignes = ['etudiant,' + core.NOMS.join(',') + ',y']
  genere(H, seed).forEach((etu, i) => etu.forEach((r) => lignes.push([i, ...r.x, r.y].join(','))))
  return lignes.join('\n')
}
mkdirSync('ml', { recursive: true })
writeFileSync('ml/data_H1.csv', csv(H1, 1))
writeFileSync('ml/data_H2.csv', csv(H2, 500))
console.log('CSV écrits dans ml/')