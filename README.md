# MD Global Market — étapes 1, 2 et 3

Inscription (nom, post-nom, téléphone +243, email facultatif, mot de passe), connexion, déconnexion et profil.
Cloudflare Workers + D1, framework Hono.

## Lancer en local
    npm install
    npm run db:local      # crée les tables en local
    npm run dev           # http://localhost:8787

## Mettre en ligne sur Cloudflare
    npx wrangler login
    npx wrangler d1 create md_global_market   # copier le database_id dans wrangler.jsonc
    npm run db:remote
    npm run deploy

## Fichiers
- src/index.ts : routes (inscription, connexion, profil)
- src/auth.ts : mots de passe (PBKDF2) et jetons de session
- src/phone.ts : validation des numéros RDC (+243 8x / 9x)
- src/views.ts : écrans HTML (vert clair, noir, blanc, gris)
- migrations/0001_clients.sql : tables clients et sessions

## Testé en local (19 déc. 2026)
Redirection vers la connexion, numéro invalide refusé, inscription, numéro en double refusé,
déconnexion, mauvais mot de passe refusé, connexion, mise à jour du profil, changement de mot de passe,
formulaire venant d'un autre site refusé, texte HTML échappé.

## Étape 2 (19 déc. 2026)
- src/commandes.ts : boutons Shein, Alibaba, Pinduoduo ; déclaration de colis Shein ; envoi de liens (3 articles max) ;
  « Mes commandes » et page de suivi.
- migrations/0002_demandes.sql : tables tarifs (prix au kilo par ville et service), demandes, articles, historique.
- Le lien est extrait du texte copié (les apps copient souvent « titre + lien »).
- Pinduoduo n'est plus sur le Google Play Store : le bouton ouvre www.pinduoduo.com.
- Testé en local : formulaires, erreurs, lien invalide refusé, un client ne voit pas les commandes d'un autre.

## Étape 3 (19 déc. 2026) — tableau de bord admin (/admin)
- src/admin.ts : connexion admin, demandes (filtres, recherche), devis au poids exact, paiements (M-Pesa, Orange Money,
  Airtel Money, cash ; USD ou CDF), changement de statut, clients, tarifs et réglages, administrateurs.
- migrations/0003_admin.sql : admins, admin_sessions, paiements, reglages.
- Premier super admin : définir la variable SUPER_ADMIN_TEL (numéro du super admin), puis ouvrir /admin/installation.
  La page ne marche que tant qu'aucun admin n'existe, et seulement avec ce numéro.
- Seul le super admin voit la page Administrateurs et peut ajouter, désactiver ou réactiver des admins.
- Réglages modifiables : tarifs au kg et livraison à domicile par ville, adresse en Afrique du Sud (page Shein),
  instructions de paiement et taux CDF (affichés au client avec le devis).
- Testé en local : 23 vérifications (installation, devis 0,6 kg = 8,40 $ à Kolwezi et 13,20 $ de transport à Kipushi,
  paiement, statut, droits des admins, admin désactivé déconnecté).
