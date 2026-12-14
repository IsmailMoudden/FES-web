# Déployer FES sur Railway

1. Crée un service Railway à partir du dépôt GitHub `IsmailMoudden/FES-web`, branche `main`.
2. Attache un volume au service et monte-le sur `/data`. Railway fournit automatiquement `RAILWAY_VOLUME_MOUNT_PATH`.
3. Dans **Variables**, règle `PUBLIC_PUBLISH=true` et ajoute `ADMIN_PASSWORD` avec ton mot de passe (au moins 12 caractères). Le service démarre via `npm start` et écoute le port fourni par Railway.
4. Génère un domaine public dans **Networking**, puis ouvre `/admin.html` sur ce domaine.

Les événements publiés apparaissent immédiatement sur le domaine Railway. Les photos et les événements sont stockés sur le volume. Au premier démarrage, le site reprend les événements historiques de `content.json`. GitHub Pages affiche sa propre version du site. L’éditeur et les événements publiés depuis celui-ci se trouvent sur le domaine Railway.

Pour créer ou modifier un événement, ouvre `/admin.html` et saisis le mot de passe défini dans `ADMIN_PASSWORD`. Modifie cette variable et redéploie pour changer le mot de passe et fermer les sessions existantes. Pour suspendre les publications, passe la variable à `false`. Les événements déjà enregistrés restent visibles.

Sans volume attaché, Railway peut servir les pages publiques. L’admin suspend la publication jusqu’à ce que le volume soit disponible.

## Tester en local

```sh
cp .env.example .env
# Renseigne ADMIN_PASSWORD dans .env, puis lance le serveur.
npm start
```

Ouvre `http://localhost:3000/admin.html`. Le serveur local utilise `.fes-data/` et le fichier `.env` reste ignoré par Git.
