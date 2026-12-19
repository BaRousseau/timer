# Sur iPhone, le son passe outre le bouton silencieux : deux mécanismes, à garder tous les deux

Par défaut, Safari traite le son Web Audio comme des effets de jeu et le coupe en mode silencieux ou vibreur. Une alarme qu'on n'entend pas ne sert à rien. On a donc décidé de jouer le son au volume « média », même en mode silencieux. La page s'annonce comme lecteur multimédia de deux façons :

1. `navigator.audioSession.type = "playback"` (iOS 17 et plus) ;
2. une piste `<audio>` **silencieuse, jouée en boucle** pendant le décompte (générée en WAV dans `chime.js`). C'est la solution de repli connue, nécessaire là où la première ne suffit pas.

Les deux sont déclenchés au moment où l'on appuie sur « démarrer », car iOS n'autorise le son qu'à la suite d'un geste de l'utilisateur.

## Conséquences

- Ne pas supprimer la piste silencieuse, même si elle paraît inutile : sans elle, le son peut redevenir muet en mode vibreur.
- La piste silencieuse est déchargée quand la page est masquée (téléphone verrouillé, autre application) et une fois le son de fin joué, puis relancée au retour sur la page. Sinon, l'écran verrouillé affiche un lecteur « Timer » qui boucle sur 0 seconde, même après la fin.
- Pendant un décompte, page affichée, le minuteur peut apparaître comme « en lecture » dans le centre de contrôle de l'iPhone.
- Le seul moyen de couper le son est le bouton haut-parleur du minuteur ou les touches de volume, pas le bouton silencieux.
- Ne jamais ajouter de son qui passe par la synthèse vocale de l'appareil : voir l'ADR 0001.
