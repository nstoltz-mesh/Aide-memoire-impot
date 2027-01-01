# Compteur de points

Application web pour compter les points d'une partie de Uno sur un cellulaire. Elle s'installe sur l'écran d'accueil et fonctionne hors ligne.

Projet personnel, sans lien avec Mattel. Uno est une marque de Mattel.

## Installer sur le cell

Ouvrir https://nstoltz-mesh.github.io/Aide-memoire-impot/ une première fois avec une connexion, puis :

- **iPhone (Safari)** : Partager, puis « Sur l'écran d'accueil »
- **Android (Chrome)** : menu ⋮, puis « Ajouter à l'écran d'accueil »

Les points restent sur l'appareil. Effacer les données du navigateur les efface aussi.

## Pointage

| Carte | Points |
|---|---|
| 0 à 9 | Valeur de la carte |
| +2, Inversion, Passe | 20 |
| Joker, Joker +4 | 50 |
| Spécial (personnalisable, échange de mains) | 40, modifiable |

- **Classique** : le gagnant de la manche prend les points des autres. Le premier à la cible gagne.
- **Inversé** : chacun accumule ses propres points. Dès qu'un joueur atteint la cible, le plus bas total gagne. Une égalité donne une victoire partagée.

## Développement

Aucune dépendance à installer.

```
npm test      # tests du pointage (Node 20 ou plus)
npm start     # http://localhost:8080
```

| Fichier | Rôle |
|---|---|
| `score.js` | Calcul des points, sans interface |
| `app.js` | Écrans, saisie, sauvegarde |
| `sw.js` | Mode hors ligne. Ajouter tout nouveau fichier à `FILES` |

Publication : GitHub Pages, branche `main`, dossier racine. Chaque push met le site à jour. Lancer `npm test` avant de pousser.
