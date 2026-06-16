# Groggy Grog — Berry Ride

Un runner 3D façon Temple Run, fait en Three.js + Vite. Pars de La Torse, traverse Aix-en-Provence à vélo, ramasse les fruits rouges et file jusqu'à la boutique.

## Jouer en local

```bash
npm install
npm run dev
```

Vite ouvre le jeu sur http://localhost:5173 (et expose une adresse réseau pour tester sur mobile via le même Wi-Fi).

## Contrôles

- Balaye / flèches ← → : changer de voie
- Balaye haut / ↑ / espace : sauter
- Balaye bas / ↓ : se baisser

## Déploiement

Le push sur `main` déclenche un build automatique via GitHub Actions et publie le jeu sur GitHub Pages (voir `.github/workflows/deploy.yml`). Aucune installation manuelle requise.
