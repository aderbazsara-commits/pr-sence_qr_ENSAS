// Proxy HTTPS local : la caméra du navigateur n'est autorisée qu'en https:// (ou localhost)
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import https from 'node:https'
import selfsigned from 'selfsigned'

function certificat(dossier, ip) {
  const fichier = path.join(dossier, `cert-${ip || 'local'}.json`)
  if (fs.existsSync(fichier)) return JSON.parse(fs.readFileSync(fichier, 'utf8'))
  const altNames = [
    { type: 2, value: 'localhost' },
    { type: 7, ip: '127.0.0.1' },
  ]
  if (ip) altNames.push({ type: 7, ip })
  const pem = selfsigned.generate([{ name: 'commonName', value: ip || 'localhost' }], {
    days: 365,
    keySize: 2048,
    algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames }],
  })
  const c = { key: pem.private, cert: pem.cert }
  fs.mkdirSync(dossier, { recursive: true })
  fs.writeFileSync(fichier, JSON.stringify(c))
  return c
}

export function demarrerProxyHttps({ dossier, ip, port, portCible }) {
  const serveur = https.createServer(certificat(dossier, ip), (req, res) => {
    const amont = http.request(
      {
        host: '127.0.0.1',
        port: portCible,
        method: req.method,
        path: req.url,
        // on écrase l'en-tête : le client ne peut pas falsifier son adresse IP
        headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress },
      },
      (rep) => {
        res.writeHead(rep.statusCode, rep.headers)
        res.flushHeaders()
        rep.pipe(res)
      },
    )
    amont.on('error', () => {
      if (!res.headersSent) res.writeHead(502)
      res.end()
    })
    res.on('close', () => amont.destroy())
    req.pipe(amont)
  })
  serveur.listen(port, '0.0.0.0')
  return serveur
}