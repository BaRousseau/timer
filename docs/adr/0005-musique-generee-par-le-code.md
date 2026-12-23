# Le son de fin est généré par le code, pas un fichier audio

Le son de fin (`src/chime.js`) est synthétisé en direct avec la Web Audio API : au départ un petit morceau (luth en Karplus-Strong, pad « supersaw », basse, kicks doux), aujourd'hui trois notes de piano électrique (voir les mises à jour en bas), avec une réverbération générée. Aucun fichier audio. Ça pèse quelques Ko au lieu de plusieurs Mo, aucune licence n'est en jeu, ça marche hors ligne, et on règle le son en changeant des nombres (poids des basses, tempo, tonalité). C'est comme ça qu'on l'a affiné sur plusieurs tours d'écoute.

## Conséquences

- C'est l'inverse de l'ADR 0001, où la voix est enregistrée : une voix naturelle ne se synthétise pas avec des oscillateurs, une musique si.
- Le morceau est accordé pour que sa note de base soit 417 Hz une octave plus bas (208,5 Hz). C'est un choix de goût : aucun effet de la « fréquence Solfeggio » 417 Hz n'est démontré. Pour changer la tonalité : `TONIC_HZ` (notes du mode enfants) et `playEnd` (son de fin) dans `src/chime.js`.

**Mise à jour (v1.6.0) :** le morceau de ~10 s a été jugé trop long. Il est remplacé par un seul accord doux (~3 s, sans note aiguë ni kick), rejoué toutes les 5 s jusqu'à l'arrêt. Le principe de cet ADR ne change pas : c'est toujours du son généré, dans la même tonalité.

**Mise à jour (v1.7.0) :** accord « très doux, court » (~2 s, cordes plus feutrées), toujours rejoué toutes les 5 s.

**Mise à jour (v1.8.0) :** l'accord n'est plus répété : il joue une seule fois. Ce n'est pas une alarme ; le 0 reste à l'écran jusqu'à ce qu'on le touche.

**Mise à jour (v1.9.0) :** les carillons de type cloche faisaient « réveil ». Le son de fin devient un « Rhodes doux » : deux notes de piano électrique (208,5 Hz puis une tierce au-dessus), attaque feutrée, aigus coupés, léger trémolo, joué une fois.

**Mise à jour (v1.10.0) :** une troisième note, la quinte (choix « R5 » sur la page d'écoute) : les trois notes de l'accord parfait montent, espacées de 0,42 s au lieu de 0,28 s, plus calme. Volume des notes monté d'un cran (0,22 → 0,3, environ +2,7 dB).
