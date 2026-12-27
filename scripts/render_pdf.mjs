import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import PDFDocument from 'pdfkit'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const FONT_REGULAR = path.join(ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

const [, , jsonPath, pdfPath] = process.argv
if (!jsonPath || !pdfPath) {
  console.error('Usage: node render_pdf.mjs <payload.json> <output.pdf>')
  process.exit(1)
}

const payload = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
const doc = new PDFDocument({ size: 'A4', margin: 42 })
const outStream = fs.createWriteStream(pdfPath)
doc.pipe(outStream)

doc.registerFont('Sans', FONT_REGULAR)
doc.registerFont('Sans-Bold', FONT_BOLD)

function drawHeader(title, subtitleLines) {
  doc.font('Sans-Bold').fontSize(16).fillColor('#0b5ed7').text('PrésenceQR — ENSA Safi')
  doc.moveDown(0.2)
  doc.font('Sans-Bold').fontSize(14).fillColor('#16202a').text(title)
  doc.moveDown(0.3)
  doc.font('Sans').fontSize(10).fillColor('#334155')
  for (const line of subtitleLines) {
    doc.text(line)
  }
  doc.moveDown(0.6)
  doc
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .strokeColor('#cbd5e1')
    .stroke()
  doc.moveDown(0.6)
}

function drawTable(columns, rows) {
  const startX = doc.page.margins.left
  const rowHeight = 20

  const renderRow = (cells, isHeader) => {
    if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom) {
      doc.addPage()
    }
    const y = doc.y
    let x = startX
    if (isHeader) {
      const totalWidth = columns.reduce((s, c) => s + c.width, 0)
      doc.rect(startX, y - 2, totalWidth, rowHeight).fill('#f1f5f9')
    }
    doc.font(isHeader ? 'Sans-Bold' : 'Sans').fontSize(9).fillColor('#16202a')
    for (let i = 0; i < columns.length; i++) {
      doc.text(String(cells[i] ?? ''), x + 4, y + 3, {
        width: columns[i].width - 8,
        ellipsis: true,
        lineBreak: false,
      })
      x += columns[i].width
    }
    doc.y = y + rowHeight
    doc
      .moveTo(startX, doc.y - 2)
      .lineTo(startX + columns.reduce((s, c) => s + c.width, 0), doc.y - 2)
      .strokeColor('#e2e8f0')
      .stroke()
  }

  renderRow(
    columns.map((c) => c.label),
    true,
  )
  for (const row of rows) {
    renderRow(row, false)
  }
}

if (payload.type === 'feuille_seance') {
  drawHeader(payload.titre, [
    `Module : ${payload.module}`,
    `Groupe : ${payload.groupe}   |   Enseignant : ${payload.enseignant}`,
    `Horaires : ${payload.horaires}   |   Statut : ${payload.statutSeance}`,
    `Généré le : ${payload.genereLe}`,
  ])

  const t = payload.totaux
  doc
    .font('Sans-Bold')
    .fontSize(10.5)
    .fillColor('#16202a')
    .text(
      `Effectif : ${t.effectif}   |   Présents : ${t.presents}   |   En retard : ${t.retards}   |   Absents : ${t.absents}`,
    )
  doc.moveDown(0.6)

  drawTable(
    [
      { label: 'Étudiant', width: 150 },
      { label: 'E-mail', width: 160 },
      { label: 'Statut', width: 70 },
      { label: 'Arrivée', width: 80 },
      { label: 'Saisie', width: 50 },
    ],
    payload.lignes.map((l) => [l.nom, l.email, l.statut, l.arrivee, l.saisie]),
  )
} else if (payload.type === 'bilan_module') {
  drawHeader(payload.titre, [
    `Module : ${payload.module}`,
    `Semestre : ${payload.semestre}   |   Séances analysées : ${payload.nbSeancesTotal}`,
    `Généré le : ${payload.genereLe}`,
  ])

  drawTable(
    [
      { label: 'Étudiant', width: 160 },
      { label: 'Groupe', width: 90 },
      { label: 'Séances', width: 60 },
      { label: 'Présences', width: 70 },
      { label: 'Retards', width: 60 },
      { label: 'Taux', width: 70 },
    ],
    payload.bilans.map((b) => [b.nom, b.groupe, b.nbSeances, b.nbPresences, b.nbRetards, b.taux]),
  )
}

doc.end()
outStream.on('finish', () => process.exit(0))
outStream.on('error', (err) => {
  console.error(err)
  process.exit(1)
})
