# Financial Engineers Society · EPFL

Refonte du site vitrine de la Financial Engineers Society. Le site est statique et ne nécessite aucune dépendance de compilation.

```sh
python3 -m http.server 3000
```

Ouvrir `http://localhost:3000/`. Pour déployer, servir le contenu du dépôt comme racine d’un hébergement statique.

## Contenu et crédits

- `content.json` contient les événements, les membres du comité et les alumni présentés sur [le site FES](https://www.fes-epfl.ch/). Les photos correspondantes proviennent de ce même site et ont été converties en WebP.
- La section Industry connections présente les entreprises mentionnées dans les activités publiées par FES. Les icônes proviennent des favicons des domaines des entreprises. Gunvor Group est le nom employé dans le compte rendu de la visite.
- La photographie d’architecture de la section contact provient d’[Unsplash](https://images.unsplash.com/photo-1486406146926-c627a92ad1ab).
- Les textes de présentation ont été réécrits en anglais, comme sur le site de départ.
- Les polices DM Sans et Barlow Semi Condensed sont hébergées localement. Leurs licences SIL Open Font License sont dans `fonts/`.
- Le montage silencieux de l’accueil est composé de trois photos du site FES. Il propose une commande lecture/pause et respecte la préférence de réduction des animations au chargement.
