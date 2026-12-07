# Portfolio ArrowBAZ - Basile Pistono

Site statique (HTML / CSS / JavaScript sans framework), prêt pour GitHub Pages,
avec une page d'administration (CMS) pour gérer le contenu sans toucher au code.

## Structure

```
index.html              Accueil
projets.html            Mes projets (grille + filtres)
projet.html             Page d'UN projet (une seule page pour tous : projet.html?id=...)
services.html           Mes services (4 lignes alternées)
admin.html              CMS : gérer métiers, projets, projets à la une, logiciels
page-template.html      MODÈLE : copier pour créer une nouvelle page
css/
  base.css              COMMUN à toutes les pages (couleurs, boutons, header, footer, bandeaux...)
  home.css              propre à l'accueil
  projets.css           propre à la page projets
  projet.css            propre à la page d'un projet
  services.css          propre à la page services
  admin.css             propre au CMS
js/
  content.js            LE CONTENU DU SITE (généré par le CMS : ne pas modifier à la main)
  data.js               COMMUN : lit le contenu (projets, métiers, logiciels...)
  layout.js             COMMUN : header, bandeau contact, footer, pointeur, bouton haut (liens, e-mail ici)
  i18n.js               COMMUN : traduction Français / English (dictionnaire anglais ici)
  site.js               COMMUN : scroll fluide, bandeaux, étoiles, pointeur, menu mobile
  home.js               propre à l'accueil (métiers qui défilent, vidéo, galerie, logiciels)
  projets.js            propre à la page projets (filtres)
  projet.js             propre à la page d'un projet (rendu, galerie agrandissable)
  admin.js, cms-core.js propres au CMS
images/                 logo, photo, pointeurs, miniatures (voir plus bas)
videos/                 hero.mp4 (voir videos/LISEZMOI.md)
```

**Principe :** tout ce qui est commun vit dans `base.css`, `layout.js` et `site.js`.
On modifie une fois, toutes les pages suivent.

## Gérer le contenu (CMS)

Ouvrez `admin.html` (en local : `python -m http.server 8000` puis `http://localhost:8000/admin.html`).
La page n'est liée nulle part sur le site et demande à ne pas être référencée.

| Onglet                | Ce que vous gérez                                                                                       |
|-----------------------|---------------------------------------------------------------------------------------------------------|
| **Projets**           | Titre, catégories, rôle, année, crédits, photos / vidéos / galeries, présentation, infos techniques (logos de logiciels à cliquer + matériel), lien vers la production, miniature, masquer. L'ordre de la liste = l'ordre de la page « Mes projets ». |
| **Projets à la une**  | Les projets de la section « Du concret ? En voilà » de l'accueil, et leur ordre.                         |
| **Métiers**           | Les métiers qui défilent dans le titre de l'accueil.                                                    |
| **Logiciels**         | La bibliothèque de logos (réutilisée dans chaque projet **et** dans le bandeau de l'accueil).            |
| **Publier**           | Contrôles avant publication, puis téléchargement du pack à mettre en ligne.                             |

**Comment ça marche (site sans serveur) :**
1. Vos modifications s'enregistrent automatiquement dans un **brouillon, dans ce navigateur** (les images aussi).
   Utilisez toujours le même navigateur et le même ordinateur pour le CMS.
2. L'onglet **Publier** fabrique un **pack ZIP** : `js/content.js` + les nouvelles images, déjà rangées au bon endroit.
3. Décompressez-le **à la racine du site** en acceptant de remplacer les fichiers, vérifiez en local,
   puis `git add .` / `git commit -m "Mise à jour du contenu"` / `git push`.
4. Revenez dans le CMS et cliquez sur « J'ai publié » pour vider les fichiers en attente.

Bon à savoir :
- Les photos ajoutées sont automatiquement réduites (2400 px max, miniatures 1400 px) : case « Optimiser les images ».
- Les vidéos s'ajoutent par lien (YouTube, Vimeo, ou fichier .mp4 déjà en ligne) : pas de fichier vidéo à envoyer.
- Dans les textes de présentation, `**mot**` met en rouge et en gras ; une ligne vide sépare deux paragraphes.
- Les champs « version anglaise » (rôle, description) sont facultatifs : sans eux, le français s'affiche aussi en anglais.
- `admin.html` ne peut rien modifier sur le site publié : il ne fait que préparer un pack. Le laisser en ligne est sans danger.
- Ne modifiez pas `js/content.js` à la main : le prochain export l'écraserait.

## Créer une nouvelle page

1. Copiez `page-template.html` sous le nom voulu (ex. `a-propos.html`).
2. Remplacez les textes marqués `À CHANGER`.
3. C'est tout : header, footer, bandeau contact, pointeur personnalisé, scroll fluide,
   étoiles qui tournent et bandeaux qui s'élargissent sont **automatiques**.

Styles ou script propres à la page : créez `css/ma-page.css` / `js/ma-page.js`
et ajoutez leur balise dans la page (le modèle les indique en commentaire).

## Ce qui est automatique sur chaque page

- Header (menu, logo, bouton Français/English), footer, bandeau « Une idée ? Un projet ? »
- Pointeur personnalisé avec transition fluide
- Scroll fluide (molette, clavier, liens d'ancre) et bouton retour en haut
- Toute section `<section class="band">` : le rectangle rouge s'élargit en bandeau au scroll
- Toute étoile `.star-badge` tourne pendant le scroll

## Où modifier quoi

| Je veux changer...                          | Où                                        |
|---------------------------------------------|-------------------------------------------|
| Projets, à la une, métiers, logiciels       | `admin.html` (CMS)                        |
| E-mail, Instagram, Linktree, Linkedin       | `js/layout.js` → `CONFIG`                 |
| Menu du header                              | `js/layout.js` → `NAV_LEFT` / `NAV_RIGHT` |
| Logo, images des pointeurs                  | `js/layout.js` → `CONFIG`                 |
| Texte du bandeau contact, du footer         | `js/layout.js`                            |
| Textes anglais (traduction)                 | `js/i18n.js` → `EN`                       |
| Animation du changement de langue           | `js/i18n.js` → `ANIM`                     |
| Textes des 4 services                       | `services.html` (français) + `js/i18n.js` (anglais) |
| Couleurs, polices, espaces                  | `css/base.css` → `:root`                  |
| Titre de page (gros titre rouge)            | `css/base.css` → `.page-title`            |
| Taille / point actif / vitesse des pointeurs| `css/base.css` → bloc « Pointeur personnalisé » |
| Couleur des mentions légales (footer)       | `css/base.css` → `.footer-copy`           |
| Moment où les bandeaux s'élargissent        | `js/site.js` → `GROW_START`, `GROW_END`   |
| Vitesse des étoiles                         | `js/site.js` → `DEG_PER_PX`               |
| Douceur du scroll / du pointeur             | `js/site.js` → `SMOOTH`, `CURSOR_FOLLOW`  |
| Rythme des métiers du titre                 | `js/home.js` → `ROLE_INTERVAL_MS`         |
| Vitesse du bandeau de logos                 | `js/home.js` → `SOFTWARE_SPEED`           |
| Durée des fondus du son de la vidéo         | `js/home.js` → `FADE_IN_MS`, `FADE_OUT_MS`|

Astuce : ajoutez `#cursor-debug` à l'adresse d'une page pour voir le point exact du pointeur.

## Emplacements gris (contenu géré plus tard)

Sur la page Mes services, chaque `<div class="service__media" data-cms-slot="...">` est un emplacement 16:9
prévu pour une image ou une vidéo (elle remplit tout l'emplacement). Les boutons « Voir plus de projets »
ouvrent la page projets avec le bon filtre déjà sélectionné (`projets.html?cat=graphic-design`, `video`,
`motion-design`, `photo`, `music`).

## Traduction Français / English

Le bouton du header bascule tout le site et mémorise le choix du visiteur.
Le français reste écrit dans les pages ; l'anglais est dans `js/i18n.js` (**traduction provisoire à relire**).

Pour rendre un texte traduisible :
1. ajoutez `data-i18n="ma.cle"` sur sa balise (ex. `<h2 data-i18n="services.titre">Mes services</h2>`) ;
2. ajoutez dans `EN` : `'services.titre': 'My services',`.

Une clé sans traduction reste en français et affiche un avertissement dans la console (F12).
Les textes des projets viennent du CMS : seuls le rôle et la description ont une version anglaise facultative.

## Fichiers à ajouter

```
images/BAZ_logo.svg                 logo (header, footer, icône de l'onglet)
images/profile2.jpg                 photo « Qui suis-je ? »
images/flower_banner3.png           fond assombri derrière « Qui suis-je ? » (facultatif)
images/BP_CV.pdf                    CV (bouton « Mon CV », si vous le réactivez)
images/cursor.svg                   pointeur normal
images/cursor-pointer.svg           pointeur sur liens et boutons
images/sound-on.svg / sound-off.svg boutons son de la vidéo
images/hero-poster.jpg              image avant chargement de la vidéo (facultatif)
images/logo_softwares/*.svg         logos des logiciels (ajoutés ensuite via le CMS)
videos/hero.mp4                     vidéo d'accueil
```

## Tester en local

```bash
python -m http.server 8000      # puis ouvrir http://localhost:8000
```

Le site fonctionne aussi par double-clic sur `index.html`. Pour le CMS, préférez le serveur local ci-dessus.

## Publier sur GitHub Pages

```bash
git init
git add .
git commit -m "Portfolio ArrowBAZ"
git branch -M main
git remote add origin https://github.com/USERNAME/REPO.git
git push -u origin main
# GitHub : Settings > Pages > Source : main
```
