# Déployer FES sur Railway

1. Crée un service Railway à partir du dépôt GitHub `IsmailMoudden/FES-web`, branche `main`.
2. Attache un volume au service et monte-le sur `/data`. Railway fournit automatiquement `RAILWAY_VOLUME_MOUNT_PATH`.
3. Dans **Variables**, règle `PUBLIC_PUBLISH=true`. Le service démarre via `npm start` et écoute le port fourni par Railway.
4. Génère un domaine public dans **Networking**, puis ouvre `/admin.html` sur ce domaine.

Les événements publiés apparaissent immédiatement sur le domaine Railway. Les photos et les événements sont stockés sur le volume. Au premier démarrage, le site reprend les événements historiques de `content.json`. GitHub Pages affiche sa propre version du site. L’éditeur et les événements publiés depuis celui-ci se trouvent sur le domaine Railway.

Avec `PUBLIC_PUBLISH=true`, toute personne qui visite l’admin Railway peut créer ou modifier un événement. Pour suspendre les publications, passe la variable à `false`. Les événements déjà enregistrés restent visibles.

## Tester en local

```sh
cp .env.example .env
npm start
```

Ouvre `http://localhost:3000/admin.html`. Le serveur local utilise `.fes-data/` et le fichier `.env` reste ignoré par Git.
