# Règles de travail et itinéraires

[Carnet Snowflake](README.md) · [Synopsis détaillé](synopsis.md) · [Consignes de lecture du manuscrit](../../livre/fr/introduction.md)

Ces notes préparent le découpage. Le manuscrit de démonstration contient déjà la règle de la fleur et de la pièce. Les itinéraires et le compteur d’échecs restent à intégrer aux passages jouables.

## Tests d’amour

Une fleur suffit. Détacher les pétales un à un en alternant « Il m’aime » et « Il m’aime pas », en commençant par « Il m’aime ». Le dernier pétale détermine le résultat. Une pièce permet de jouer sans fleur.

| Résultat | Fleur | Pièce |
| --- | --- | --- |
| Réussite | Il m’aime | Face |
| Échec | Il m’aime pas | Pile |

## Acte I · Atteindre le pont

**Aucun itinéraire ne doit tuer le lecteur par malchance seule.** Le choix de la route ne constitue jamais une erreur. La difficulté vient du nombre d’occasions de se tromper.

- Plusieurs routes mènent au pont. Certaines comportent peu d’embûches, d’autres beaucoup.
- Un seul compteur d’échecs, initialisé à zéro. Un mauvais choix ou un test raté ajoute un échec. La mort survient au troisième échec cumulé.
- Au maximum deux tests aléatoires sur un trajet complet, y compris les portions communes à plusieurs routes. Un lecteur qui joue juste survit même s’il rate les deux.
- Les informations du récit doivent permettre de déduire les bonnes décisions. Après une mort, le lecteur peut mieux jouer en recommençant.
- Une fois sur le pont, la déclaration mène au rendez-vous. La possibilité d’être tué par Godzilla en lui déclarant sa flamme a été écartée.

## Morts comiques

Le ton recherché est celui d’un *die and retry* humoristique. La petite fin dépend de la dernière embûche rencontrée. Les exemples évoqués restent à répartir lors du découpage.

- Se faire écraser ou percuter dans la panique.
- Être englouti par le flot provoqué par le passage de Godzilla.
- Être écrasé par un immeuble qui s’effondre.

Ces incidents montrent que la seule présence de Godzilla met les habitants en danger, même s’il n’est pas agressif. Leur nombre exact, leur emplacement et les choix qui les précèdent restent ouverts.

## Vérification lors du découpage

Pour chaque route, suivre les choix corrects et supposer que tous les tests échouent. Le lecteur doit parvenir vivant au rendez-vous. Vérifier également que chaque mort prévue peut être atteinte au troisième échec et qu’un indice permet d’éviter chaque erreur de jugement.

### Repère de difficulté

Pour un trajet comportant exactement deux tirages indépendants et équilibrés, à nombre d’erreurs de décision fixé, la probabilité d’atteindre le seuil de trois échecs est la suivante.

| Erreurs de décision | Condition de mort | Probabilité |
| --- | --- | ---: |
| 0 | Impossible | 0 % |
| 1 | Les deux tirages échouent | 25 % |
| 2 | Au moins un tirage échoue | 75 % |
| 3 | Le seuil est atteint même avec deux réussites | 100 % |

Ce calcul prend une pièce équilibrée comme référence. Une fleur suit la parité de son nombre de pétales. Les chiffres ne prédisent donc pas la fréquence des fins avec de vraies fleurs ou sur des trajets de longueurs différentes.
