# Carte Moka

Un site de fan pour [Moka Online](https://mokaonline.com) : la carte du monde, tes Mokas, ton sac, tes quêtes et tes builds, au même endroit.

Site de fan non officiel. Moka Online appartient à ses créateurs.

## Comment ça marche

- **Le site** se lit sans rien installer : carte, zaaps, bestiaire, recettes, objets, quêtes et builds.
- **L'extension Chrome** est un bonus : elle ajoute ta partie. Elle lit le jeu, relève les maps que tu visites et affiche un guidage. Elle ne clique jamais à ta place.

Tes données de jeu restent dans ton navigateur : aucun compte, aucun serveur. Seule exception, si tu l'acceptes : Google Analytics compte ta visite et les écrans ouverts, jamais tes données de jeu.

## Installer l'extension

Le pas à pas est sur la page « Installer » du site. Le dossier `extension/` contient le code exact du fichier à télécharger.

## Essayer sur son ordinateur

    python3 outils/serveur.py

Puis ouvre http://localhost:4173. L'extension ne répond que sur l'adresse écrite dans `extension/manifest.json`.
