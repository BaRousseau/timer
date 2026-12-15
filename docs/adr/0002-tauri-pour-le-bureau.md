# Application de bureau avec Tauri v2

Le minuteur de bureau doit rester au-dessus de toutes les fenêtres, être léger et marcher sur Windows, macOS et Linux. On a choisi Tauri v2 : interface web dans la WebView du système, et une coquille en Rust. L'option « toujours au premier plan » est native, l'installeur fait environ 1,5 Mo, et Rust était déjà installé.

## Options envisagées

- **Nectar** (buildnectar.com) : c'était la demande de départ. Rejetée : c'est un langage compilé en WebAssembly, pas un outil de création d'applications. Son runtime n'a aucune API audio, et il ne fait pas d'applications de bureau.
- **Electron** : rejetée, chaque application embarque Chromium (plus de 100 Mo).
- **Neutralinojs** : encore plus léger, mais l'outillage et l'empaquetage sont moins aboutis.
- **Electrobun** (basé sur Bun) : prometteur mais jeune, surtout sur Windows.

## Conséquences

- Compiler sous Windows demande les outils C++ de Visual Studio et le SDK Windows. Il faut lancer le build depuis PowerShell ou cmd, pas Git Bash : le `link` de Git y prend la place de celui de Microsoft.
- Les installeurs macOS et Linux doivent être compilés sur ces systèmes.
