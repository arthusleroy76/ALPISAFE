# Refuges & Abris, phase 3 : réseau gardiens (27/12/2026)

## Intention

Un gardien ou un gestionnaire habilité dit lui-même l'état de son refuge, depuis son téléphone. La fiche publique montre ce qu'il a déclaré, avec son rôle, la date et la durée de validité, à côté des autres sources. AlpiSafe donne et retire les habilitations, et tout laisse une trace.

Le catalogue en fichiers continue de dire ce qui existe et où. La base ne porte que ce qui est déclaré.

## Éteint en ligne

`NEXT_PUBLIC_REFUGES_GARDIENS=true` allume le module, seulement si les comptes et le catalogue sont allumés (`providers.guardians.enabled`). Éteint : les deux pages répondent 404, la fiche publique n'envoie aucune requête et ne charge aucun code en plus.

Avant l'ouverture : offre Supabase avec sauvegardes, DPA, confidentialité relue, envoi d'e-mails, CAPTCHA, et une personne qui valide les gardiens. D'ici là, données fictives sur des refuges fictifs.

## Rôles

| Rôle | Où il est écrit | Ce qu'il peut faire |
|---|---|---|
| Administrateur AlpiSafe | `refuge_administrateurs` | Donner et retirer les habilitations, valider ou refuser une déclaration, en retirer une, lire le journal |
| Gestionnaire | `refuge_habilitations` | Déclarer pour ses refuges |
| Gardien | `refuge_habilitations` | Déclarer pour ses refuges |
| Contributeur public | `refuge_habilitations` | Proposer pour les refuges qu'on lui a confiés ; rien n'est publié sans validation |
| Utilisateur | aucun écrit | Lire les fiches |

- Une habilitation lie un compte, un rôle et **une** structure. Plusieurs refuges : plusieurs habilitations.
- `publication_directe` : vrai par défaut pour un gestionnaire et un gardien, toujours faux pour un contributeur. Un administrateur peut la refuser à un gardien ; ses déclarations attendent alors une validation.
- Gestionnaire et gardien ont les mêmes droits. Un gestionnaire n'habilite pas ses gardiens : à décider par la personne.
- Le premier administrateur est ajouté à la main dans l'éditeur SQL de Supabase. Aucune fonction ne permet d'en créer un.
- Un administrateur ne déclare pas à la place d'un gardien : il lui faut une habilitation, comme les autres.
- Les signalements du public restent en phase 5.

## Base

Quatre tables, sécurité par ligne activée et forcée, **aucun droit direct** pour `anon` ni `authenticated`, même en lecture. Tout passe par des fonctions `security definer` à `search_path` vide qui vérifient `auth.uid()`.

- **Clé de structure** : l'identifiant du catalogue (`r` et 12 chiffres hexadécimaux). La base vérifie sa forme, pas son existence : l'administration le choisit dans le catalogue. Quand deux fiches sont réunies, la lecture demande l'ancien et le nouvel identifiant.
- **`refuge_declarations`** : une ligne par champ. Structure, champ, valeur, début, fin éventuelle, validité en jours, rôle de l'auteur au moment de la déclaration, dates de déclaration et de confirmation, état (`en_attente`, `publiee`, `remplacee`, `refusee`, `retiree`). Une correction ajoute une ligne, l'ancienne reste.
- **`refuge_journal`** : qui, quoi, quand, sur quelle structure, avec la valeur. En ajout seul : un déclencheur refuse toute modification et toute suppression, sauf l'effacement du compte dans une ligne quand ce compte est supprimé.
- **Suppression d'un compte** : ses habilitations partent, ses déclarations et ses lignes de journal restent sans le lien vers lui.
- **Limites** : 60 écritures par heure et par compte, début au plus tôt hier, période finissant au plus tard dans 550 jours.
- **Plafonds** (`refuge_trop`) : 10 déclarations publiées non terminées par refuge et par champ, 10 propositions en attente par compte et par refuge. Ils bornent la lecture sans qu'un refuge chasse les lignes d'un autre.
- « Aujourd'hui » se lit à l'heure de Paris.

### Champs

| Champ | Valeurs |
|---|---|
| `ouverture`, `gardiennage`, `presence`, `espaceHiver`, `reservation`, `acces` | Celles de `STATE_VALUES`, sauf « inconnu » |
| `eau`, `douche`, `toilettes`, `chauffage`, `matelas`, `repas`, `electricite`, `fauteuil` | `oui`, `non` |
| `capacite`, `capaciteHiver` | Entier de 0 à 999 |
| `restrictions`, `information` | Texte de 3 à 500 caractères, sans adresse e-mail, lien, domaine (« exemple.fr ») ni numéro de téléphone ; les dates passent |

« Je ne sais plus » n'est pas une valeur : on retire la déclaration. `eau` veut dire qu'il y a de l'eau au refuge, pas qu'elle est potable.

### Durées retenues

Avis de l'expert montagne du 27/12/2026. Aucune norme ne fixe ces durées : ce sont des choix, à confirmer avec deux ou trois gardiens.

| Champ | Jours |
|---|---|
| `presence` | 1 |
| `acces`, `information` | 7 |
| `ouverture`, `eau`, `restrictions` | 14 |
| `gardiennage`, `espaceHiver`, `douche`, `toilettes`, `chauffage`, `electricite`, `repas` | 30 |
| `reservation` | 90 |
| `matelas`, `fauteuil`, `capacite`, `capaciteHiver` | 365 |

Une déclaration peut demander une durée plus courte, jamais plus longue. Le compte part de la dernière **confirmation**, jamais du début de la période annoncée : une prévision faite il y a deux mois n'est pas une nouvelle du jour. « Toujours vrai » reconfirme en un geste. `VALID_DAYS`, qui sert aux imports, ne change pas. Les durées figurent dans `declarations.ts` et dans la fonction SQL `refuge_validite` ; un test compare les deux.

### Quelle déclaration vaut aujourd'hui

Valeurs **restrictives** : `ferme`, `non-garde`, `absent`, `indisponible`, `restreint`, `perturbe`, et `eau` à `non`. `restrictions` l'est toujours.

Parmi les déclarations publiées d'un champ qui couvrent le jour :

1. une valeur restrictive **avec une date de fin** l'emporte jusqu'à cette date ou son retrait, même si une valeur contraire est déclarée après. Un « ouvert à partir du 15 juin » écrit à l'automne n'efface pas un « fermé du 1er au 30 juin » ;
2. une valeur restrictive **sans fin** l'emporte sur une valeur contraire qui a commencé avant elle, même déclarée après : « gardé », déclaré aujourd'hui, ne masque pas « non gardé à partir du 5 janvier » le jour venu ;
3. sinon, la dernière **déclarée** l'emporte. « Toujours vrai » ne change pas cet ordre.

Quand la valeur qui l'emporte est restrictive, les autres valeurs restrictives en cours du même champ s'affichent aussi, chacune avec ses dates et son statut, la dernière déclarée en tête après elle : aucune fermeture n'en cache une autre. Exception : une restriction sans fin déjà levée, c'est-à-dire suivie d'une valeur contraire commencée et déclarée après elle. La contradiction avec « État » est dite une fois par champ.

Une période à venir dont la durée du champ est passée reste sous « À venir » et se dit « Annoncé …, déclaré le …, pas reconfirmé depuis », qu'elle ferme ou qu'elle ouvre. Elle n'est jamais « à actualiser » avant son début.

`restrictions` et `information` ne se remplacent pas : toutes celles du jour s'affichent.

Le formulaire signale une fermeture datée qui chevauche la nouvelle valeur et propose de la retirer. Rouvrir au milieu d'une longue fermeture demande de la retirer, puis d'en déclarer une plus courte.

À la publication, la base marque « remplacée » (sauf pour les deux champs de texte) la déclaration de même début, et, si la nouvelle est sans fin et déjà commencée, les autres sans fin déjà commencées. Retirer la dernière laisse donc le champ sans information, pas une valeur plus ancienne.

Ce que lit la fiche :

| Cas | Affichage |
|---|---|
| Confirmée depuis sa durée au plus (jour de la confirmation non compté) | La valeur, « Déclaré » |
| Durée passée, valeur restrictive avec une fin | La valeur reste en tête : « Annoncé du 1er au 10 février 2027, déclaré le 12 décembre 2026, pas reconfirmé depuis » |
| Durée passée, autre cas | « À actualiser », avec la dernière information et sa date |
| Rien | Le champ n'est pas dans le bloc |

Sans cette deuxième ligne, une fermeture annoncée se lirait « à actualiser », donc peut-être ouvert. L'année est toujours écrite.

### Mots

« Refuge fermé » et « bâtiment ouvert au public » ; « période gardée » et « gardien sur place » ; « local accessible hors gardiennage (local d'hiver) » ; « aucune restriction d'accès déclarée » ; « eau disponible au refuge », sans dire potable. Aide des textes libres : « Décris le fait (passerelle retirée, eau coupée), sans juger les conditions. »

### Fonctions

| Fonction | Qui | Effet |
|---|---|---|
| `refuge_declarations_publiques(p_structures text[])` | tout le monde | Déclarations publiées en cours et à venir, 5 identifiants au plus. Le site choisit celle qui vaut. Rôle et dates, jamais de compte |
| `refuge_mon_espace()` | connecté | Administrateur ou non, habilitations actives |
| `refuge_mes_declarations(p_structure)` | habilité ou administrateur | En cours, à venir et en attente pour ce refuge |
| `refuge_declarer(p_structure, p_champ, p_valeur, p_debut, p_fin, p_validite)` | habilité | Ajoute une déclaration, publiée ou en attente |
| `refuge_confirmer(p_declaration)` | habilité à publication directe | Remet la date de confirmation à maintenant |
| `refuge_retirer_declaration(p_declaration)` | habilité à publication directe, auteur d'une proposition en attente, administrateur | Retire |
| `refuge_admin_accorder(p_email, p_role, p_structures, p_publication_directe, p_expire_le)` | administrateur | Une habilitation par refuge, pour un compte existant à l'adresse confirmée |
| `refuge_admin_retirer(p_habilitation, p_retirer_declarations)` | administrateur | Coupe l'accès aussitôt ; les propositions en attente sont retirées, les déclarations publiées aussi si on le demande, et avec elles ses reconfirmations des déclarations d'un autre |
| `refuge_admin_habilitations()` | administrateur | Liste, avec l'adresse du compte |
| `refuge_admin_decider(p_declaration, p_accepter, p_motif)` | administrateur | Publie (auteur encore habilité) ou refuse une proposition |
| `refuge_admin_declarations(p_filtre)` | administrateur | `en_attente` et `perimees` de la plus ancienne à la plus récente, `toutes` à l'inverse |
| `refuge_admin_journal(p_structure, p_avant)` | administrateur | 50 lignes, de la plus récente à la plus ancienne |

Une habilitation retirée ou expirée ne donne plus rien, dès l'appel suivant : le droit est relu à chaque fonction, jamais dans le jeton.

### Précisions du lot 1 (option la plus restrictive retenue)

- Une fermeture datée ne cède qu'à une autre fermeture datée : ni une valeur contraire de même début, ni une restriction sans fin ne la remplacent. Pour l'enlever, la retirer.
- Qui ne publie pas directement ne voit, en attente, que ses propres propositions.
- La limite horaire compte les ajouts, confirmations et retraits ; le retrait par un administrateur n'y est pas soumis.
- `refuge_admin_decider` refuse aussi un motif qui porte une adresse, un lien ou un numéro : le journal ne doit pas en garder.
- La durée compte les jours **après** celui de la confirmation : une présence confirmée hier soir vaut encore ce matin, plus demain.
- « Plus récente » à l'acceptation : entre fermetures datées, à même début ; entre les autres valeurs, quel que soit le début. Jamais pour les deux champs de texte.
- Une valeur restrictive sans fin n'est pas remplacée par une valeur contraire commencée avant elle (règle 2 ci-dessus).
- Ordre des verrous : habilitation, compte, champs d'un refuge, déclarations.
- À même début, une proposition plus ancienne est refusée comme « plus récente existe » même si l'autre est déjà finie : l'index unique la refuserait de toute façon.
- Le réglage « Confirm email » de Supabase est indispensable : sans lui, une adresse non vérifiée passe pour confirmée.

### Précisions des défauts mineurs (27/12/2026)

- **Texte libre** : le filtre arrête les formes courantes, pas une adresse ou un numéro écrits en toutes lettres. Les extensions qui sont aussi des mots (« .me », « .co ») ne comptent que suivies d'une barre. La virgule et les deux-points ne séparent pas un numéro : listes de dates et heures passent. Ce que publie un contributeur reste relu par AlpiSafe. La règle est écrite deux fois, dans `declarations.ts` et dans `refuge_valeur_valide` ; un test compare les deux.
- **Deux écritures en même temps** (code 23505) : l'écran demande de vérifier puis de recommencer, il ne parle plus de panne.
- **Reconfirmations d'un compte retiré avec ses déclarations** : la déclaration d'un autre reste, sa date revient à la dernière reconfirmation encore valable lue au journal, sinon au jour de la déclaration. Une ligne `confirmation_retiree` le dit au journal, avec le compte visé.
- **Fiches réunies** : l'espace gardien montre aussi ce que publie l'identifiant sur lequel le compte n'a pas de droit, sans geste, avec « Déclaré sous l'autre fiche de ce refuge ». L'ordre d'un même jour vient de la lecture publique commune ; au-delà de 5 identifiants, il ne se compare plus d'un appel à l'autre.

## Écrans

- **`/fr/refuges/gardien`** : ses refuges, puis pour chacun les six états avec leur valeur, leur date et trois gestes (changer, « Toujours vrai », retirer). Un formulaire court par champ : valeur, « à partir de », « jusqu'au » facultatif. Les périodes à venir sont listées à part, avec « Toujours vrai » et « Retirer ». Quand plusieurs lectures se croisent, celle partie en dernier l'emporte : une réponse tardive n'efface pas ce qui vient d'être enregistré.
- **`/fr/refuges/administration`** : à valider, habilitations, publiées, données périmées, journal. « Publiées » montre, pour un refuge choisi dans le catalogue, tout ce qui est publié en cours ou à venir (`refuge_mes_declarations`, anciens identifiants compris) et permet d'en retirer une, encore valable ou non ; cette lecture ne rend pas le compte de l'auteur, le journal le donne. Un compte ordinaire voit « Page introuvable » et aucune fonction d'administration ne lui répond.
- **Fiche publique** : bloc « Déclaré par le refuge », distinct de « État » et de « Selon les organismes publics ». Il ne change aucune valeur des autres blocs. Un champ sans déclaration n'y figure pas ; aucun champ n'est déduit d'un autre. Fiche laissée ouverte : le jour suit, et la base est relue au retour sur l'onglet et au changement de jour ; si elle ne répond pas, les dernières valeurs lues restent sous un avertissement. Périmé : « À actualiser », avec la dernière information et sa date.
- Le bloc précède « État ». Un texte libre reste dans la langue de son auteur. Quand une déclaration actuelle, ou une fermeture datée en cours annoncée et non reconfirmée, diffère d'un état connu du bloc « État », une ligne le dit sans trancher. Le bloc compte les jours à l'heure de Paris. « À reconfirmer après » n'est pas écrit quand la période finit avant. Ses mots viennent de la page, pour dire la lecture en cours, ou son échec, avant même que le paquet du bloc soit arrivé.
- La fiabilité affichée est « Déclaré », jamais « Confirmé » : une validation par AlpiSafe porte sur l'auteur, pas sur le terrain.

## Demande de rattachement (28/12/2026)

Demandée par la personne le 28/12/2026. Une personne connectée demande à être rattachée à un refuge ; un administrateur accepte ou refuse. Même interrupteur que le reste du réseau, donc éteint en ligne.

**Base** : migration à part, `supabase/migrations/20261228000000_refuges_demandes.sql`, à coller après celle des gardiens. Table `refuge_demandes` : compte, refuge, rôle voulu (`gardien` ou `gestionnaire`), message facultatif, état (`en_attente`, `acceptee`, `refusee`, `annulee`), dates, motif de la réponse. RLS forcée, aucun droit direct, comme les autres tables.

| Fonction | Qui | Ce qu'elle fait |
|---|---|---|
| `refuge_demander(p_structure, p_role, p_message)` | compte connecté | crée la demande, rend `{id}` |
| `refuge_mes_demandes()` | compte connecté | ses 20 dernières demandes : `id, structure, role, etat, demandee_le, traitee_le, motif` |
| `refuge_annuler_demande(p_demande)` | son auteur | annule une demande en attente |
| `refuge_admin_demandes()` | administrateur | les 200 plus anciennes en attente : `id, adresse, structure, role, message, demandee_le, role_actuel, publication_directe_actuelle, expire_le_actuel` |
| `refuge_admin_traiter_demande(p_demande, p_accepter, p_publication_directe, p_expire_le, p_motif)` | administrateur | accepte (accorde l'habilitation) ou refuse |

Règles :

- Une demande en attente au plus par compte et par refuge, 5 en attente par compte, 10 demandes par compte sur 24 heures (comptées au journal, annulées comprises).
- Refusée d'emblée si le compte a déjà ce rôle, en cours, sur ce refuge. Un autre rôle se demande : le rôle, la publication directe et la fin en place disent à l'administrateur ce que l'acceptation remplace.
- Accepter passe par `refuge_admin_accorder` : même contrôle d'adresse confirmée, même remplacement, même journal. Sans choix de l'administrateur, pas de publication directe.
- L'acceptation recontrôle l'habilitation : même rôle en cours, ou habilitation active accordée après la demande, rend `deja_habilite` et la demande reste en attente (elle peut être refusée).
- Message et motif suivent la règle des textes libres (3 à 500 caractères, sans adresse, lien ni téléphone). Le message est effacé dès que la demande est traitée ou annulée, et n'entre jamais au journal, qui ne s'efface pas. Le motif est montré à la personne qui a demandé.
- Compte supprimé : ses demandes partent avec lui.
- Le message ne prouve rien. L'écran d'administration dit de vérifier le lien par le contact public officiel du refuge.
- Aucun e-mail : la réponse se lit dans l'espace gardien, et l'administrateur voit les demandes dans son onglet. Les deux écrans le disent.

**Écrans** : dans l'espace gardien, formulaire ouvert quand aucun refuge n'est rattaché, replié sous la liste ou le refuge sinon, puis « Mes demandes » avec l'état, le motif et l'annulation. Dans l'administration, un onglet « Demandes ».

## Lots

| Lot | Branche | Contenu |
|---|---|---|
| 1 | `partage-comptes/refuges-base-droits` | Migration, droits, journal, interrupteur, lecture et appels côté site, essais dans un vrai PostgreSQL |
| 2 | `itineraires-refuges/espace-gardien` | Espace gardien |
| 3 | `partage-comptes/refuges-administration` | Administration |
| 4 | `itineraires-refuges/fiche-declarations` | Bloc de la fiche publique |

Les lots 2 à 4 partent du lot 1.

## Essais de la base

Ni Docker, ni CLI Supabase, ni PostgreSQL sur la machine. Les essais tournent dans PGlite (PostgreSQL compilé en WebAssembly, licence Apache 2.0, dépendance de développement seulement, sans réseau) avec un schéma `auth` réduit et les rôles `anon` et `authenticated`. Ce que cela ne prouve pas : le comportement exact du projet Supabase (rôle `postgres`, PostgREST, jetons). À refaire dans un projet de test avant l'ouverture.

## Hors de ce lot

- Fiches, catégories, imports et sources dans l'administration : le catalogue est en fichiers, relus par Git. Les modifier depuis le site demanderait de le passer en base.
- Liens personnels, e-mails, relances : phase 4. Un lien reçu par e-mail ne remplacera jamais la connexion.
- Signalements, suivi, alertes : phase 5.
- Espace gardien en d'autres langues que le français (la fiche publique dit les déclarations dans les cinq).

## Retour arrière

Éteindre l'interrupteur suffit. La migration n'ajoute que des objets préfixés `refuge_` et ne modifie rien d'existant.
