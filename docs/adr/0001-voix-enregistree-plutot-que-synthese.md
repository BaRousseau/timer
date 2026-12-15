# Les avertissements parlés du mode enfants sont des fichiers audio, pas la synthèse vocale de l'appareil

En mode enfants, les phrases (« Plus que cinq minutes ! », « Plus qu'une minute ! », « C'est fini ! ») sont des enregistrements (`src/public/voice/*.wav`) joués via Web Audio, comme la musique de fin. On n'utilise pas la synthèse vocale du navigateur (`speechSynthesis`). Sur iPhone, elle obéit au bouton silencieux : en mode vibreur, la voix était muette. Pire, chaque prise de parole pouvait remettre toute la page sous la règle du silencieux, ce qui coupait aussi les notes de luth. Jouées par Web Audio, les phrases suivent les mêmes règles que la musique, qui fonctionne en mode vibreur.

## Options envisagées

- **`speechSynthesis` (voix de l'appareil)** : rien à enregistrer, et n'importe quel texte possible. Rejetée : muette en mode vibreur sur iPhone, coupe aussi le reste du son, et la qualité de la voix varie selon l'appareil.
- **Fichiers enregistrés joués via Web Audio** : retenue.

## Conséquences

- Changer ou ajouter une phrase demande un nouvel enregistrement : ce n'est plus du simple texte dans le code.
- La voix actuelle (« Hortense » de Windows) manque de naturel. Ce qu'on peut faire à la place est noté dans `IDEES.md`, mais il faudra toujours passer par des fichiers, jamais par `speechSynthesis`.
- Les fichiers sont mis en cache par l'application installée sur le téléphone, ce qui permet le fonctionnement hors ligne.
