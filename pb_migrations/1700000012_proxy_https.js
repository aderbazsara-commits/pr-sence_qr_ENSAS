/// <reference path="../pb_data/types.d.ts" />
// Derrière le proxy HTTPS local, la vraie adresse IP du client est dans X-Forwarded-For
migrate(
  (app) => {
    const settings = app.settings()
    settings.trustedProxy.headers = ['X-Forwarded-For']
    app.save(settings)
  },
  (app) => {
    const settings = app.settings()
    settings.trustedProxy.headers = []
    app.save(settings)
  },
)