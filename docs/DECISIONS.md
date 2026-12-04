# Journal des décisions (développement)

Historique des choix de conception, phase par phase. Il était en commentaire en tête de `index.html` jusqu'à la 1.1.3 ; depuis la 1.1.4, les nouvelles décisions s'ajoutent ici.

```text
=====================================================================
 RACK & ROOT — idle game cybersécurité (Debian / Proxmox)
 Copyright (c) 2026 Medrick Mariet (avec Claude, Anthropic) · SPDX-License-Identifier: MIT OR GPL-3.0-only
 index.html + assets/css/style.css + assets/js/*.js (chargés dans l'ordre). Aucune dépendance externe.
=====================================================================
 DECISIONS (phase 1)
 - D1  Le gros bouton « terminal » vit dans l'onglet Carte, sous la carte :
       c'est l'écran d'accueil, accessible au pouce.
 - D2  $/s affiché = moyenne glissante sur 5 s de TOUT ce qui est gagné
       (clics + passif) : le joueur voit l'effet de ses taps en direct.
 - D3  Combo : chaque tap à moins de 450 ms du précédent ajoute un palier
       (+1 % par palier, 25 paliers de base) ; le combo redescend vite
       quand on arrête de taper.
 - D4  Avant les machines (phase 2), le clic a ses propres améliorations
       (clavier mécanique, alias bash, tmux…) pour que la phase 1 soit jouable.
 - D5  Calendrier en jeu : mois de 30 jours, année de 12 mois, départ
       au 1er janvier 2027 (année utilisée plus tard pour les CVE).
 - D6  Les réglages (langue, volume…) et le hash de la combinaison admin
       sont stockés DANS la sauvegarde : un export/import les transporte.
       « Réinitialiser » efface la partie mais garde ces réglages.
 - D7  Volume à 0 = son coupé (pas d'interrupteur séparé, pour garder un
       écran Paramètres simple).
 - D8  Jetons de la combinaison : un changement de notation ou de langue
       n'émet un jeton que si la valeur change vraiment (taper sur l'option
       déjà active ne fait rien). Le curseur de volume émet au relâchement.
 - D9  Séquence personnalisée : on stocke son hash ET sa longueur (4 à 16),
       et on compare les N derniers jetons.
 - D10 La vitesse admin (×1…×100) n'est pas sauvegardée : retour à ×1 au
       rechargement, pour éviter de rester bloqué en accéléré.
 - D11 Bouton retour Android : ferme la fenêtre ouverte, sinon revient à
       « Plus » depuis une sous-page, sinon à la Carte, sinon met l'app
       en arrière-plan (sans la tuer).
 - D12 Les lignes de « terminal » décoratives (commandes shell) ne sont pas
       traduites : ce sont des commandes, identiques dans les deux langues.
 - D13 Hors APK, rappel d'export toutes les heures de jeu, et alerte dès le
       lancement si le stockage local est indisponible.
 DECISIONS (phase 2)
 - D14 Followers = audience. Les machines en produisent ; une part se désabonne
       chaque seconde (churn 0,5 %/s). L'audience tend donc vers
       production / churn, et rapporte followers × revenu par follower ($/s).
       Calcul exact (exponentielle) au tick comme hors ligne : pas de dérive.
 - D15 Seules les machines INSTALLÉES produisent. On peut acheter quand le lieu
       est plein : la machine va en stock (avertissement sur le bouton).
 - D16 Les machines d'un lieu sont rangées en continu (comme dans une baie) :
       l'espace libre est toujours en bas, pas de fragmentation.
 - D17 Jalons par palier : 5, 10, 25, 50, 100… machines INSTALLÉES d'un même
       palier = production de ce palier ×2 à chaque jalon (annonce plein écran).
 - D18 Évolution : 4 améliorations au max + palier accepté par le lieu + place
       libre. Coût = 60 % du prix de base du palier suivant. Les améliorations
       repartent à 0. Un nom d'hôte par défaut suit le palier (deb-rpi-03 →
       deb-mini-03) ; un nom personnalisé est conservé. Pas d'évolution en stock.
 - D19 Vente : 40 % de tout ce qui a été investi dans la machine (achat,
       améliorations, évolutions).
 - D20 Noms d'hôte : minuscules, chiffres et tirets (63 max), convertis en
       minuscules à l'enregistrement.
 - D21 Coût d'achat d'un palier = base × 1,15^(machines de ce palier possédées,
       stock compris).
 - D23 Rythme (simulation d'un joueur, 1 tap/s) : 1re machine vers 1 min,
       maison pleine et optimisée vers 45–60 min (≈ 4,5 K$/s passifs). Il faut
       alors vendre des petites machines pour des PC fixes, puis passer aux lieux
       de la phase 3. Équilibrage fin prévu en phase 9.
 DECISIONS (phase 3)
 - D24 RÉÉQUILIBRAGE (retour joueur : « on gagne trop, trop vite ») :
       · rentabilité décroissante par palier : un palier coûte ~10× le précédent
         pour ~5× la production (avant : 8× pour 8×) ; plus de slots = plus
         rentable PAR SLOT, mais moins PAR DOLLAR ;
       · revenu par follower 0,01 → 0,003 $/s ; monétisation plus chère et
         moins forte (×5,7 au total au lieu de ×22) ;
       · clic : améliorations ~10× plus chères, combo +1 %/palier ;
       · machines : coût ×1,17 par unité (au lieu de 1,15), améliorations
         par machine plus chères ; jalons à 25/50/100/250/500 (avant dès 5) ;
       · factures mensuelles = dépense régulière (≈ 10–25 % des revenus).
       Bot d'équilibrage (joue avec le vrai code, 1 tap/s, achats optimaux) :
       salle louée ~35 min, local ~1 h 35, micro-datacenter ~2 h. Un joueur
       humain sera plus lent : dans la cible de 2–3 h.
 - D25 Les $ du jeu ne sont pas des $ réels : le prix du kWh est exprimé en $
       du jeu (20 $/kWh à la maison) pour que l'électricité pèse dans le budget.
       Facture = Σ(W) × 720 h × prix du kWh du lieu × PUE (+ eau, loyer,
       internet/transit, assurance).
 - D26 Ville de départ : Paris (sert au niveau « Ville » de la carte). Salle et
       local : en France ; micro-DC : France ou Europe ; Tier III et campus :
       monde entier (un seul campus par région). Prix du kWh selon la région.
 - D27 Carte : niveau débloqué = lieu le plus lointain possédé (Paris = Ville,
       autre ville française = France, Europe, Monde). Boutons + / − pour
       zoomer parmi les niveaux débloqués. Contours faits main et très
       simplifiés, affichés en grille de points (style terminal).
 - D28 Les grands lieux (local et +) se remplissent par BAIES de 40 slots à
       acheter (le micro-DC en inclut 1, le Tier III 5, le campus 25).
 - D29 Impayés : découvert toléré 1 mois en jeu, puis chaque mois le lieu le
       plus cher (hors maison) est coupé. Un lieu coupé ne produit plus et ne
       coûte plus rien ; on le rallume à la main dès que le solde est positif.
 - D30 Déménagement : 5 % du prix de base du palier + 100 $/slot, 1 jour en jeu
       d'arrêt. Fermer un lieu acheté rembourse 50 % (lieu + baies) ; un lieu
       loué ne rembourse rien. Les machines vont en stock.
 - D31 Hors ligne : la progression avance mois par mois pour que chaque
       facture tombe au bon moment.
 - D32 Salaires, maintenance (phase 5), audits (phase 6), onduleurs et groupe
       électrogène (phase 7) apparaissent déjà, verrouillés, dans Consommations.
 CORRECTIFS (retour joueur après la phase 3)
 - Le texte « null » qui s'affichait sous la carte est supprimé.
 - Barres d'achat : elles montrent la progression tant qu'on ne peut PAS payer,
   puis disparaissent et le bouton s'illumine (avant, une barre pleine donnait
   l'impression que l'objet, par ex. la salle louée, était déjà possédé).
 - Combinaison admin simplifiée (5 gestes, en moins de 60 s, rien d'autre
   entre deux gestes). Toujours stockée uniquement sous forme de hash.
 DECISIONS (phase 4)
 - D33 Ère des attaques = plus gros lieu possédé : maison → ère 1, salle → 2,
       local / micro-DC → 3, Tier III / campus → 4. Aucune attaque tant qu'aucune
       machine n'est installée. Pas d'attaque pendant l'absence (hors ligne).
 - D34 Chaque attaque vise une machine (de préférence une machine touchée par
       une CVE exploitée). Réussite = chance de base selon la gravité
       × (1 − défense du vecteur) × facteur CVE. Partielle = arrêt court.
       Réussie = perte de $, de followers et de réputation + arrêt de la machine ;
       ransomware = tout le lieu chiffré 3 jours (les sauvegardes, phase 5,
       réduiront ces dégâts).
 - D35 Défenses : produit des réductions (1 − Π(1 − d)), plafonné à 97 %.
       Pare-feu : 4 emplacements à 5 niveaux. Supervision = détection
       (réduit dégâts et durées d'arrêt). Le SOC 24/7 a un abonnement mensuel
       (nouveau poste « Sécurité » des factures).
 - D36 Réputation 0–100 (départ 50) : multiplie le revenu par follower de ×0,8 à
       ×1,2 ; baisse à chaque attaque réussie, remonte de 0,5 par jour.
 - D37 Threat Intel : gagnée à chaque attaque bloquée, dépensée dans l'arbre de
       recherche (13 nœuds, prérequis affichés).
 - D38 CVE : une tous les ~5 jours en jeu, 85 % sur nos paquets. Cycle :
       publiée → PoC (2–5 j) → exploitée (2–6 j de plus). 6 % de 0-day (pas de
       correctif pendant 3–8 j, mitigation seulement). Sans debsecan, il faut
       lancer une analyse (1 jour) avant de savoir quelles machines sont
       touchées et de pouvoir patcher. Les machines achetées après le correctif
       sont déjà à jour. Patch = coût de prestataire + redémarrage si nécessaire
       (pas pour le noyau avec Livepatch) + 5 % de régression sans pré-prod.
       « Planifier » = patch la nuit suivante avec arrêt divisé par 2.
 - D39 IDs CVE fictifs (CVE-<année en jeu>-<5 chiffres>). CVE légendaires
       parodiques (Heartbleed-like, regreSSHion-like, Dirty-COW-like,
       Log4Shell-like) : une fois chacune, avec alerte plein écran.
 - D40 VulnWatch : marque 100 % fictive, look « site de bulletins » (bleu
       nuit), sans reprendre de vrai site.
 - D41 Rééquilibrage vérifié au bot avec attaques et achats de sécurité :
       salle ~40 min, local ~1 h 50, micro-DC ~2 h 20 (joueur parfait, 1 tap/s).
 RETOURS JOUEUR (avant la phase 5)
 - D42 Prix des patchs : 8 s de revenus (followers) × 1,5^(patchs déjà faits
       dans le mois en jeu), remis à zéro à chaque facture. Patcher une partie
       des machines coûte la part correspondante. Les patchs automatiques
       (unattended-upgrades, Ansible) paient le même prix et sautent leur tour
       si l'argent manque. Mitigation = 30 % du prix de base, sans exponentielle.
 - D43 Serveurs plus chers au début : Raspberry Pi 90 $, Mini PC 1 000 $,
       PC fixe 9 000 $, serveur tour 70 000 $ (paliers suivants inchangés).
 DECISIONS (phase 5)
 - D44 Équipe : embaucher coûte 1 mois de salaire ; 3 niveaux (junior,
       confirmé ×1,6, senior ×2,2 d'efficacité, salaire ×1,8 / ×3) ; former =
       2 mois du salaire suivant. Les salaires sont un poste des factures.
       Commercial, RSSI, DPO (phase 6) et responsable PRA (phase 7) sont
       visibles mais verrouillés.
 - D45 Effets : sysadmin = check-up auto de chaque lieu tous les 5 jours +
       réparations gratuites (1,5 problème/jour par point) + tests de
       restauration auto (option par lieu) ; ingé réseau = pare-feu +8 % ;
       analyste SOC = détection +5 % ; pentester = risque des CVE ouvertes
       −8 % et découverte de CVE ; technicien DC = pannes ×0,75, arrêts plus courts.
 - D46 Dette technique (cachée) : +0,6/jour +0,02 par machine, par lieu, jusqu'à 100.
       Elle augmente la réussite des attaques (jusqu'à +20 %) et provoque des
       pannes matérielles. Le check-up (4 s d'animation) révèle 1 problème par
       ~12 points de dette ; réparer = quelques secondes de revenus, ou gratuit
       (1 jour) via un sysadmin.
 - D47 Sauvegardes par lieu : aucune → locale → 3-2-1 → 3-2-1 + immuable.
       Restauration réussie à 50/75/90 % si non testée, 80/95/99,5 % si testée
       (test = 1 jour, valable 1 mois). Ransomware avec restauration réussie :
       10 % de la perte et 0,5 jour d'arrêt au lieu de 3.
 - D48 Sécurité physique par lieu (serrure → mantrap) contre une nouvelle
       attaque « intrusion physique » (ère 2+). Gardiens et au-delà ont un coût
       mensuel. Contrat de maintenance par lieu : pannes −60 %, arrêts ÷2.
 - D50 CVE un peu plus rares (tous les ~7 jours) et effet d'une CVE ouverte
       plafonné à ×3 sur la réussite des attaques, sinon le coût exponentiel des
       patchs rendait le parc impossible à tenir à jour.
 - D49 Attaques moins punitives (le bot d'équilibrage s'enlisait) : perte par
       attaque réussie = gravité² × 1,5 s de revenus (au lieu de × 5),
       réputation −0,25 par point de gravité.
 - D51 Pour compenser des serveurs plus chers au début : local 800 K$ (au lieu
       de 1,5 M$), micro-DC 25 M$ (au lieu de 40 M$). Bot (1 tap/s, achats
       optimaux, sécurité et ops gérées, sans équipe) : salle ~46 min, local
       ~2 h 30, micro-DC ~3 h 30.
 RETOURS JOUEUR (v0.5.1)
 - D52 Départ à 42 $ (la réponse universelle). Les 2 premiers mois en jeu sont
       sans facture (la 1re facture, à 10 min, faisait passer un joueur débutant
       en négatif). La barre du haut affiche « offert » pendant ces 2 mois.
 - D53 Disponibilité : une machine coupée (redémarrage de patch, panne, attaque,
       déménagement) ne génère plus de revenus pour ses utilisateurs :
       revenus × disponibilité. Sans redondance, des visiteurs partent (churn
       +2 %/s à 100 % d'indisponibilité). La redondance (HAProxy, keepalived,
       GeoDNS, dans Ops) donne une marge de 15 à 50 % qui absorbe les coupures.
       Un lieu coupé pour impayé ne compte pas (ses utilisateurs sont déjà partis).
 - D54 Solde négatif : churn +0,4 %/s (les visiteurs partent tant qu'on est
       sous 0), l'employé le mieux payé démissionne à chaque facture impayée,
       puis coupures de lieux après 1 mois (comme avant).
 - D55 Tutoriel guidé en 12 étapes (« Jour 1 » à « Jour 5 ») : spot lumineux
       sur l'élément à toucher, passage automatique quand l'action est faite,
       passable et relançable dans les Paramètres. Les parties existantes ne
       le revoient pas automatiquement.
 RETOURS JOUEUR (v0.5.2)
 - D56 Tutoriel : seuls l'élément mis en lumière, la bulle et les fenêtres
       ouvertes sont cliquables (les autres onglets sont bloqués). Avant une
       étape payante, s'il manque de l'argent, le tuto renvoie au terminal et
       affiche la somme restante, puis reprend tout seul.
 - D57 Temps figé pendant le tuto : chaque étape correspond à un jour (1 à 5) et
       le jeu saute au début de ce jour quand on y passe (revenus passifs
       compris). Pas d'attaque, de facture ni de CVE pendant le tuto, à part une
       attaque bloquée scénarisée après l'installation de fail2ban. À la fin, le
       temps reprend normalement.
 - D58 Étape Ops découpée : lancer le check-up → explication du scan sur le
       terminal qui défile → réparer un problème (un peu de dette est ajoutée à
       la maison pour qu'il y ait quelque chose à trouver). Nouvelle partie
       Consommations (ouvrir l'onglet, puis lire la facture).
 RETOURS JOUEUR (v0.5.3)
 - D59 Tutoriel : l'argent nécessaire est vérifié AVANT d'envoyer vers l'onglet
       concerné (boutique, maison, sécurité, ops). Chaque étape connaît la vue
       où se trouve sa cible : si on n'y est pas (par ex. après être allé taper
       sur le terminal), le tuto montre le chemin pour y revenir. Une fenêtre
       ouverte par erreur est désignée par son bouton « Fermer ». Filet de
       sécurité : si la cible reste introuvable 3 s, un bouton « Passer cette
       étape » apparaît. La bulle se place du côté le plus dégagé et ne
       recouvre plus la cible.
 - D60 Tutoriel : « Passer le tuto » se confirme dans la bulle (Oui / Non) au lieu d'une
   fenêtre masquée par le voile ; défilement automatique vers chaque nouvelle cible
   (ex. fail2ban dans Sécurité → Défenses).
 - D77 VulnWatch : filtre « Me concerne » retiré (demande joueur). Les CVE corrigées chez nous
       gardent l'étiquette « Me concerne » dans « Toutes » / « Fermées ».
 - D76 Plus de pastille de notification sur VulnWatch (onglet Plus et tuile) : demande joueur.
 APRÈS 1.0 (v1.1.x)
 - D92 Arbre de compétences (demande joueur) : 5 points par victoire contre La Grande Tempête
       (une fois par partie), conservés pour toujours, choix définitifs (pas de réinitialisation).
       4 branches de 4 compétences (1, 1, 2, 3 points), chacune exige la précédente ; la
       compétence ultime (5 points) exige 2 branches terminées. Total : 33 points.
       Les points d'héritage automatiques sont conservés en plus. « New Game+ » devient
       « Renaissance » (« Rebirth » en anglais). Une sauvegarde qui a déjà gagné reçoit 5 points.
 - D93 Nettoyage (v1.1.1), sans changer le jeu : code mort retiré (écrans « bientôt » des
       phases, écran d'accueil jamais affiché, 18 textes et 1 style inutilisés, variables
       jamais lues) ; briques communes : pay() pour tous les achats simples, billChanged()
       et defChanged(), upPlaceLvl() pour les niveaux d'un lieu, upRow/kvRow/headRow/
       machineHead/missTxt/closeBtns pour l'interface, geoBase() pour les cartes, sandbox()
       pour les auto-tests. Performances : index des lieux par id, bonus globaux calculés
       une fois par tick, factures en un seul passage, compteurs du haut à 10 Hz.
 - D94 Découpage (v1.1.2, demande joueur) : le fichier unique devient index.html,
       assets/css/style.css et 12 scripts dans assets/js/, coupés aux limites des sections
       existantes et chargés dans le même ordre (scripts classiques, pas de modules : ils
       partagent la portée globale et marchent aussi en file://). Code inchangé : écrans,
       simulation et prix identiques à la 1.1.1. data.js → i18n.js → core.js → platform.js
       → systems.js → loop.js → ui-base.js → ui-infra.js → ui-world.js → ui-menus.js
       → selftest.js → main.js.
 - D95 Format PC (v1.1.3, demande joueur) : à partir de 900 px de large (et 520 px de haut),
       contenu centré (colonne de 980 px), carte et terminal côte à côte sur la hauteur de
       l'écran (la carte garde ses proportions via --ar et les unités de conteneur), bulle du
       tuto centrée sur sa cible. Téléphone inchangé. Corrige aussi le tuto bloqué à l'étape
       « réparer » (coût NaN depuis la 1.1.1) et la visée des paquets de la tempête quand la
       carte ne remplit pas son cadre.
 - D96 Version web installable (v1.1.4, demande joueur) : manifest.webmanifest + sw.js à la
       racine (cache versionné « tout ou rien », hors ligne, mise à jour = nouveau numéro dans
       sw.js puis rechargement unique après sauvegarde). Actif seulement en https, hors APK et
       hors cadre (aperçu). Bouton « Installer l'application » dans Paramètres (Android/PC),
       marche à suivre sur iPhone. Balises de partage (Open Graph, X) pour https://idle.marietm.fr/
       avec assets/img/hero-photo.png (1200×630). Ce journal sort de index.html.
 - D97 Workflow GitHub sur Node 24 (avertissements « Node.js 20 is deprecated ») :
       checkout@v6, setup-node@v6, setup-java@v5, upload-artifact@v6, action-gh-release@v3.
       Aucun changement du jeu ni de l'APK.
 - D98 sw.js (v1.1.5) : navigation en « réseau d'abord » (copie mise à jour dans le cache, servie
       seulement hors ligne), le reste du jeu reste en « cache d'abord ». Cause : en 1.1.4 la page
       était servie depuis le cache AVEC SES EN-TÊTES D'ORIGINE ; un téléphone venu avant l'ajout de
       manifest-src dans la CSP d'Apache gardait une CSP qui bloque le manifeste (« Impossible
       d'installer »), le PC venu après n'avait pas le problème. Le nouveau numéro force la mise à jour.
 - D99 Transit internet rééquilibré (v1.1.6, retour joueur : 800 $ → 139K $ en passant de la salle
       au local) : netPerFps 0/20/15/10/5 → 1/4/3/2/1 (salle/local/micro-DC/Tier III/hyperscale),
       forfaits inchangés. iPhone : bandes noires en haut et en bas de la web app = bug d'iOS
       (WebKit 301994, rouvert, présent en iOS 27.2) ; rien à corriger dans le jeu.
 - D100 Correction de D99 pour l'iPhone (v1.1.7) : le bug WebKit 301994 ne touche que le mode
       plein écran (viewport-fit=cover + status-bar-style black-translucent). Une autre web app du
       joueur, en « black » avec le même viewport, n'a pas les bandes → index.html passe en « black ».
       Les marges de sécurité (--sat, --sab) restent gérées par le CSS.
 - D101 « Tout améliorer » par lieu (v1.1.8, demande joueur) : toutes les étapes restantes
       (machine × amélioration × niveau) triées par prix, on achète le plus grand préfixe abordable
       (les prix montent à chaque niveau, donc l'ordre des niveaux est respecté). Liste en cache,
       refaite quand machines ou niveaux changent. N'évolue pas les machines (bouton à part).
       Max par ville : local 2, micro-DC / Tier III / hyperscale 1 ; l'existant est conservé.
 - D102 Shell joueur (v1.2.0, demande joueur) : shellCmd() remplace la console admin (retirée du
       panneau). Réseau simulé (CSP connect-src 'self', aucun vrai paquet) : DNS factice stable
       (noms connus + hachage), ping au format iputils ; fibre coupée à la maison → réseau injoignable.
       Triches réservées à root (= S.admin.unlocked) ; sinon « pas dans les sudoers ».
 - D103 Café (v1.2.0, demande joueur) : concentration sur le temps réel de jeu (figée pendant le tuto),
       n'agit que sur les clics (le début de partie). Équipe : stock de tasses consommé chaque jour,
       humeur ±, grève à 0 % via workers() (effets de l'équipe coupés, embauches et salaires inchangés).
       Abonnement = catégorie de facture « coffee ».
 - D104 Internet (v1.2.0, retour joueur : hyperscale vide à 110M $/mois) : forfait × max(10 %, remplissage)
       + transit. L'assurance reste fixe (le bâtiment est assuré, plein ou vide).
 - D105 Œuf « proxmox » (nœud Proxmox) : +2 VM sur ce nœud, +15 % de prod de ses VM ; crédits de fin.
 - D106 Shell sans triches (v1.2.1, demande joueur) : plus de root ni de commandes d'admin dans le shell ;
       tous les outils restent en boutons dans le panneau admin.
 - D107 Tempête à risque (v1.3.0, demande joueur) : plus de plancher, défaite à 0 %. Dégâts ÷ blindage
       (1 + 2 × défense moyenne + 2,5 × part des certifications). Réglages choisis par simulation
       (dmg 1,1, interception auto ≤ 75 %, phases 3/7/11/16 paquets/s) : tout + 9/9 certifs gagne même
       sans taper ; minimum de fin (≈ 0,62 · 3/9) demande ~2 paquets/s ; défense réelle max ≈ 0,72.
 - D108 Défaite : instantané JSON de la partie au lancement de la tempête, restauré à la défaite
       (S.stats.stormLost +1), jamais sauvegardé pendant les auto-tests ; cinématique ensuite.
 - D109 Victoire : validation pour « infini » comme pour « Renaissance » ; Renaissance accessible
       en mode infini (Objectif final).
 - D110 Sécurité : prix × 1,15^(achats de sécurité en $ déjà faits). VM en lot par lieu (lieux
       acceptant le palier Proxmox), préfixe le moins cher d'abord, comme « Tout améliorer ».
 - D111 Grande phase de test (v1.3.1). Cause du plantage « Target crashed » : saturation audio
       (journal Chrome « ASR: No room in socket buffer » puis « Tab Killed ») ; Snd.play limité
       (40 ms par son, 10 sons / 250 ms, rien si document.hidden ou G.silent), vib limité à 1 / 80 ms.
       Annonces et œufs en file d'attente. resetSession() appelée à chaque changement de partie
       (Renaissance, restauration, import, remise à zéro). Outils de test dans tests/qa (hors du jeu).
 - D112 v1.4.0 (patch groupé). Lieux : ordre perso dans p.ord (S.places n'est jamais réordonné, la
       maison reste S.places[0]) et nom perso p.name (24 car., caractères invisibles retirés, vide =
       nom d'origine). Bande des lieux (Ops, Lieu) : flèches ‹ › masquées au doigt (pointer:coarse),
       molette verticale → horizontale sauf aux bouts, glisser à la souris (un glisser n'ouvre pas de lieu).
 - D113 Prérequis des lieux : posséder AUJOURD'HUI au moins un lieu du type précédent, n'importe où
       (salle → local → micro-DC → Tier III → hyperscale), et plus « en avoir acheté un un jour ».
 - D114 Boutons groupés (Tout améliorer, Tout faire évoluer, Toutes les VM) seulement dans les lieux
       achetés (local et plus). Tout faire évoluer : machines prêtes (4 améliorations au max, palier
       accepté, place libre), les moins chères d'abord, une seule notification.
 - D115 Achat : clic → serveurs → followers → énergie (déplacée de Consommations) → Proxmox → lieux.
 - D116 Nouveautés : RELEASES dans data.js (FR/EN), page Plus → Nouveautés, fenêtre à la mise à jour
       (S.settings.seenVer, gardé à la Renaissance ; partie neuve = rien ; ancienne sauvegarde sans
       seenVer = notes de la dernière version). Pas pendant le tutoriel, une tempête ou une autre fenêtre.
 - D117 Check-up grisé : un lieu sans machine installée ne peut pas être analysé (inchangé), mais le
       jeu le dit maintenant. Non reproduit autrement après Renaissance (analyse OK en salle et local).
 - D118 v1.4.1 : Tier III 350 / hyperscale 500 slots, baies de 50 U (4 et 6 incluses). Migration 13 → 14 :
       baies au-delà du nouveau maximum remboursées (prix rackCost × 1,08^k), lieux trop pleins gardés
       (placeOver ; plus d'installation ni d'évolution), doublons de noms renommés -2, -3 (S.flags.v141 → fenêtre).
 - D119 Prérequis d'un lieu : posséder le type précédent OU un type plus grand.
 - D120 Noms de machines uniques (insensible à la casse) ; uniqueHost() pour les noms par défaut.
 - D121 Café : la réserve sert d'abord, l'abonnement ne livre/facture que le manque.
 - D122 totalIncomeSec() = followers + clients pour patchs, réparations, incidents, PRA, pertes d'attaque.
       Le prix des VM louées (vmQuote) reste sur les followers seuls, sinon les clients s'auto-alimentent.
 - D123 v1.5.0 : toutes les améliorations à 5 niveaux (costs[] explicites). Ancien max 1 ou 3 : effet par niveau =
       total^(1/5) (multiplicatif) ou total/5 (additif) ; prix : 1 niveau → 6/12/20/27/35 % de l'ancien prix,
       3 niveaux → suite géométrique de raison g^(2/4) de même total. Clavier/Neovim : steps[] (effets inégaux).
       freecool : chaleur −15 % par niveau (au lieu de −25 % sur 3).
 - D124 Proxmox par niveau : PVE.clusterVmLvl, cephFpsLvl, cephBreakLvl, haRestartLvl ; niveau 1 = l'ancienne fonction.
 - D125 Redondance par site (p.red, buyRed, prix × OPS.scale). G.availP[site] = fps×(1+redSum)/cap du site ;
       G.avail = moyenne pondérée par la capacité. effSum('redundancy') ignore la redondance (toujours 0).
 - D126 Migration 14 → 15 : niveaux × 5 / ancien max, arrondi au-dessus ; redondance globale recopiée dans chaque site.
 - D127 v1.6.0 Clients : CLIENTS.cap par datacenter, CLIENTS.stages (vms, sla, certs, pra, cont, mul) selon clStage(),
       stageMix pour garder des offres plus petites. Exigences : certs[] (toutes dans le même datacenter), cont, pra
       (lien PRA du datacenter). vmRevSec 40 → 8. Renouvellement = clientQuote() × 1,08 (plus de cumul).
 - D128 Prix des machines : base × 1,17^min(n, 25) × (1 + 0,1 × max(0, n − 25)).
 - D129 Hors ligne : pas de 1 jour (mi-journée), astreinte qui paie les incidents (G.offline), placeClientVms() en cache
       (signature : nœuds, VM, lieux, certifications, liens, clients).

 PHASE 10 (v1.0.0)
 - D91 Version 1.0.0 : projet APK finalisé (Capacitor 8, versions épinglées, workflow GitHub
       Actions, clé debug stable, icônes et splash générés, portrait), docs FR mises à jour et
       CHANGELOG. Contrôles finaux : 19 auto-tests au vert, aucune clé de texte manquante en
       FR/EN (tous les onglets et fenêtres parcourus), aucune erreur console, ~1,3 ms par tick
       logique avec 360 machines, 31 lieux et 20 clients (sur PC).

 PHASE 9 (v0.9.0)
 - D85 Bouclier mondial : un campus hyperscale sur les 5 continents (Europe, Amériques, Asie,
       Afrique, Océanie) ; « PRA maillé » = un seul réseau de liens entre campus couvrant les
       5 continents, chaque campus relié à au moins 2 autres ; ISO 27001, HDS et SecNumCloud
       actives dans au moins un datacenter ; SOC 24/7 = SOC managé + 3 analystes SOC.
       Une annonce prévient quand tout est prêt ; le joueur lance la tempête quand il veut
       (Plus → Objectif final).
 - D86 La Grande Tempête : 2 min 30 en temps réel, plein écran sur la carte du monde, 4 phases
       (2 → 12 paquets/s). Une part des paquets est interceptée selon la défense moyenne,
       taper un paquet le détruit et répare le bouclier. Le bouclier ne descend pas sous 22 % :
       la victoire est garantie, le score dépend de toi. Pas d'attaques ni d'incidents ordinaires
       pendant la tempête.
 - D87 Victoire : la carte s'illumine, feux d'artifice, message, récapitulatif, crédits
       (dont po-mmariet et proxy-rasp), puis « Continuer » (mode infini) ou Renaissance.
 - D88 Renaissance (ex-New Game+) : points d'héritage = 10 + 0,2/succès + 1/certification + 0,2/client signé
       + 0,5/heure de jeu. Chaque point : production et clics +4 %, +100 $ au départ.
       On garde les succès, les réglages, l'accès admin et le nom de l'entreprise (proposé à
       nouveau). Le tutoriel et les mini-tutos ne reviennent pas.
 - D90 PRA maillé assoupli : un seul réseau entre campus couvrant les 5 continents, et sur chaque
       continent au moins un campus du réseau relié à 2 autres (des campus en plus reliés une
       seule fois ne bloquent plus). Le détail par continent s'affiche sous la condition.
       Correctif : le nœud Proxmox manquait dans « Installer » d'un lieu.
 - D89 Écran Aide (Plus → Aide) ; admin : lancer la tempête, revoir la victoire, revenus
       clients et prochain palier dans les stats d'équilibrage.
 - D84 Achats progressifs (demande joueur) : chaque amélioration (par catégorie), chaque mesure de
       sécurité (par groupe) et chaque type de lieu exige d'avoir acheté le précédent de sa
       liste. Un palier de machine se débloque en faisant évoluer une machine du palier
       précédent (ses 4 améliorations au max) ; le Raspberry Pi est toujours en vente.
       Les éléments verrouillés restent visibles avec « 🔒 Nécessite : … ». Les anciennes
       sauvegardes gardent les paliers et lieux déjà atteints.
 PHASE 8 (v0.8.0)
 - D78 74 succès en 10 catégories (dont 8 secrets « ??? »), +1 % de production chacun (cumul
       additif). Vérifiés chaque seconde, toast doré animé au déblocage. « 24 h sans attaque »
       devient « Calme plat » : 30 jours de jeu sans attaque réussie (10 machines min.).
 - D79 Easter eggs : proxy-rasp (Raspberry Pi) = skin doré, DDoS −5 % global (une seule fois),
       po-mmariet (PC fixe) = skin violet, clics +10 %, vache cowsay. Casse et espaces ignorés ;
       le bonus disparaît si on renomme ou fait évoluer la machine. Autres œufs dans la console
       admin : « sudo make me a sandwich », « apt moo » (clin d'œil Debian), « rm -rf / »,
       et le Konami code (clavier, ou 8 balayages ↑↑↓↓←→←→ puis 2 taps) qui fait pleuvoir
       des paquets dorés.
 - D80 Paquet doré toutes les 2 à 5 min (pas pendant le tuto ni avec une fenêtre ouverte) :
       bug bounty (90 s de revenus), revenus ×7 ou clics ×7 pendant 30 s, Threat Intel,
       followers +10 %. Pastille de bonus en haut à droite.
 - D81 Fil d'actu défilant sous la carte (fausses news cyber + news liées à ta partie).
 - D82 Mini-tutos à la première ouverture de chaque onglet (et du PRA). Ceux couverts par le
       tutoriel sont marqués vus à sa fin ; une partie déjà avancée ne les revoit pas.
 - D83 Admin : console (help, money, followers, ti, speed, god, attack, incident, month,
       unlock, ach, tuto, golden…), tout débloquer, succès (débloquer / réinitialiser),
       relancer le tuto, paquet doré, chances de réussite par attaque. Séquence de fin : phase 9.

 PHASE 7 (v0.7.0)
 - D72 Alimentation secourue par lieu (Ops) : onduleurs (coupure ÷2), groupe électrogène
       (absorbe le secteur), double alimentation 2N (absorbe aussi la panne interne d'une
       chaîne, 30 % des pannes). Coût d'entretien mensuel (catégorie Opérations).
 - D73 Incidents : ~1 tous les 60 jours par datacenter (moins pour les petits lieux), aucun
       pendant les 2 premiers mois, un seul à la fois. Carte avec minuteur (1,5 jour de jeu)
       et 2 à 4 choix : basculer sur le PRA, intervention d'urgence (secondes de revenus),
       réduire la charge (canicule), attendre (choix par défaut à la fin du minuteur).
       Réglés tout seuls : alimentation secourue (courant), technicien DC (pannes en série),
       gardiens (intrusion), SOC + RSSI (menace interne). Incendie / inondation détruisent des
       machines (l'assurance du lieu en rembourse 50 %). Bandeau rouge au-dessus de la
       navigation tant qu'un incident attend une décision.
 - D74 PRA : lien fibre entre 2 datacenters (prix selon la distance, abonnement mensuel dans
       Internet), synchrone ≤ 400 km (RPO 0, RTO 5 min) sinon asynchrone (RPO ~15 min, RTO
       30 min, un peu de satisfaction perdue). Bascule : les clients repartent sur l'autre site,
       les followers du site sinistré sont perdus pendant l'incident. Réussite 75 %, 97 % si
       un exercice a réussi dans les 90 derniers jours. Exercice raté = dette technique et
       problèmes révélés. Liens affichés en pointillés roses sur la carte.
 - D75 Responsable PRA : bascule automatique, RTO ÷2, +5 % de réussite. SLA 99,99 % = HA + PRA.
       Uptime Tier III exige un groupe électrogène ; Tier IV la double alimentation et un PRA.

 PHASE 6 (v0.6.0)
 - D70 Certifications propres à chaque datacenter (micro-DC, Tier III, campus) : prérequis
       physiques et sauvegardes du datacenter concerné, le reste (équipe, mesures, recherche)
       au niveau de l'entreprise. Un client qui exige une certification n'est placé que sur
       les nœuds des datacenters certifiés. Bonus de revenus : datacenter qui héberge le
       client ; baisse d'électricité : datacenter certifié ; un incident grave ne menace que
       les certifications du datacenter touché. Uptime Tier III : Tier III ou campus.
       Anciennes sauvegardes : les certifications existantes sont recopiées dans chaque datacenter.
 - D71 Certifications ~5× moins chères (par datacenter) ; audit annuel 20 % du prix.
 - D69 Audit en cours : le bouton devient jaune « Audit en cours · x % » (se remplit avec les jours),
       puis disparaît ; la carte passe au vert avec un tampon « ACQUIS ».
 - D68 Certifications aussi affichées dans Ops, pour chaque datacenter, sous les sauvegardes.
       La grille de points de la carte remplit tout le cadre (plus de terres coupées net).
 - D61 Carte : marge intérieure autour des cartes géographiques, étiquettes gardées dans le
       cadre (plus rien de coupé sur les bords), vue Monde moins écrasée, boutons de zoom
       plus petits en bas à droite. En ville : un emplacement fixe par type de lieu.
 - D62 Entreprise : demandée dès qu'on possède un micro-datacenter (fenêtre bloquante, aussi
       pour les anciennes sauvegardes). Logo = initiales + couleur parmi 7. Le nom s'affiche
       sur la carte, le terminal (root@nom), Plus, Clients, Paramètres (modifiable), Stats.
 - D63 Proxmox : un nœud a des VM Debian (2 incluses, 8 max, 10 avec le cluster). Les VM
       libres produisent 1 200 followers/s chacune ; les VM louées servent les clients.
       Un serveur rack 2U au maximum peut évoluer en nœud Proxmox.
       Cluster (3 nœuds) → Ceph → HA, dans Boutique → Proxmox.
 - D64 Clients : revenu fixe par mois, payé en continu (compte dans les $/s). Le prix d'une
       VM suit tes revenus de followers (40 s de revenus par VM et par mois, min. 2 M$),
       × segment × SLA × certification exigée, figé à la signature, révisé au renouvellement.
 - D65 SLA mesuré en minutes de jeu (1 jour = 24 h = 20 s). Les VM des clients remplissent
       les nœuds dans l'ordre : sans HA, un nœud tombé coupe seulement les clients qu'il
       héberge ; avec la HA, ses VM redémarrent ailleurs (1 min) s'il reste de la place ;
       avec le cluster, les redémarrages de patch sont transparents. Les VM clients repartent
       vite (snapshots) : 1 s d'arrêt d'un nœud = 6 min d'indisponibilité client. Une attaque partielle
       = service dégradé, sans coupure client. Fuite de données : attaque réussie ≥ 3. Tant que le PRA
       n'existe pas (phase 7), le SLA 99,99 % exige la HA Proxmox.
 - D66 Certifications : audit payant de quelques jours si tous les prérequis concrets sont
       remplis (employés, mesures de sécurité, sécurité physique et sauvegardes dans chaque
       datacenter…). Audit de surveillance annuel = 20 % du prix/an, facturé chaque mois
       (catégorie Audits). Une attaque réussie de gravité ≥ 4 peut suspendre une
       certification (35 %, ou 17,5 % avec un RSSI). Uptime Tier III/IV en attendant les
       onduleurs (phase 7) : lieu Tier III, technicien DC, redondance, HA.
 - D67 Commercial : +30 % d'offres et +5 % de prix par point d'efficacité. RSSI : requis
       ISO 27001 / SecNumCloud, risque de suspension ÷2. DPO : requis HDS / SecNumCloud,
       fuites de données ÷2 sur la satisfaction. Les clients gaming attirent les DDoS.
 - D22 La « saveur Debian » (dist-upgrade) est dans Sécurité → Défenses :
       bookworm → trixie → forky → duke, chaque version renforce tous les vecteurs.
=====================================================================
```
