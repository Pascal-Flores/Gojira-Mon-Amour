# Gojira mon amour

Les sources du livre se trouvent dans [livre/fr](livre/fr). Les trois actes contiennent quatre paragraphes d’essai pour vérifier la mise en page, les choix et les renvois. Pour commencer la rédaction, modifier [le premier paragraphe](livre/fr/acte-1/01-ouverture.md) et conserver son identifiant `ouverture`.

## Compiler

Sur Debian ou Ubuntu, installer Node.js 18 ou plus récent, npm, Pandoc, XeLaTeX et les paquets de composition du livre.

```sh
sudo apt update
sudo apt install nodejs npm pandoc latexmk texlive-xetex texlive-latex-extra \
  texlive-lang-french texlive-pictures texlive-fonts-recommended lmodern fonts-ebgaramond
npm ci
npm run build:all
```

| Fichier généré | Usage |
| --- | --- |
| `dist/gojira-mon-amour.pdf` | Livre de poche de 110 × 180 mm avec liens cliquables et marges en miroir |
| `dist/gojira-mon-amour-livret.pdf` | Livret sur A4 paysage avec repères de pli et de coupe |

## Imprimer le livret

1. Imprimer le fichier `gojira-mon-amour-livret.pdf` en **A4 paysage, à taille réelle (100 %), en recto verso sur le bord court**. Choisir une page PDF par face et désactiver le mode livret de l’imprimante. Le PDF place déjà deux pages par face et ajoute les pages blanches nécessaires.
2. Vérifier sur la première feuille que les traits de coupe délimitent **220 × 180 mm** à plat. Les pointillés au centre marquent le pli.
3. Empiler les feuilles dans l’ordre, les plier au milieu et les assembler par le dos. Rogner les trois côtés libres en suivant les traits de coupe pour obtenir un livre de **110 × 180 mm**.

Pour relier un livre plus épais en cahiers de 16 pages, remplacer `booklet` par `signature=16` dans [le fichier d’imposition](latex/gojira-mon-amour-livret.tex).

## Écrire un paragraphe

Créer un fichier Markdown par paragraphe dans un dossier d’acte. Les sous-dossiers sont acceptés. Par exemple, pour insérer un paragraphe entre l’ouverture et la suite, créer `livre/fr/acte-1/03-bouquet.md`.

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
- Modifier [latex/livre.tex](latex/livre.tex) pour la couverture, les polices et la présentation des renvois. Les chemins des illustrations sont relatifs à la racine du dépôt.

## Lire les renvois

Le livre est composé en EB Garamond, en noir sur blanc. Un filet vertical délimite chaque passage, choix compris. Son numéro apparaît à gauche de la première ligne, sur les pages paires comme sur les pages impaires.

Le format **pxxx-§yy** indique la page du livre et le rang du passage sur cette page. Par exemple, **p012-§03** désigne le troisième passage qui commence à la page 12. Si le texte se poursuit à la page 13, le filet continue sans répéter le numéro. Le premier nouveau passage de cette page porte le numéro **p013-§01**.

LaTeX recalcule les numéros et les liens cliquables après chaque changement de pagination. Le livret A4 conserve la numérotation du livre de poche. Dans `dist/graph.json`, le champ `number` vaut `null` avant la composition du PDF et contient ensuite le numéro imprimé.

## Vérifier et reconstruire

Chaque commande de compilation régénère ses entrées à partir des sources. Le dossier `dist/` est réservé aux fichiers générés.

| Commande | Résultat |
| --- | --- |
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
