# Gojira mon amour · Carnet Snowflake

**Reprendre à [4.3 · Le retour de Godzilla](synopsis.md#43-le-retour-de-godzilla).** Sur le pont d’Avignon, le protagoniste et Godzilla viennent de se donner rendez-vous. La prochaine partie à développer couvre les préparatifs, le retour de Godzilla quelques semaines plus tard et le choix qui clôt l’acte II.

[Personnages](personnages.md) · [Synopsis détaillé](synopsis.md) · [Règles et itinéraires](regles.md) · [Retour au dépôt](../../README.md)

Les citations conservent les formulations de l’auteur, y compris les brouillons. Le reste du carnet consigne les décisions de conception. Les textes à écrire restent à l’auteur. Pour l’accompagnement, avancer par questions, relever les incohérences et attendre ses propositions avant de commenter le texte.

## Avancement au 19 décembre 2026

| Étape | État du travail |
| --- | --- |
| 1. Prémisse | Retenue |
| 2. Résumé à embranchements | Trois actes, deux branches au dernier acte, cinq dénouements et des morts prématurées |
| 3. [Personnages](personnages.md) | Deux fiches principales et quatre secondaires. L’identité du prétendant reste ouverte. |
| 4. [Synopsis détaillé](synopsis.md) | Situation initiale et première rencontre rédigées. Principe des morts prématurées fixé. Reprise au 4.3. |
| 5. Fins | Issues et conséquences émotionnelles définies. Développer chaque fin lors du travail sur les branches. |
| 6. Arborescence | Dessiner les itinéraires, placer les choix et les tests, puis vérifier chaque parcours. |
| 7. Découpage | Résumer chaque passage jouable et ses destinations dans l’éditeur. |
| 8. Rédaction | Écrire le texte définitif et vérifier le livre composé. |

## 1. Prémisse

> Godzilla arrive, et tu ne rêves que d'une chose : pouvoir le voir en vrai, et lui déclarer ta flamme.

*Gojira mon amour* est le titre de travail, en écho à *Hiroshima mon amour*. Le projet est un dating sim sur papier, un livre dont vous êtes le héros offert à un ami fan de Godzilla. Le lecteur incarne cet ami et le récit le tutoie. L’objectif est d’environ 50 pages intérieures au format poche (110 × 180 mm). Le nombre de passages reste à déterminer.

L’histoire se déroule dans la France d’aujourd’hui. Tout le monde connaît Godzilla par la culture populaire, personne ne soupçonnait qu’il existait vraiment. Les autres kaijus relèvent de l’univers du MonsterVerse. Le décalage entre catastrophe collective et préoccupations amoureuses fait rire. Les sentiments, eux, sont sincères.

## 2. Résumé à embranchements

### Les trois actes

| Acte | Événement et conséquence |
| --- | --- |
| I · Premier contact | Godzilla a faim. Venu de Méditerranée, il remonte le Rhône vers la centrale du Tricastin. Le protagoniste part à sa rencontre à Avignon. S’il survit au trajet, sa déclaration aboutit à un rendez-vous. Godzilla fait demi-tour. |
| II · Le retour | Les témoins ont vu le départ de Godzilla sans entendre la conversation. Le protagoniste, désormais héros national, est chargé de le repousser à nouveau. Pour les deux intéressés, c’est le jour du rendez-vous. Le joueur doit lui demander de repartir ou de rester. |
| III A · La reconquête | Pour protéger les habitants, le protagoniste a demandé à Godzilla de partir. Godzilla se croit rejeté. En Méditerranée, un autre kaiju lui fait la cour. La bande de copains propose de prendre le bateau pour le retrouver. |
| III B · La vie commune | Le couple s’installe dans un coin tranquille de la région. La population apprend qui a demandé à Godzilla de rester. L’armée intervient. Le protagoniste doit choisir entre son amour, son pays et le sacrifice. |

### Arbre des décisions

Les repères 4.a, 4.b et 5.a.a à 5.b.c renvoient au résumé initial ci-dessous. Ils sont indépendants des numéros imprimés des paragraphes.

```mermaid
flowchart TD
    trajet["I · Routes vers le pont"] -->|Échecs cumulés| morts["Morts prématurées"]
    trajet -->|Pont atteint| aveu["Déclaration et rendez-vous"]
    aveu --> retour["II · Retour de Godzilla"]
    retour -->|Repartir| mer["III A · Reconquête"]
    retour -->|Rester| terre["III B · Vie commune"]
    mer --> aa["5.a.a · Le rival"]
    mer --> ab["5.a.b · Retrouvailles"]
    terre --> ba["5.b.a · Armée anéantie"]
    terre --> bb["5.b.b · Séparation"]
    terre --> bc["5.b.c · Sacrifice"]
```

**Décision prise pendant l’étape 4.** L’idée initiale d’une déclaration ratée suivie d’un rayon atomique est abandonnée. Le danger vient du trajet. Atteindre le pont garantit le rendez-vous. Les morts comiques forment une famille de fins courtes dont le nombre dépendra des [itinéraires](regles.md). Les cinq dénouements de l’acte III restent distincts.

### Les cinq dénouements

| Repère | Ce qui arrive | Ce que la fin laisse entendre |
| --- | --- | --- |
| 5.a.a | Le prétendant a pris le protagoniste de court. Godzilla se met en couple avec l’autre kaiju. | La consolation en anglais est une vanne du narrateur. Le protagoniste a toujours le cœur brisé. |
| 5.a.b | Le protagoniste reconquiert Godzilla. Ils se retrouvent et envisagent un endroit où ils seraient à l’abri. | **La fin s’arrête aux retrouvailles.** La durée de leur vie commune reste inconnue. |
| 5.b.a | Godzilla anéantit l’armée. Ils vivent leur amour au milieu des décombres. | Le bonheur du couple coexiste avec les remords du protagoniste. |
| 5.b.b | Ils se séparent malgré leur amour. Godzilla repart. | Ils ont éprouvé les limites de la vie commune. La possibilité de se recroiser un jour reste ouverte. |
| 5.b.c | Le protagoniste s’interpose pour protéger Godzilla d’un projectile et meurt. Le chagrin de Godzilla bouleverse les témoins. | L’État renonce à la force et passe à la diplomatie. Godzilla s’en va de lui-même. |

L’auteur a cité *Nausicaä* comme référence pour la dimension héroïque du sacrifice en 5.b.c.

<details>
<summary>Relire le brouillon de l’étape 2 dans les mots de l’auteur</summary>

Les repères ont été uniformisés. Les décisions ultérieures, en particulier le point d’arrêt de 5.a.b, figurent dans les tableaux ci-dessus.

**1**

> Tu es en train de jouer à HoI4, tranquille dans ta chambre, recouverte de poster figurines et body pillow de godzilla.

**2**

> Ta mère t'appelle pour que tu viennes voir les infos en direct : Godzilla est apparu à l'embouchure du rhône, et remonte le fleuve en direction de la centrale de tricastin. Tu décides d'aller à sa rencontre, et de l'attendre au bout du pont d'avignon pour lui déclarer ta flamme

**3**

> Godzilla revient pour un rendez-vous amoureux avec toi, le reste du monde attend que tu repousses à nouveau le monstre, même si toi tu as envie qu'il reste

**4.a**

> Tu as repoussé à nouveau godzilla, pour préserver les habitants de la région, mais Godzilla, le coeur brisé, a décidé de noyer son chagrin dans la méditérannée, où il rencontre un autre kaiju qui lui fait du pied. Reconquêtes en perspective

**4.b**

> Godzilla est resté avec toi, et vous vous êtes installés dans un petit coin tranquille de la région, mais l'armée ne l'entend pas de cette oreille. Il faudra choisir l'amour, la patrie ou le sacrifice

**5.a.a**

> tu as tenté de reconquérir godzilla mais l'autre kaiju t'as pris de court, tu as le coeur brisé mais comme on dit : "there's plenty fish in the sea"

**5.a.b**

> bravo tu as reconquis godzilla, et vous allez vous installer à un endroit où personne ne pourra jamais vous faire de mal

**5.b.a**

> Godzilla raie l'armée de la carte, et vous vivez un amour heureux au milieu des décombres d'un pays qui n'avait rien demandé.

**5.b.b**

> Tu dois te séparer de godzilla car votre amour est impossible, il s'en va et un jour vous vous recroiserez peut-être.

**5.b.c**

> Tu te sacrifies pour montrer à quel point tu aimes le monstre, et l'armée et la populace, voyant ton dévouement, choisit de laisser godzilla faire son deuil en paix.

</details>

La [fiche des personnages](personnages.md) détaille les motivations et les réactions aux différentes fins. Le [synopsis](synopsis.md) contient les passages développés jusqu’ici. Les notes du carnet restent hors du [manuscrit compilé](../../livre/fr/).
