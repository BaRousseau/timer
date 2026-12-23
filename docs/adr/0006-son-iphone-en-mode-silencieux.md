# Sur iPhone, le son passe outre le bouton silencieux : deux mécanismes, à garder tous les deux

Par défaut, Safari traite le son Web Audio comme des effets de jeu et le coupe en mode silencieux ou vibreur. Une alarme qu'on n'entend pas ne sert à rien. On a donc décidé de jouer le son au volume « média », même en mode silencieux. La page s'annonce comme lecteur multimédia de deux façons :

1. `navigator.audioSession.type = "playback"` (iOS 17 et plus) ;
2. une piste `<audio>` **silencieuse, jouée en boucle** pendant le décompte (générée en WAV dans `chime.js`). C'est la solution de repli connue, nécessaire là où la première ne suffit pas.

Les deux sont déclenchés au moment où l'on appuie sur « démarrer », car iOS n'autorise le son qu'à la suite d'un geste de l'utilisateur.

## Conséquences

- Ne pas supprimer la piste silencieuse, même si elle paraît inutile : sans elle, le son peut redevenir muet en mode vibreur.
- La piste silencieuse tourne jusqu'à ce qu'on ferme le « 0 », et seulement là elle est mise en pause. Ne pas l'arrêter plus tôt : la v1.9.1 la déchargeait au verrouillage, la v1.9.2 juste après le son de fin, et les deux fois le son de fin ne s'entendait plus sur iPhone (v1.9.2 : même hors mode silencieux). Revenu au comportement de la v1.9.0 en v1.9.3.
- Le lecteur « Timer » reste donc sur l'écran verrouillé, en boucle sur 0 seconde, et le toucher peut ouvrir une autre PWA. Accepté : de toute façon, même arrêtée, iOS garde ce lecteur (en pause), et aucune page web ne peut l'enlever de façon fiable.
- Pendant un décompte, le minuteur peut apparaître comme « en lecture » dans le centre de contrôle et sur l'écran verrouillé de l'iPhone.
- Le seul moyen de couper le son est le bouton haut-parleur du minuteur ou les touches de volume, pas le bouton silencieux.
- Ne jamais ajouter de son qui passe par la synthèse vocale de l'appareil : voir l'ADR 0001.
