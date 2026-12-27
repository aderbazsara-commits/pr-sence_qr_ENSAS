# Entraînement Python alternatif (scikit-learn) compatible avec pb_hooks/ml_core.js
# Corrige le bug précédent : applique StandardScaler et exporte bien mu et sd dans ml/model.json.
import json
import datetime
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, brier_score_loss
from sklearn.preprocessing import StandardScaler

NOMS = [
    'tauxAbsenceRecent',
    'absencesConsecutives',
    'tendanceAbsence',
    'creneauTot',
    'creneauTard',
    'retardMoyenMin',
]

# 1. Charger les données synthétiques
h1 = pd.read_csv('ml/data_H1.csv')
h2 = pd.read_csv('ml/data_H2.csv')

# 2. Mélange explicite par étudiant avant découpage (P1-I03)
rng = np.random.default_rng(1)
etudiants = h1['etudiant'].unique()
rng.shuffle(etudiants)

train_ids = set(etudiants[:80])
val_ids = set(etudiants[80:100])
test_ids = set(etudiants[100:120])

train = h1[h1['etudiant'].isin(train_ids)]
validation = h1[h1['etudiant'].isin(val_ids)]
test = h1[h1['etudiant'].isin(test_ids)]

# 3. Sélection de C sur la validation avec standardisation
scaler_val = StandardScaler()
X_tr = scaler_val.fit_transform(train[NOMS])
X_va = scaler_val.transform(validation[NOMS])
X_te = scaler_val.transform(test[NOMS])
X_h2 = scaler_val.transform(h2[NOMS])

meilleur_C = 1.0
meilleur_score = -1.0

for C in [0.01, 0.1, 0.5, 1.0, 10.0]:
    modele = LogisticRegression(C=C, max_iter=1000)
    modele.fit(X_tr, train['y'])
    preds = modele.predict_proba(X_va)[:, 1]
    auc = roc_auc_score(validation['y'], preds)
    if auc > meilleur_score:
        meilleur_score = auc
        meilleur_C = C

print('Meilleur C (validation) :', meilleur_C, 'AUC val =', round(meilleur_score, 3))

# 4. Évaluation unique sur le test H1 et sur H2 décalé
modele = LogisticRegression(C=meilleur_C, max_iter=1000)
modele.fit(X_tr, train['y'])

preds_te = modele.predict_proba(X_te)[:, 1]
preds_h2 = modele.predict_proba(X_h2)[:, 1]
print('AUC Test H1 :', round(roc_auc_score(test['y'], preds_te), 3), '| Brier :', round(brier_score_loss(test['y'], preds_te), 3))
print('AUC Test H2 :', round(roc_auc_score(h2['y'], preds_h2), 3), '| Brier :', round(brier_score_loss(h2['y'], preds_h2), 3))

# 5. Réentraînement final sur Train + Validation avec export mu & sd (OBLIGATOIRE pour ml_core.js)
train_val = pd.concat([train, validation])
scaler_final = StandardScaler()
X_tv = scaler_final.fit_transform(train_val[NOMS])

modele_final = LogisticRegression(C=meilleur_C, max_iter=1000)
modele_final.fit(X_tv, train_val['y'])

model_json = {
    'type': 'logreg',
    'architecture': 'Régression logistique (scikit-learn, L2)',
    'noms': NOMS,
    'mu': scaler_final.mean_.tolist(),
    'sd': [float(v) if v != 0 else 1.0 for v in scaler_final.scale_.tolist()],
    'w': modele_final.coef_[0].tolist(),
    'b': float(modele_final.intercept_[0]),
    'seuils': {'moyen': 0.2, 'eleve': 0.35},
    'seuilDefaut': 0.3,
    'version': '2.0.0',
    'date': datetime.date.today().isoformat(),
    'donnees': 'synthetiques',
    'outil': 'scikit-learn LogisticRegression (StandardScaler inclus)',
}

with open('ml/model.json', 'w', encoding='utf-8') as fichier:
    json.dump(model_json, fichier, indent=2)

print('ml/model.json écrit avec succès (mu et sd inclus) !')
