# B03/B04 — Génération PDF côté serveur (`pdfkit`), accents et alphabet arabe

## 1. Comparaison des bibliothèques (sources officielles)

| Critère | **pdfkit** (retenu, serveur) | **jsPDF** (client) | **pdf-lib** (client/serveur) |
|---|---|---|---|
| Modèle | Génération programmatique orientée flux/pages (`PDFDocument`, `doc.text`, primitives vectorielles) — [pdfkit.org](https://pdfkit.org/) | Génération côté navigateur (`jsPDF`) — [artskydj.github.io/jsPDF/docs](https://artskydj.github.io/jsPDF/docs/) | Création/modification de PDF bas niveau sans mise en page texte automatique — [pdf-lib.js.org](https://pdf-lib.js.org/) |
| Polices TTF embarquées | Natif via `doc.registerFont('Sans', '...ttf')` | Nécessite conversion manuelle des polices en VFS Base64 | Nécessite `@pdf-lib/fontkit` séparé |
| Contrôle & intégrité | Génération **côté serveur** à partir des données officielles PocketBase | Dépendant du navigateur client et du bundle JS | Possible en Node mais sans layout texte multi-lignes natif |

## 2. Support des accents français (`é, è, ê, à, ç, œ`)
Les polices PDF standard intégrées (Helvetica) utilisent l’encodage WinAnsi, qui omet certains glyphes (`œ`, flèches `→`, etc.).
PrésenceQR embarque la police **DejaVu Sans** (`node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf` et `DejaVuSans-Bold.ttf`) enregistrée via `doc.registerFont` dans `scripts/render_pdf.mjs`. Tous les caractères accentués français (`PrésenceQR`, `Séance`, `Étudiant`, `→`) s’affichent sans altération.

## 3. Test et comportement avec l’alphabet arabe (B04)
Le script `scripts/render_pdf.mjs` a été testé avec des chaînes contenant des caractères arabes (`Driss Benali (إدريس)`, `Salma Idrissi (سلمى)`), produisant un PDF valide de **22 203 octets**.
- **Constat technique documenté** : la police `DejaVuSans.ttf` contient les glyphes Unicode arabes (pas de carrés manquants), mais `pdfkit` ne réalise pas nativement la mise en forme contextuelle arabe (*Arabic shaping* : ligatures initiales/médianes/finales) ni l’algorithme bidirectionnel (BiDi RTL) sans pré-processeur dédié (`arabic-reshaper` / `bidi-js`). Ce comportement est documenté comme limite connue si des noms exclusivement en arabe non translittérés devaient être imprimés.
