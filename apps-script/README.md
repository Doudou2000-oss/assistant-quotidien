# Bilan quotidien autonome (Google Apps Script)

Cette version sépare le site public GitHub Pages du service privé Google. Le script s’exécute chaque jour vers 6 h 30 (heure de Paris), lit uniquement l’agenda et les métadonnées des messages Gmail des trois derniers jours, puis conserve le bilan dans les propriétés privées du script. L’application le charge à son ouverture. Aucun message n’est envoyé, supprimé, déplacé ou modifié.

## Installation unique

1. Ouvre [script.google.com](https://script.google.com/) avec le compte Google concerné et crée un projet privé nommé « Assistant quotidien ».
2. Copie le contenu de `Code.gs` dans le fichier de script et enregistre.
3. Dans **Paramètres du projet**, règle le fuseau horaire sur `Europe/Paris`.
4. Exécute `installDailyBriefing` depuis l’éditeur et accorde les accès demandés à Google Agenda et Gmail. Le script lit les événements du jour et jusqu’à 20 derniers fils Inbox ; il n’écrit pas dans ces services.
5. Pour exposer uniquement le bilan à ton application, déploie en **Application Web**, exécution en ton nom, accès « Toute personne ». Cette route est protégée par une clé secrète générée par le script. Ne partage jamais cette clé.
6. Dans **Déployer > Gérer les déploiements**, copie l’URL se terminant par `/exec`. Dans le journal d’exécution de `installDailyBriefing`, copie la clé privée affichée.
7. Après mise à jour des fichiers de l’application, ouvre **Services > Bilan automatique du matin** et renseigne l’URL et la clé. Elles sont conservées dans le stockage local de ce navigateur uniquement.

## Sécurité et limites

- Le dépôt public ne contient ni clé ni bilan privé. Le contenu du bilan est dans les propriétés du projet Apps Script privé.
- L’application récupère le rapport avec JSONP, car les Web Apps Apps Script ne permettent pas de configurer librement les en-têtes CORS. La clé est un secret d’accès : utilise l’application sur un appareil de confiance et ne partage pas l’URL complète de requête.
- Apps Script exécute les déclencheurs dans une fenêtre horaire, pas à la minute exacte : le bilan peut être généré quelques minutes autour de 6 h 30.
- La première autorisation se fait directement dans Google. Le propriétaire du script peut révoquer les autorisations depuis son compte Google.
- Pour toute mise à jour du script, redéploie une nouvelle version de l’application Web.
- La partie rénovation reprend les statuts initiaux tant qu’ils ne sont pas actualisés. Les données que tu saisis dans le stockage local de l’application ne sont pas automatiquement synchronisées au script.
