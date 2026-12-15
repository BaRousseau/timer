# Idées pour plus tard

## Voix plus naturelle en mode enfants

Aujourd'hui, les trois phrases du mode enfants sont enregistrées avec la voix Windows
« Hortense » (`src/public/voice/*.wav`). Ça marche, y compris en mode vibreur sur iPhone,
mais la voix n'est pas naturelle.

Pistes :

1. **Enregistrer sa propre voix** (recommandé) : enregistrer les trois phrases au
   dictaphone de l'iPhone, puis les couper, égaliser le volume et remplacer les fichiers.
   Pour des enfants, la voix d'un parent est plus parlante. Gratuit, aucune licence.
   - `5min.wav` : « Plus que cinq minutes ! »
   - `1min.wav` : « Plus qu'une minute ! »
   - `fini.wav` : « C'est fini ! »
2. **Voix de synthèse neuronale** : bien plus naturelle que Hortense, mais il faut passer
   par un service en ligne, avec des conditions d'utilisation à vérifier.

À garder (voir `docs/adr/0001-voix-enregistree-plutot-que-synthese.md`) : jouer les phrases comme fichiers audio via Web Audio, pas avec la voix de
l'appareil (`speechSynthesis`). Sur iPhone, celle-ci obéit au bouton silencieux et peut
couper tout le son de la page.
