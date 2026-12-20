# Gojira mon amour

Le [carnet Snowflake](docs/snowflake/README.md) rassemble la prémisse, les branches, les fiches des personnages, le synopsis et les règles de jeu. Ces notes d’écriture dévoilent les fins et restent hors des PDF.

Le manuscrit de démonstration comprend quatre paragraphes répartis en trois actes. Pour commencer la rédaction, ouvrir la carte **Ouverture** dans l’éditeur.

## Écrire depuis le graphe

L’éditeur fonctionne sur l’ordinateur où se trouve le dépôt. Avec Node.js 18 ou plus récent, lancer les commandes suivantes à la racine du projet. Seule l’installation initiale des dépendances nécessite une connexion.

```sh
npm ci
npm run editor
```

Ouvrir [l’atelier local](http://127.0.0.1:4317) dans le navigateur. Garder le terminal ouvert pendant l’écriture, puis arrêter le serveur avec `Ctrl+C`. La rédaction fonctionne sans Pandoc ni LaTeX.

- **Naviguer.** Le départ est au centre. Chaque couronne représente un choix supplémentaire sur le chemin le plus court. Déplacer le fond et zoomer à la molette. Les raccourcis « Rejoint » ouvrent le passage d’origine. Un clic sur un état met en évidence les passages correspondants.
- **Écrire.** Cliquer sur une carte pour l’ouvrir en pleine page. Le titre de travail et le résumé sont réservés à l’éditeur. Seuls le texte et les choix sont imprimés. Les états disponibles sont Idée, Brouillon, À relire et Terminé.
- **Relier.** Écrire les choix directement dans le texte. Taper `[[` ou toucher **Renvoi** pour choisir ou créer un passage. Le bouton « + Paragraphe » du graphe crée une idée indépendante.
- **Enregistrer.** Utiliser `Ctrl+S` ou `⌘+S`. Suivre un renvoi ou revenir au graphe enregistre aussi les modifications. `Échap` ferme d’abord les suggestions si elles sont ouvertes, sinon il ramène au graphe. « Annuler les modifications » permet de revenir sans enregistrer. Une modification concurrente bloque l’écriture pour éviter d’écraser une autre version.
- **Organiser.** L’éditeur génère les identifiants, préserve les liens et range chaque passage dans l’acte choisi. Pour retirer une carte, détacher ses liens entrants puis l’archiver. Le départ reste dans le premier acte. Les archives sont conservées sous `livre/fr/archives/`, hors du livre.

Les modifications sont locales, sans envoi automatique à GitHub. Après une modification externe, utiliser le menu « … » puis « Actualiser le graphe ». L’éditeur accepte les résumés seuls et les destinations à créer pendant la préparation. La vérification avant impression demande du texte, des renvois résolus et au moins un passage dans chaque acte. Un passage rédigé est imprimé quel que soit son état.

## Écrire les choix en Markdown

Le récit et les choix partagent la même zone. Pour écrire **un choix sur plusieurs lignes**, toucher **Choix** ou sélectionner du texte puis toucher **Choix**. L’éditeur place `::: choix` au début et `:::` à la fin, chacun sur sa propre ligne.

Dans le récit comme dans les choix, **Entrée** passe à la ligne et **deux fois Entrée** commence un nouveau paragraphe. L’aperçu et le PDF respectent ces retours. Pandoc insère les commandes de saut de ligne dans le LaTeX généré sans modifier les fichiers du manuscrit. Le texte qui revient automatiquement à la ligne au bord de l’écran reste libre de se répartir sur la page imprimée.

Chaque bloc forme **une seule puce** et peut contenir plusieurs paragraphes et renvois. Aucune indentation n’est nécessaire.

```markdown
::: choix
**Première possibilité**
Une précision sur le choix.

Pour *confirmer*, rendez-vous au [[exemple]].
:::

::: choix
**Deuxième possibilité**
Rendez-vous au [[suite]].
:::

Pour recommencer, retournez au [[ouverture]].
```

- **Enchaîner** — avec le curseur dans un bloc et sans sélection, toucher de nouveau **Choix** pour en insérer un autre en dessous. Pour retirer les marqueurs en gardant le texte, sélectionner le contenu du bloc puis toucher **Choix**.
- **Choix courts** — commencer chaque ligne par `- `, même juste après une phrase. Les choix et les sous-listes s’affichent avec des puces rondes. Les tirets cadratins `—` saisis dans les dialogues sont conservés.
- **Mise en forme** — sélectionner du texte puis utiliser la barre pour le gras, l’italique, les listes et les citations. Les raccourcis `Ctrl+B` et `Ctrl+I` fonctionnent aussi avec `⌘` sur Mac.
- **Destinations** — après `[[`, chercher un titre ou un identifiant. Toucher une suggestion ou la choisir avec les flèches et Entrée. L’éditeur insère le renvoi complet. Une nouvelle destination sera créée à l’enregistrement si son renvoi figure toujours dans le texte.
- **Brouillons** — on peut saisir directement `[[quai]]` même si ce passage n’existe pas encore. Le lien « À créer » sous le texte ou sa carte dans le graphe permet de le rédiger. Un avertissement signale les renvois mal formés sans bloquer la sauvegarde.
- **Aperçu** — relire la mise en forme du passage en cours, même avant l’enregistrement et hors connexion. Les renvois affichent les titres de travail et ouvrent les destinations. **Écrire** ramène au Markdown. Pour vérifier les numéros imprimés et la pagination, utiliser **Livre PDF**.

Après la mise à jour de l’ancien éditeur, relancer `npm ci` pour installer le moteur d’aperçu local, puis `npm run editor`. Les fichiers existants restent compatibles.

## Lire le PDF dans l’éditeur

Cliquer sur **Livre PDF** dans le graphe pour ouvrir le livre à la première page, « Comment lire ce livre ». Depuis un paragraphe, le même bouton enregistre les modifications puis ouvre le livre à la page de ce passage. **Retour** ferme l’aperçu et retrouve la vue de départ.

- L’éditeur compile le livre et le livret en arrière-plan à la première ouverture et après une modification du manuscrit ou des modèles LaTeX. **Recompiler** force la génération, notamment après le remplacement d’une illustration.
- **Journal** affiche les étapes et la sortie des outils en direct. On peut continuer à écrire pendant la compilation. Si le texte change entre-temps, relancer la compilation pour obtenir la version à jour.
- Choisir **Livre de poche** pour la lecture ou **Livret A4** pour l’impression. Les boutons à droite permettent d’ouvrir le PDF dans un nouvel onglet ou de le télécharger.
- Si une fiche vide ou un renvoi invalide bloque la compilation, **Corriger le paragraphe** ramène à la fiche concernée. Le dernier PDF réussi reste consultable avec un avertissement. La commande `npm run clean` efface également cette copie.
- Les PDF utilisent le lecteur du navigateur. Sans lecteur intégré, installer `poppler-utils` pour parcourir les pages avec les flèches. Dans ce mode, cliquer sur la page pour l’agrandir. Les renvois cliquables sont disponibles dans le PDF lui-même.

## Compiler

L’éditeur et la ligne de commande utilisent les mêmes outils. Les fichiers OpenType d’EB Garamond sont fournis dans [latex/fonts](latex/fonts) avec leur [licence SIL OFL](latex/fonts/OFL.txt). XeLaTeX les charge directement depuis le dépôt, sans installation de la police dans le système.

Sous Windows avec TeX Live, vérifier que les commandes `pandoc`, `xelatex` et `latexmk` sont disponibles dans le terminal qui lance l’éditeur. Après une mise à jour, redémarrer l’éditeur et cliquer sur **Livre PDF → Recompiler** pour relancer toutes les étapes.

Sur Debian ou Ubuntu, installer Node.js 18 ou plus récent, npm, Pandoc, XeLaTeX et les paquets de composition du livre.

```sh
sudo apt update
sudo apt install nodejs npm pandoc latexmk texlive-xetex texlive-latex-extra \
  texlive-lang-french texlive-pictures texlive-fonts-recommended lmodern
npm ci
npm run build:all
```

| Fichier généré | Usage |
| --- | --- |
| `dist/gojira-mon-amour.pdf` | Livre de poche de 110 × 180 mm avec liens cliquables et marges en miroir |
| `dist/gojira-mon-amour-livret.pdf` | Livret sur A4 paysage avec repères de pli et de coupe |

## Imprimer le livret

Les deux PDF contiennent uniquement l’intérieur du livre. Les quatre faces de couverture sont à prévoir séparément. La numérotation commence à 1 dès l’introduction, sans page de titre ni page de garde.

1. Imprimer le fichier `gojira-mon-amour-livret.pdf` en **A4 paysage, à taille réelle (100 %), en recto verso sur le bord court**. Choisir une page PDF par face et désactiver le mode livret de l’imprimante. Le PDF place déjà deux pages par face. Seul le livret A4 ajoute, si nécessaire, des pages blanches en fin de volume pour atteindre un multiple de quatre.
2. Vérifier sur la première feuille que les traits de coupe délimitent **220 × 180 mm** à plat. Les pointillés au centre marquent le pli.
3. Empiler les feuilles dans l’ordre, les plier au milieu et les assembler par le dos. Rogner les trois côtés libres en suivant les traits de coupe pour obtenir un livre de **110 × 180 mm**.

Pour relier un livre plus épais en cahiers de 16 pages, remplacer `booklet` par `signature=16` dans [le fichier d’imposition](latex/gojira-mon-amour-livret.tex).

## Format des sources

L’éditeur gère automatiquement les fichiers dans [livre/fr](livre/fr). Un paragraphe contient un identifiant stable et, facultativement, un titre de travail (`title`), un résumé (`summary`) et un état (`status` valant `idea`, `draft`, `review` ou `done`). Le corps du fichier contient tout le Markdown du passage, choix compris. Le graphe représente une seule liaison par destination, même si plusieurs choix y mènent.

Pour travailler manuellement, créer un fichier Markdown par paragraphe dans un dossier d’acte. Les sous-dossiers sont acceptés. Par exemple, pour insérer un paragraphe entre l’ouverture et la suite, créer `livre/fr/acte-1/03-bouquet.md`.

```markdown
---
id: bouquet
---

Il reste un pétale.

Pour continuer, rendez-vous au [[suite]].
```

Ajouter ensuite un renvoi `[[bouquet]]` dans l’ouverture. Choisir un identifiant unique composé de lettres sans accent, de chiffres, de tirets ou de traits de soulignement, commençant par une lettre ou un chiffre. Mettre les identifiants purement numériques entre guillemets dans le YAML.

- Conserver les identifiants quand on déplace ou renomme les fichiers. Seuls les identifiants internes comme `bouquet` figurent dans les sources.
- Modifier [introduction.md](livre/fr/introduction.md) pour les consignes de lecture et les tests d’amour.
- Régler le titre, le paragraphe initial (`start`) et l’ordre des actes (`acts`) dans [livre.yaml](livre/fr/livre.yaml). Si le départ change, adapter aussi le renvoi de l’introduction.
- Par défaut, les fichiers de chaque acte suivent l’ordre de leurs noms. Décommenter `seed` pour mélanger les paragraphes de façon reproductible à l’intérieur de chaque acte. Le départ reste en tête du premier acte.
- Modifier [latex/livre.tex](latex/livre.tex) pour les en-têtes, les polices et la présentation des renvois. Les chemins des illustrations sont relatifs à la racine du dépôt.

## Lire les renvois

Le livre est composé en EB Garamond, en noir sur blanc. Un filet vertical délimite chaque passage, choix compris. Son numéro apparaît à gauche de la première ligne, sur les pages paires comme sur les pages impaires.

Le format **pxxx-§yy** indique la page du livre et le rang du passage sur cette page. Par exemple, **p012-§03** désigne le troisième passage qui commence à la page 12. Si le texte se poursuit à la page 13, le filet continue sans répéter le numéro. Le premier nouveau passage de cette page porte le numéro **p013-§01**.

LaTeX recalcule les numéros et les liens cliquables après chaque changement de pagination. Le livret A4 conserve la numérotation du livre de poche. Dans `dist/graph.json`, le champ `number` vaut `null` avant la composition du PDF et contient ensuite le numéro imprimé.

## Vérifier et reconstruire

Chaque commande de compilation régénère ses entrées à partir des sources. Le dossier `dist/` est réservé aux fichiers générés.

| Commande | Résultat |
| --- | --- |
| `npm run editor` | Éditeur local du manuscrit sur le port 4317 |
| `npm run check` | Vérification des paragraphes et des renvois, sans LaTeX |
| `npm run graph` | Graphe des paragraphes et des liens dans `dist/graph.json` |
| `npm run build:md` | Assemblage du manuscrit en Markdown pour Pandoc |
| `npm run build:tex` | Conversion du manuscrit en LaTeX |
| `npm run build:pdf` ou `npm run build` | Compilation au format poche avec les passes de XeLaTeX pilotées par latexmk |
| `npm run build:booklet` ou `npm run build:all` | Compilation des deux PDF |
| `npm test` | Tests du générateur avec des manuscrits temporaires |
| `npm run clean` | Suppression de `dist/` |

Un identifiant en double, un paragraphe vide ou un renvoi inconnu bloque la compilation. Les paragraphes inaccessibles déclenchent un avertissement pour permettre l’écriture de scènes isolées. Les boucles sont autorisées.

## Compilation sur GitHub

À chaque envoi sur `main`, [Compiler le livre](https://github.com/Pascal-Flores/Gojira-Mon-Amour/actions/workflows/livre.yml) lance les tests et fabrique les deux PDF. Dans l’onglet **Actions**, ouvrir l’exécution puis télécharger l’archive **gojira-mon-amour** dans la section **Artifacts**.
