# Financial Engineers Society · EPFL

Refonte du site vitrine de la Financial Engineers Society. Le site comporte six pages HTML statiques et ne nécessite aucune dépendance de compilation.

```sh
python3 -m http.server 3000
```

Ouvrir `http://localhost:3000/`. Pour déployer, servir le contenu du dépôt comme racine d’un hébergement statique.

## Contenu et crédits

- `content.json` contient les événements, les membres du comité et les alumni présentés sur [le site FES](https://www.fes-epfl.ch/). Les photos correspondantes proviennent de ce même site et ont été converties en WebP.
- La section Companies we’ve hosted or visited présente les entreprises mentionnées dans les activités publiées par FES. Les icônes proviennent des favicons des domaines des entreprises. Gunvor Group est le nom employé dans le compte rendu de la visite.
- Les textes de présentation ont été réécrits en anglais, comme sur le site de départ.
- La police Instrument Sans est hébergée localement. Sa licence SIL Open Font License est dans `fonts/`.
- Les archives se filtrent par type d’événement, et le comité se filtre par responsabilité. Les photos d’événements défilent automatiquement avec un bouton de pause. La préférence de réduction des animations désactive le démarrage automatique, les transitions et le défilement fluide.

- Le [guide du Master](master.html) résume les informations officielles de l’EPFL et renvoie au plan d’études, à la FAQ et aux conditions d’admission. Les liens vers les événements acceptent les filtres `?theme=industry`, `?theme=learning` et `?theme=social`.

## Illustration du Master

[media/master-illustration.webp](media/master-illustration.webp) a été créée avec l’outil de génération d’images intégré.

> Create one 3:2 landscape editorial illustration for an institutional Swiss university financial engineering student site. Isometric folded ivory paper surfaces, an engraved deep navy probability curve and slim muted gold contours converge like Alpine topography. Fine printmaking grain, crisp lines, restrained modern Swiss editorial look. Cream paper background, dark navy #12293E and muted gold #BB9A55 palette. No text, no logos, no numerals, no axis labels, no stock finance icons. Full bleed, generous negative space and a balanced composition.

## Administration des événements sur GitHub Pages

1. Avec un compte disposant d’un accès en écriture au dépôt FES-web, créez un [jeton GitHub à granularité fine](https://github.com/settings/personal-access-tokens/new). Sélectionnez uniquement `IsmailMoudden/FES-web`, accordez **Contents → Read and write** et définissez une expiration.
2. Ouvrez [Event admin](https://ismailmoudden.github.io/FES-web/admin.html), saisissez le jeton une fois et choisissez un mot de passe d’au moins 12 caractères. Le navigateur enregistre le jeton sous forme chiffrée. Pour les connexions suivantes, seul le mot de passe est nécessaire sur ce navigateur. Utilisez **Reset password on this browser** pour remplacer le mot de passe ou le jeton. Un autre navigateur nécessite sa propre configuration.
3. Choisissez **New event**, ajoutez une date et une couverture, laissez le statut **Upcoming** et cliquez sur **Save and publish**.
4. Après l’événement, sélectionnez-le, choisissez **Completed**, ajoutez le résumé et les photos, puis publiez. L’événement quitte la section à venir et rejoint les archives. Les photos figurent sur sa page dédiée.

Chaque sauvegarde publie un commit sur `main` avec les données et les images. GitHub Pages redéploie ensuite le site. Si une autre modification est arrivée sur `main` entre-temps, reconnectez-vous pour recharger la version la plus récente avant de refaire la sauvegarde. Révoquez un jeton depuis les paramètres GitHub et générez-en un nouveau si nécessaire.
