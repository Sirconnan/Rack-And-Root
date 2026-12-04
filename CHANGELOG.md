# Historique des versions

## 1.6.0 — Clients qui grandissent
- **Limite de clients** selon les datacenters : 20 par micro-datacenter, 40 par Tier III, 80 par hyperscale. Au-delà, plus d'offre ; une partie qui dépasse déjà garde ses clients.
- **Clients qui grandissent** avec ton plus grand datacenter :
  - clients locaux (micro-DC) : 1 à 4 VM, SLA jusqu'à 99,9 %, 1 certification au plus, prix par VM ×1 ;
  - grands comptes (Tier III) : 4 à 12 VM, 1 à 2 certifications, PRA exigé 4 fois sur 10, prix par VM ×1,5 ;
  - clients mondiaux (hyperscale) : 10 à 40 VM, 2 à 3 certifications (toutes dans le même datacenter), PRA obligatoire (le datacenter doit avoir un lien PRA), localisation 7 fois sur 10 (« données hébergées en Europe »…), prix par VM ×2.
  - Les VM d'un client ne vont que dans les datacenters qui remplissent toutes ses exigences. Des clients plus petits continuent d'arriver (une offre qu'aucun datacenter ne pourra jamais servir laisse souvent la place à un client plus petit).
  - Écran Clients : « Clients n / max », étape actuelle des offres, exigences ligne par ligne.
- **Prix des VM louées divisé par 5** (40 → 8 s de revenus des followers par VM et par mois). Contrats en cours : prix inchangé jusqu'au renouvellement, puis prix aux règles actuelles (+8 % de fidélité, au lieu de +8 % cumulés à chaque renouvellement). Par VM, par rapport à la 1.5.0 : environ ÷6 pour un client local, ÷3 pour un grand compte, ÷1,7 pour un client mondial ; un gros client rapporte 10 à 30 fois plus qu'un petit.
- **Prix des serveurs** : ×1,17 par machine du même modèle jusqu'à 25, puis +10 % du prix de la 25e par machine en plus (linéaire). Ex. : 107e nœud Proxmox 850 T$ → 23 G$, 356e ≈ 86 G$ au lieu de 10³¹ $.
- **Hors ligne** :
  - le jeu avance jour de jeu par jour de jeu (état mesuré au milieu de chaque jour). Avant, un bloc d'un mois entier gardait la disponibilité du début du bloc : un redémarrage de patch à ce moment-là coupait tout le mois (revenus nuls, visiteurs qui partent) ;
  - l'astreinte paie les incidents pendant l'absence quand l'argent suffit (plus de machines détruites par un incendie sans personne pour réagir) ; la fenêtre de retour l'indique ;
  - la fenêtre « Pendant ton absence » affiche la vraie variation (− en rouge si ça baisse) et s'affiche aussi quand les followers baissent.
  - Plus rapide : placement des VM clients mis en cache, facture recalculée une fois par mois hors ligne (8 h d'absence : ≈ 1 s sur PC).
- **Tutoriel sur PC** : le cadre autour de la maison ignore l'anneau qui pulse (il grossissait ×2,4 en boucle, le cadre changeait de taille et se décalait).
- Nouvel auto-test « Hors ligne jour par jour, prix des serveurs, clients qui grandissent » (30 tests).

## 1.5.0 — 5 niveaux partout, Ops par site
- **Toutes les améliorations ont 5 niveaux** (avant : 1, 3, 4 ou sans fin), dans Achat (clic, followers, énergie, Proxmox) comme dans Ops (redondance).
  - Anciennes améliorations à 1 ou 3 niveaux : au niveau 5, l'effet total est le même qu'avant (ex. publicité ×1,25 = 5 × ×1,046 ; newsletter −27 % de désabonnements = 5 × −6,1 %), pour un prix total proche. Le premier niveau est donc beaucoup moins cher qu'avant.
  - Clavier mécanique (+1, +4, +15, +50, +150 $ par clic) et Neovim (+10, +40, +150, +500, +1 500 $ par clic) : 5 niveaux bien plus forts, au lieu de niveaux sans fin.
  - Chaque carte affiche « niv. X/5 », 5 cases de progression et l'effet par niveau (ou du prochain niveau pour le clavier et Neovim).
- **Proxmox** : Cluster, Ceph et HA ont 5 niveaux. Niveau 1 = la fonction d'avant, au même prix. Ensuite : Cluster +1 VM par nœud et par niveau ; Ceph +5 % de production des VM et pannes encore −10 % par niveau ; HA redémarrage des VM 25 % plus rapide par niveau.
- **Ops entièrement par site** : la bande des sites est tout en haut. Chaque site a sa propre disponibilité et achète sa propre redondance (HAProxy, keepalived, GeoDNS ; 5 niveaux de +3 %, +3 % et +4 %, soit +50 % au max comme avant), avec un prix multiplié selon la taille du site (×1 maison … ×300 hyperscale). La redondance d'un site ne couvre que les coupures de ce site. La disponibilité de l'entreprise (revenus, départs de visiteurs) est la moyenne des sites pondérée par leur production. La certification Uptime Tier III demande keepalived et GeoDNS dans le datacenter concerné.
- **Parties en cours** : chaque amélioration garde sa progression, arrondie au-dessus (rien ne baisse) ; ce qui était au max reste au max ; clavier et Neovim prennent le plus petit niveau qui donne au moins le bonus de clic d'avant ; Proxmox garde le niveau 1 ; chaque site reçoit la redondance que l'entreprise avait déjà.
- Nouvel auto-test « Améliorations à 5 niveaux, redondance par site » (29 tests).

## 1.4.1 — Retours de bêta
- **Moins de place dans les grands datacenters** : Tier III 350 slots (7 baies de 50 U, 4 incluses, 3 à acheter), hyperscale 500 slots (10 baies de 50 U, 6 incluses, 4 à acheter), au lieu de 1 000 et 5 000.
- Anciennes parties : les baies en trop sont remboursées au prix payé. Un lieu déjà plus rempli que sa nouvelle capacité garde toutes ses machines (rien ne part en stock, les clients ne sont pas coupés), mais on ne peut plus y installer ni y faire évoluer de machine tant qu'il dépasse ; la fiche du lieu l'indique et les baies en trop sont dessinées en rouge. Une fenêtre résume ce que la mise à jour a changé dans la partie.
- **Lieux** : posséder un lieu plus grand compte aussi. Quelqu'un qui a revendu ses locaux mais garde un Tier III peut toujours acheter un micro-datacenter (bug de la 1.4.0).
- **Noms de machines uniques** : un nom déjà pris est refusé (« Ce nom est déjà pris »), un nom par défaut déjà pris reçoit un suffixe. Les doublons des anciennes parties deviennent `-2`, `-3`… (le premier garde son nom et son bonus). Le bonus d'un nœud nommé `proxmox` ne peut donc plus se cumuler.
- **Café** : avec l'abonnement, la réserve sert d'abord ; l'abonnement ne livre (et ne facture) que ce qui manque. Avant, les tasses en réserve ne servaient jamais.
- **Coûts sur le revenu total** : patchs, réparations, paiement des incidents, exercices PRA et pertes d'attaque suivent maintenant followers + clients. En fin de partie les clients rapportent beaucoup plus que les followers, et ces coûts étaient devenus dérisoires.
- Panneau admin (équilibrage) : la ligne « clics » ne compte plus l'argent des clients.
- Nouvel auto-test « Capacités, noms uniques, café, coûts sur le revenu total » (28 tests).

## 1.4.0 — Lieux à ta main
- **Bande des lieux** (Ops et Lieu) : flèches ‹ › de chaque côté sur PC, la molette fait défiler la bande, et on peut la glisser à la souris. Au doigt, rien ne change (on fait glisser).
- **Organiser les lieux** (bouton ⇅ au bout de la bande) : ▲ ▼ pour l'ordre, ✏️ pour donner un nom (24 caractères). L'ordre et les noms servent partout : Ops, Lieu, Consommations, déménagements. Crayon ✏️ aussi à côté du nom dans la fiche du lieu.
- **Nouveautés** : nouvelle page Plus → Nouveautés (à côté de Paramètres) avec les notes de chaque version, et une fenêtre qui résume les changements la première fois qu'on lance une nouvelle version.
- **Achat réorganisé** : clic → serveurs → followers → énergie → Proxmox → lieux. Les améliorations énergie (panneaux solaires, énergie verte, free cooling) quittent Consommations pour Achat → Énergie ; Consommations garde un raccourci.
- **Lieux dans l'ordre** : pour acheter un micro-datacenter il faut posséder un local, pour un Tier III un micro-datacenter, pour un hyperscale un Tier III, peu importe la ville.
- **Tout faire évoluer** : nouveau bouton dans chaque lieu acheté, qui fait passer au modèle suivant toutes les machines prêtes (4 améliorations au max), les moins chères d'abord, tant que l'argent et la place suffisent.
- « Tout améliorer », « Tout faire évoluer » et « Toutes les VM » n'apparaissent que dans les lieux achetés (local et plus), plus à la maison ni dans la salle louée.
- **Check-up grisé** : le bouton n'est grisé que pendant une analyse en cours ou dans un lieu sans aucune machine installée (cause la plus probable après une Renaissance, quand les nouveaux lieux sont encore vides). Le jeu l'explique maintenant sous le bouton. Rejoué : Renaissance pendant des analyses en cours, puis salle et local avec une machine → l'analyse se lance bien.
- Nouvel auto-test « Lieux : ordre, nom, prérequis, tout faire évoluer, nouveautés » (27 tests).

## 1.3.1 — Grande phase de test
- **Plantage corrigé** : en temps accéléré (vitesse ×100) ou lors de rafales d'événements, des centaines de sons joués dans la même fraction de seconde saturaient le moteur audio et le navigateur fermait l'onglet. Les sons (et vibrations) sont maintenant limités : un même son au plus toutes les 40 ms, 10 sons par quart de seconde au maximum, rien en arrière-plan.
- Les annonces plein écran (« Jalon atteint ! ») et les animations des noms spéciaux ne s'empilent plus quand plusieurs arrivent en même temps : elles passent une par une.
- Après une Renaissance, un retour avant la tempête, un import ou une remise à zéro, le revenu affiché (« +1,01B/s ») et les notifications de l'ancienne partie ne restent plus à l'écran.
- Aide du jeu : nouvelles sections Café et Shell.
- Testé de A à Z : tutoriel joué au doigt (téléphone, PC, petit PC, FR/EN), tous les écrans et fenêtres (téléphone, PC, 320 px, paysage), chaque bouton de chaque écran et du panneau admin, partie complète jusqu'à la tempête (perdue puis gagnée), mode infini, Renaissance, 31 000 jours de jeu accélérés, sauvegarde/rechargement, hors ligne, export/import, vieille sauvegarde, sauvegarde corrompue.

## 1.3.0 — Tempête à risque, VM en lot
- **La Grande Tempête peut être perdue** : beaucoup plus de paquets, et le bouclier peut tomber à 0 %. Un **blindage** réduit les dégâts : plus ta sécurité (défense moyenne) et tes certifications sont complètes, plus tu encaisses (affiché dans Objectif final et pendant la tempête). Tout sécurisé avec toutes les certifications, on tient presque sans toucher l'écran ; au strict minimum, il faut détruire environ 2 paquets par seconde.
- **Défaite** : cinématique (carte qui s'éteint, terminal de crise), puis la partie revient exactement à son état d'avant la tempête. Le nombre de défaites est affiché.
- **Victoire** : « Continuer (mode infini) » et « Renaissance » demandent tous les deux une validation. En mode infini, la Renaissance reste possible depuis Objectif final.
- **Toutes les VM** : nouveau bouton dans les lieux qui acceptent les nœuds Proxmox (micro-datacenter et plus), pour remplir les VM de tous les nœuds du lieu d'un coup, les moins chères d'abord.
- **Sécurité de plus en plus chère** : chaque achat de sécurité en $ (outil, niveau de pare-feu, version de Debian) rend les suivants 15 % plus chers.
- **Shell** : `help` affiche une commande par ligne avec un petit descriptif.
- Nouveaux auto-tests : tempête (blindage, défaite, retour), sécurité et VM en lot (26 tests).

## 1.2.1 — Shell sans triches
- Le shell n'a plus aucune commande de triche (`money`, `god`, `speed`, `unlock`…), même panneau admin déverrouillé : elles restent en boutons dans le panneau admin. `sudo` répond toujours « pas dans les sudoers » (sauf les œufs de Pâques).

## 1.2.0 — Shell, café et nœud Proxmox
- **Shell** (Plus → Shell) pour tous les joueurs : `ping` (ex. `ping 8.8.8.8`, `-c N`), `nslookup` (ex. `nslookup google.fr`, ou une IP), `neofetch`, `whoami`, `uname -a`, `uptime`, `history`, `clear`… et les œufs de Pâques. Boutons raccourcis pour le téléphone. Les commandes d'admin (triches) n'y marchent qu'en root, c'est-à-dire panneau admin déverrouillé ; sinon `sudo` répond que tu n'es pas dans les sudoers. La console a quitté le panneau admin.
- **Café** (Plus → Café) : ta concentration baisse en jouant (clics jusqu'à 2× moins forts) ; un café (2 $) la remet à 100 % et donne clics ×1,5 pendant 90 s. Trop de cafés d'affilée : tu trembles. Dès la première embauche, l'équipe boit 2 tasses par jour et par employé : réserve à remplir (paquets) ou abonnement sur la facture. Sans café, l'humeur baisse et l'équipe finit en grève (elle ne travaille plus mais reste payée) jusqu'au retour du café.
- **Internet** : le forfait d'un lieu suit maintenant son remplissage (au moins 10 %), plus le transit selon la production. Un lieu vide ne paie plus tout le forfait (ex. hyperscale vide : 1M $ au lieu de 10M $). Le détail « forfait + transit » s'affiche dans les consommations par lieu.
- Nouveau nom spécial : un **nœud Proxmox nommé `proxmox`** gagne +2 places de VM et +15 % de production de ses VM (succès secret, animation). Les noms spéciaux sont dans les crédits de fin.
- Nouveaux auto-tests : café/grève, shell (24 tests).

## 1.1.8 — Tout améliorer, max par ville
- Nouveau bouton « ⚡ Tout améliorer » dans chaque lieu : il améliore toutes les machines du lieu d'un coup, en commençant par les améliorations les moins chères, tant que ton argent suffit. Le bouton affiche à l'avance le nombre d'améliorations et le prix total.
- Maximum par ville : 2 locaux, 1 micro-datacenter, 1 Tier III, 1 hyperscale (déjà le cas). Les lieux déjà achetés au-delà de cette limite sont conservés.
- Nouvel auto-test « Tout améliorer, max par ville » (22 tests).

## 1.1.7 — iPhone
- Web app sur iPhone : barre d'état iOS en mode « black » au lieu de « black-translucent ». Le mode plein écran sous l'heure et la batterie déclenche un bug d'iOS (bandes noires en haut et en bas) ; le mode normal, comme sur d'autres web apps, l'évite. Il faut supprimer l'icône et la réinstaller depuis Safari.

## 1.1.6 — Facture internet
- La facture internet ne bondit plus en arrivant dans le local acheté (800 $ → plus de 100K $). Le transit (coût par abonné/s produit) commence dès la salle louée puis baisse avec la taille du lieu : 1 $ (salle), 4 $ (local), 3 $ (micro-datacenter), 2 $ (Tier III), 1 $ (hyperscale), au lieu de 0 / 20 / 15 / 10 / 5 $.

## 1.1.5 — Installation sur téléphone
- Version web : la page du jeu vient toujours du serveur quand il y a du réseau (la copie hors ligne ne sert plus qu'hors connexion). Un téléphone qui avait gardé la page avec d'anciens réglages du serveur ne pouvait pas installer l'application, même après correction du serveur ; il se met maintenant à jour tout seul.

## 1.1.4 — Application web installable
- La version web s'installe comme une application (PWA) : icône sur l'écran d'accueil, plein écran, marche hors ligne. Bouton « Installer l'application » dans Paramètres (Android, PC), marche à suivre sur iPhone.
- Mises à jour de la version web d'un seul bloc, avec sauvegarde avant rechargement.
- Aperçu des liens partagés (Open Graph, X) pour https://idle.marietm.fr/ avec l'image `hero-photo.png`.
- Nouvelles icônes (Android, iPhone, onglet du navigateur).
- Le journal des décisions de développement quitte `index.html` pour `docs/DECISIONS.md`.
- La compilation vérifie aussi le manifeste et le service worker (même numéro de version que le jeu).
- Compilation GitHub : actions passées à leurs versions Node 24 (plus d'avertissements « Node.js 20 is deprecated » ni « setup-java v4 is deprecated »).

## 1.1.3 — Format PC
- Sur un écran large (PC, tablette en paysage) : la carte tient dans l'écran à côté du terminal, plus besoin de défiler ; le reste du jeu est centré.
- Le tutoriel fonctionne sur PC : sa bulle se place à côté de ce qu'il faut toucher.
- Correctif : le tutoriel restait bloqué à l'étape « réparer » (depuis la 1.1.1, sur tous les écrans). Un auto-test le surveille désormais.
- Correctif : pendant La Grande Tempête, les paquets visent bien les campus quand la carte ne remplit pas tout l'écran.
- Téléphone : affichage inchangé.

## 1.1.2 — Le jeu en plusieurs fichiers
- `www/index.html` + `www/assets/css/style.css` + 12 scripts dans `www/assets/js/` au lieu d'un seul fichier de 500 Ko.
- Rien ne change en jeu : écrans, calculs et prix identiques à la 1.1.1, sauvegardes compatibles.
- La compilation vérifie maintenant que tous les fichiers du jeu sont présents et dit lesquels manquent.
- Licences : `LICENSE-MIT` et `LICENSE-GPL` (double licence), auteurs dans `AUTHORS`.

## 1.1.1 — Nettoyage et optimisation
- Code nettoyé sans changer le jeu : écrans provisoires des phases de développement, écran d'accueil jamais affiché, textes et styles inutilisés retirés.
- Code répété regroupé en fonctions communes (paiements, cartes d'achat, lignes de stats, cartes du monde, auto-tests).
- Jeu environ 2× plus léger pour le processeur sur une grosse partie : boucle de jeu 3× plus rapide, compteurs du haut mis à jour 10 fois par seconde au lieu de 60.

## 1.1.0 — Arbre de compétences
- Nouvel écran Plus → Compétences : 4 branches (Économie, Sécurité, Infra et ops, Clients) + « Root du monde ».
- 5 points de compétence par victoire contre La Grande Tempête (une fois par partie), conservés pour toujours. Choix définitifs.
- « New Game+ » s'appelle maintenant « Renaissance ». Les points d'héritage restent en plus de l'arbre.
- Une sauvegarde qui a déjà gagné reçoit ses 5 points automatiquement.
- Correctif : la ligne « Machines » de l'écran de victoire, et le revenu affiché après les auto-tests.

## 1.0.0 — version finale
- Projet APK finalisé, docs à jour, contrôles finaux (auto-tests, traductions, console, performances).

## 0.9.x — Fin du jeu
- Objectif « Bouclier mondial », La Grande Tempête (2 min 30), cinématique de victoire et crédits.
- Nouvelle partie avec points d'héritage (aujourd'hui « Renaissance »). Écran Aide.
- PRA maillé détaillé par continent, nœud Proxmox dans « Installer ».

## 0.8.x — Bonus et secrets
- 76 succès (+1 % de production chacun), paquets dorés, fil d'actu, mini-tutos par onglet.
- Easter eggs (proxy-rasp, po-mmariet, console, Konami), panneau admin complet.
- Achats progressifs : chaque élément exige le précédent, les paliers se débloquent par évolution.

## 0.7.x — Incidents et PRA
- Incidents avec minuteur et choix, alimentation secourue, liens PRA, exercices de bascule.

## 0.6.x — Entreprise et clients
- Entreprise (nom + logo), nœuds Proxmox et VM, cluster/Ceph/HA, clients B2B avec SLA.
- Certifications propres à chaque datacenter (ISO 27001, HDS, PCI DSS, SOC 2, SecNumCloud…).

## 0.5.x — Ops et équipe
- Employés, dette technique, check-ups, sauvegardes, sécurité physique, tutoriel des 5 premiers jours.

## 0.1 à 0.4 — Les bases
- Clic, machines, followers, lieux et carte, factures, sécurité, attaques, CVE et VulnWatch, sauvegarde et admin.
