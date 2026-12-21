// Conditions de vente et politique de confidentialité.
import { page } from "./views";

const MAJ = "21 décembre 2026";
const css = `<style>.legal h1{margin-bottom:4px}.legal h2{font-size:17px;margin:22px 0 6px}.legal p,.legal li{font-size:15px;line-height:1.55;color:#333}.legal ul{padding-left:20px;margin:6px 0}.legal .maj{color:#777;font-size:13px}</style>`;

export const conditions = (connecte: boolean) => page("Conditions de vente", `${css}<div class="legal" style="text-align:left">
<h1>Conditions de vente</h1><p class="maj">Mise à jour le ${MAJ}</p>
<h2>1. Le service</h2>
<p>MD Global Market aide ses clients de Lubumbashi, Kolwezi et Kipushi à acheter sur Shein, Alibaba et Pinduoduo, puis transporte les colis jusqu'au Congo. MD Global Market n'est pas un partenaire officiel de ces sites.</p>
<ul><li><b>Shein :</b> le client passe lui-même sa commande et la fait livrer à l'adresse de MD en Afrique du Sud. MD facture le transport.</li>
<li><b>Alibaba et Pinduoduo :</b> le client envoie les liens des articles. MD envoie un devis, et achète les articles une fois le devis payé.</li></ul>
<h2>2. Prix et devis</h2>
<p>Le transport est facturé au kilo, selon le poids exact du colis pesé par MD et le tarif de la ville de livraison affiché dans l'app. La livraison à domicile est en supplément. Pour Alibaba et Pinduoduo, le devis comprend aussi le prix des articles. Le montant du devis envoyé dans l'app est celui qui compte.</p>
<h2>3. Paiement</h2>
<p>Le paiement se fait par M-Pesa, Orange Money, Airtel Money ou en espèces, en dollars ou en francs congolais. Une commande Alibaba ou Pinduoduo n'est achetée qu'après paiement du devis. Un reçu est disponible dans l'app après chaque paiement confirmé par MD.</p>
<h2>4. Délais</h2>
<p>Les délais d'achat, de transport et de dédouanement dépendent des vendeurs, des transporteurs et des services publics. Ils sont donnés à titre indicatif. Le client suit chaque étape dans l'app.</p>
<h2>5. Articles</h2>
<p>MD ne transporte pas les articles interdits ou dangereux selon la loi congolaise, sud-africaine ou celle des transporteurs, notamment les armes, les produits inflammables et les contrefaçons. MD peut refuser ou annuler une demande qui contient de tels articles.</p>
<p>La qualité, la taille et la conformité des articles relèvent du vendeur. MD n'ouvre pas les colis, sauf pour un contrôle exigé par la loi ou un transporteur.</p>
<h2>6. Réception</h2>
<p>Le client récupère son colis au bureau MD de sa ville, ou le reçoit à domicile s'il a choisi la livraison. Il vérifie l'état du colis à la remise.</p>
<h2>7. Annulation et remboursement</h2>
<p>Une demande peut être annulée sans frais tant qu'elle n'est pas payée. Après paiement, une annulation dépend de l'étape atteinte, par exemple si les articles sont déjà achetés ou expédiés. MD étudie chaque cas et répond dans l'app.</p>
<h2>8. Perte ou dommage</h2>
<p>En cas de colis perdu ou abîmé pendant le transport assuré par MD, le client le signale dans l'app avec des photos. MD étudie la réclamation avec le transporteur.</p>
<h2>9. Compte</h2>
<p>Le client garde son mot de passe secret. Il peut supprimer son compte à tout moment depuis son profil, une fois ses commandes en cours livrées ou annulées.</p>
<h2>10. Contact</h2>
<p>Pour toute question, le client écrit à MD depuis la page de sa commande dans l'app.</p>
</div>`, { connecte });

export const confidentialite = (connecte: boolean) => page("Confidentialité", `${css}<div class="legal" style="text-align:left">
<h1>Politique de confidentialité</h1><p class="maj">Mise à jour le ${MAJ}</p>
<h2>Les données que nous gardons</h2>
<ul><li>Votre nom, post-nom, numéro de téléphone, email facultatif et ville.</li>
<li>Vos demandes : liens des articles, numéros de commande Shein, poids, prix, paiements et étapes de suivi.</li>
<li>Les messages échangés avec MD, les preuves de paiement que vous envoyez et les photos de vos colis.</li>
<li>Des informations techniques : type d'appareil, dates de connexion et adresse IP, pour la sécurité de votre compte.</li></ul>
<h2>Pourquoi nous les utilisons</h2>
<p>Pour traiter vos commandes, calculer vos devis, confirmer vos paiements, vous livrer et vous envoyer les alertes de suivi. Nous ne vendons pas vos données.</p>
<h2>Qui y a accès</h2>
<p>Seule l'équipe MD voit vos données. Les informations utiles à la livraison peuvent être partagées avec nos transporteurs. Vos données sont hébergées chez Cloudflare.</p>
<h2>Notifications</h2>
<p>Si vous activez les alertes, votre téléphone reçoit des notifications sur vos commandes. Vous pouvez couper le son et la vibration dans votre profil, et retirer l'autorisation dans les réglages de votre téléphone.</p>
<h2>Durée de conservation</h2>
<p>Nous gardons vos données tant que votre compte existe. Quand vous supprimez votre compte, votre profil, vos commandes, vos messages et vos fichiers sont effacés. Le journal de sécurité ne garde alors plus votre nom.</p>
<h2>Vos droits</h2>
<p>Vous pouvez corriger votre profil à tout moment et supprimer votre compte depuis la page Profil. Pour toute autre demande, écrivez à MD depuis l'app.</p>
</div>`, { connecte });
