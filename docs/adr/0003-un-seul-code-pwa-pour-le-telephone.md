# Un seul code web : la même interface pour le bureau et le téléphone (PWA)

Pour le téléphone, on a fait une application web installable (PWA, avec Vite et `vite-plugin-pwa`) plutôt qu'une application native. Elle partage tout son code (`src/`) avec l'application Tauri. Le comportement propre à chaque plateforme (fenêtre flottante sur le bureau, plein écran tactile sur le téléphone) est choisi au lancement, selon que l'API Tauri est présente ou non. Le service worker est désactivé dans le build Tauri.

## Options envisagées

- **Application native ou Tauri mobile** : seul moyen de sonner téléphone verrouillé. Rejetée pour sa complexité (SDK Android, comptes développeur, stores) par rapport au besoin.
- **PWA** : retenue.

## Conséquences

- Sur téléphone, une page web est suspendue quand l'écran se verrouille : **le son de fin ne joue que si le téléphone reste déverrouillé**. Pour limiter le problème, l'écran est maintenu allumé pendant le décompte (Wake Lock API).
- Le « toujours au premier plan » n'existe que sur le bureau.
