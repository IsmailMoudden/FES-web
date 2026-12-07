# Financial Engineers Society · EPFL

Refonte du site vitrine de la Financial Engineers Society. Le site est statique et ne nécessite aucune dépendance de compilation.

```sh
python3 -m http.server 3000
```

Ouvrir `http://localhost:3000/`. Pour déployer, servir le contenu du dépôt comme racine d’un hébergement statique.

## Contenu et crédits

- `content.json` contient les événements, les membres du comité et les alumni présentés sur [le site FES](https://www.fes-epfl.ch/). Les photos correspondantes proviennent de ce même site et ont été converties en WebP.
- La section Companies we’ve hosted or visited présente les entreprises mentionnées dans les activités publiées par FES. Les icônes proviennent des favicons des domaines des entreprises. Gunvor Group est le nom employé dans le compte rendu de la visite.
- Les textes de présentation ont été réécrits en anglais, comme sur le site de départ.
- La police Instrument Sans est hébergée localement. Sa licence SIL Open Font License est dans `fonts/`.
- Les photos du campus et du comité se déplacent avec le défilement. La préférence de réduction des animations désactive cet effet.
