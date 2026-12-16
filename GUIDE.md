# 🤖 Robot Focus Hacks : le guide d'installation

Le robot publie **tout seul** sur Instagram :
- **un carrousel vers 12 h 30** et **un Reel vers 18 h 30** (la version vidéo d'un carrousel déjà publié) ;
- **chaque jour jusqu'au 31 janvier 2027** inclus (même si le lancement a lieu plus tard),
- **puis 4 jours par semaine à partir du 1er février** (lundi, mercredi, vendredi, dimanche). Le changement se fait tout seul.

Les Reels ont une **musique d'ambiance libre de droits** (fichier `assets/musique/ambiance.m4a`, remplaçable par une autre musique libre de droits au format .m4a).
Tout est **gratuit** : il tourne sur GitHub et publie avec l'outil officiel de Meta (pas de risque de blocage).

**À faire une seule fois : environ 1 h.** Les menus de Meta changent parfois de nom. Si vous bloquez, faites une capture d'écran et envoyez-la à Claude.

---

## Étape 1 : le compte Instagram (10 min)
1. Créez le compte **@fokus_hacks** (nom affiché : **Focus Hacks**), avec la bio et le logo.
2. Allez dans **Paramètres → Type de compte et outils → Passer à un compte professionnel**.
3. Choisissez **Créateur**, catégorie « Éducation » ou « Blog personnel ».

## Étape 2 : le compte GitHub (10 min)
1. Créez un compte gratuit sur **github.com**.
2. Cliquez sur **+** en haut à droite → **New repository**.
3. Nom : **focus-hacks-robot**. Choisissez **Public** (obligatoire : Instagram doit pouvoir lire les images). Ne cochez rien d'autre.
4. Donnez le nom du dépôt à Claude, qui y envoie le robot.
5. Dans le dépôt : **Settings → Pages → Source : « GitHub Actions »**. C'est là qu'Instagram ira chercher les images et les vidéos.

## Étape 3 : relier Instagram au robot (25 min)
1. Allez sur **developers.facebook.com**, connectez-vous et cliquez sur **Mes applis → Créer une appli**.
2. Cas d'utilisation : **« Gérer les messages et le contenu sur Instagram »** (API Instagram).
3. Dans l'appli, ouvrez **« Configuration de l'API avec la connexion Instagram »**.
4. Cliquez sur **Ajouter un compte** et connectez **@fokus_hacks**.
   - Si on vous demande d'ajouter le compte comme **testeur Instagram** : faites-le dans **Rôles de l'appli**, puis acceptez l'invitation dans Instagram (**Paramètres → Apps et sites web → Invitations de testeur**).
5. Cliquez sur **Générer un jeton** à côté du compte. Autorisez les permissions de **publication de contenu**.
6. **Copiez le jeton** (une longue suite de lettres et de chiffres). ⚠️ Ne le partagez avec personne, ne le collez pas dans une conversation.

## Étape 4 : donner le jeton au robot (5 min)
Dans votre dépôt GitHub : **Settings → Secrets and variables → Actions**.

1. Onglet **Secrets** → **New repository secret**
   - Name : `IG_ACCESS_TOKEN`
   - Secret : collez le jeton
2. Onglet **Variables** → **New repository variable**
   - Name : `ROBOT_ACTIF`
   - Value : `oui`

Facultatif (à ne créer que pour changer le fonctionnement automatique) :
   - `RYTHME` : `quotidien` (toujours 1 par jour) ou `4-par-semaine` (toujours 4 par semaine). Sans cette variable : 1 par jour jusqu'au 31 janvier, puis 4 par semaine.
   - `FIN_QUOTIDIEN` : pour changer la date de fin de la période quotidienne (format `2027-01-31`).
   - `REELS` : `non` pour ne publier que les carrousels.

(Pour mettre le robot en pause plus tard : remplacez `oui` par `non` dans `ROBOT_ACTIF`.)

## Étape 5 : test, puis lancement (5 min)
1. Onglet **Actions** → **Publier** → **Run workflow**.
2. Cochez **Mode test** et cliquez sur **Run workflow**.
   ✅ Vert = tout est prêt. ❌ Rouge = cliquez dessus pour lire le message d'erreur (en français), ou envoyez-le à Claude.
3. **Jour du lancement :** refaites la même chose **sans cocher le mode test**, avec **Nombre = 3**. Votre profil démarre ainsi avec 3 posts, puis le robot continue tout seul.
4. Ensuite, le robot publie tout seul, au rythme choisi.

## Étape 6 : renouvellement automatique du jeton (5 min, conseillé)
Le jeton Instagram expire au bout de **60 jours**. Pour que le robot le renouvelle seul :
1. Sur GitHub : photo de profil → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Choisissez une durée d'expiration (jusqu'à 1 an), « Only select repositories » → **focus-hacks-robot**.
3. Permissions : **Secrets → Read and write**.
4. Copiez ce jeton, puis ajoutez-le comme secret du dépôt avec le nom **`GH_PAT`** (comme à l'étape 4).

Sans cette étape, il faudra refaire l'étape 3 (points 5 et 6) et l'étape 4 tous les 50 jours environ.

---

## Au quotidien

| Quoi | Comment |
|---|---|
| **Voir les prochains posts** | Dossier `output/` du dépôt : un dossier par post, dans l'ordre de publication |
| **Relire et vérifier (10 min/semaine)** | Ouvrez les images des 4 prochains posts et testez les astuces |
| **Corriger un texte** | Modifiez `content/posts.json` (bouton crayon sur GitHub), puis « Commit ». Les images se refont toutes seules |
| **Voir ce qui a été publié** | Fichiers `state/published.json` (carrousels) et `state/published-reels.json` (Reels) |
| **Changer les couleurs** | Fichier `content/style.json` : `nuit`, `ocean`, `violet`, `neon`, `corail` ou `blanc`. Les images se refont toutes seules |
| **Changer le rythme** | Variable `RYTHME` : `quotidien` ou `4-par-semaine` (sinon automatique) |
| **Arrêter les Reels** | Variable `REELS` → `non` |
| **Mettre en pause** | Variable `ROBOT_ACTIF` → `non` |
| **Plus de posts en attente** | GitHub vous envoie un e-mail d'échec : demandez à Claude de préparer les posts suivants |

**Si quelque chose échoue**, GitHub vous envoie un e-mail. Ouvrez l'action en rouge : le message explique le problème en français.

## Contenu du dépôt
- `content/posts.json` : les textes des posts (file d'attente, dans l'ordre)
- `output/` : les images prêtes (1080 × 1350, JPEG)
- `scripts/render.mjs` : fabrique les images
- `scripts/video.mjs` : transforme chaque carrousel en Reel vertical
- `scripts/publish.mjs` : publie sur Instagram
- `.github/workflows/` : les horaires automatiques
