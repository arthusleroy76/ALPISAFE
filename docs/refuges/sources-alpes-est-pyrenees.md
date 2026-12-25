# Sources de refuges, cabanes et abris : Alpes de l'Est, Pyrénées, Andorre, Europe

Recherche documentaire du 25/12/2026, méthode `.claude/skills/verifier-une-source/SKILL.md`. Aucune source branchée, aucune demande envoyée, aucun compte créé. Ce document complète `docs/sources-et-licences.md` (refuges.info, OpenStreetMap et camptocamp y sont déjà).

Lecture des mentions :

- **lu** : page ouverte le 25/12/2026 ;
- **extrait** : seulement vu dans un résultat de recherche, la page n'a pas été ouverte ;
- **non lue** : page inaccessible ou non consultée.

Sur l'ODbL : CC BY 4.0 demande une attribution et interdit les mesures techniques de restriction, ce que l'ODbL ne reprend pas à l'identique. Toute reprise CC BY dans un catalogue ODbL est donc notée « à confirmer ». Seul CC0 est noté compatible. Les fiches CC BY-SA (refuges.info) restent à part.

## Synthèse, classée par intérêt

| Rang | Source | Pays | Ce qu'elle apporte | Licence | ODbL | Mode |
|---|---|---|---|---|---|---|
| 1 | BEV, DLM « Bauten » (code 2216 Schutzhütte) | AT | Points, nom, altitude | CC BY 4.0 selon la métadonnée, prix affichés sur la page produit | à confirmer | reprendre après confirmation |
| 2 | Cens d'Equipaments Esportius de Catalunya | ES (Catalogne) | Refuges et auberges recensés, coordonnées | Licence ouverte de Catalogne | à confirmer | reprendre |
| 3 | Aragón Open Data, « Albergues y refugios » | ES (Aragon) | Hébergements inscrits au registre du tourisme | CC BY 4.0 par défaut | à confirmer | reprendre, après lecture de la fiche |
| 4 | IGN/CNIG (BTN) | ES | Base topographique nationale | CC BY 4.0 | à confirmer | reprendre si une couche refuge existe |
| 5 | ICGC | ES (Catalogne) | Bases topographiques | CC BY 4.0 | à confirmer | reprendre si une couche refuge existe |
| 6 | Wikidata | Europe | Identifiants, coordonnées, liens | CC0 | compatible | reprendre (recoupement) |
| 7 | Open Data Euskadi, auberges | ES (Pays basque) | 86 auberges, aucune nommée « refugio » | CC BY 4.0 | à confirmer | reprendre, peu utile en montagne |
| 8 | Navarre, registre du tourisme | ES (Navarre) | Hébergements inscrits | CC BY 4.0 | à confirmer | reprendre, peu utile |
| 9 | PZS | SI | Annuaire des cabanes | aucune trouvée | non | relier, demander |
| 10 | AJPES, registre des hébergements | SI | Fichier complet quotidien | non indiquée | à confirmer | demander |
| 11 | DAV, ÖAV, hut-reservation, alpenvereinaktiv | DE, AT | Cabanes des clubs, réservation | propriétaire ou non trouvée | non | relier, demander |
| 12 | FEEC, FAM | ES | Refuges fédéraux | droits réservés | non | relier, demander |
| 13 | Govern d'Andorra, cartographie | AD | Couche refuge non vérifiée | droits réservés sur les sites | non | relier, demander |
| 14 | FEDME, Naturfreunde, GURS, Länder, Bavière, data.europa.eu | divers | rien d'exploitable constaté | voir fiches | | en attente |

## Fiches

Fiabilité : « officielle » désigne une administration, « club » une fédération, « contributive » des bénévoles. Aucune de ces mentions ne garantit l'état d'un refuge. Coût nul et aucune clé sauf mention contraire.

### BEV, Digitales Landschaftsmodell « Bauten » (Autriche)

- Organisme : Bundesamt für Eich- und Vermessungswesen (officiel).
- Données : objets ponctuels dont 2216 « Schutzhütte », avec nom et altitude (extrait de la description de données ; le PDF lui-même est non lu). Ni capacité, ni gardiennage, ni ouverture constatés. Nombre : inconnu.
- Format et accès : GeoPackage et SHP sur `data.bev.gv.at` (téléchargement ; son `robots.txt` exclut `/download` aux robots). Mise à jour annuelle ou tous les trois ans selon l'objet (page produit).
- Licence : la métadonnée du jeu daté du 07/05/2024 indique « Standardlizenz CC-BY-4.0 » et un accès sans restriction (lu). La page produit affiche des prix au km² et un droit exclusif du BEV (lu). **Contradiction à faire confirmer par le BEV.** La page dit que les produits gratuits sont sur `data.bev.gv.at`.
- Attribution : BEV, avec la date de référence (« Stichtag ») ; formulation exacte non trouvée.
- Contact : kundenservice@bev.gv.at.
- Lu : `https://data.bev.gv.at/geonetwork/srv/api/records/aac4c033-a97a-4a49-89ca-3f8fe71ac298/formatters/xml`, `https://www.bev.gv.at/Services/Produkte/Digitales-Landschaftsmodell/Bauten.html`.
- Mode : **reprendre** une fois la gratuité confirmée.

### Cens d'Equipaments Esportius de Catalunya (CEEC)

- Organisme : Generalitat de Catalunya, Departament d'Esports (officiel).
- Données : nom de l'installation, commune, comarque, coordonnées, type de propriété et de gestion, lien vers la fiche, compteur « REF » (refuges, cabanes, abris, auberges). Recensement de 2024. Aucune capacité ni période d'ouverture.
- Nombre : 40 installations avec REF à 1 ou 2 ; 122 lignes dont le nom contient « REFUG » (compté par l'API). Les deux ensembles peuvent différer et contiennent des auberges et au moins une « proposition de radiation ».
- Format et accès : API Socrata sans clé, `https://analisi.transparenciacatalunya.cat/resource/5zd6-bk6r.json`. Dernière mise à jour des lignes : 31/01/2025.
- Licence : « Llicència oberta d'ús d'informació, Catalunya » (lu) : réutilisation, diffusion et dérivés permis ; ne pas altérer le contenu ni le sens ; citer la source ; donner la date de dernière mise à jour. Une licence propre au jeu prévaudrait ; la métadonnée dit seulement « See Terms of Use ».
- Attribution : « Generalitat de Catalunya. Departament d'Esports », avec la date.
- Contact : non relevé.
- Lu : `https://analisi.transparenciacatalunya.cat/api/views/5zd6-bk6r.json`, `https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/`.
- Mode : **reprendre**, en filtrant et en disant « recensé », jamais « ouvert ».
- À côté : le registre du tourisme catalan (`t2h3-cgys`) n'a montré aucune catégorie de refuge de montagne sur une recherche du mot « refugi » ; il contient des champs de personnes (nom du titulaire), à ne pas reprendre.

### Aragón Open Data, « Albergues y refugios »

- Organisme : Gobierno de Aragón (officiel).
- Données : hébergements inscrits à la Direction générale du tourisme (extrait). Champs vus en extrait : `signatura`, `actividad_sigla`. Liste complète, coordonnées, nombre et date : **inconnus**. Les cabanes libres n'y sont probablement pas, à vérifier.
- Accès : la fiche répond 401 à nos lectures, l'ancienne adresse `datos.gob.es` répond 404. L'API CKAN et le téléchargement `GA_OD_Core/download` sont exclus par `robots.txt` : non appelés.
- Licence : tous les jeux en CC BY 4.0 sauf mention contraire ; contenu et sens non altérés, source citée, date de mise à jour donnée (lu). Usage commercial permis.
- Attribution : Gobierno de Aragón, avec la date.
- Contact : opendata@aragon.es.
- Lu : `https://opendata.aragon.es/informacion/terminos-de-uso-licencias`. Non lue : `https://opendata.aragon.es/ckan/dataset/albergues-y-refugios-en-la-comunidad-de-aragon`.
- Mode : **reprendre**, après lecture de la fiche par la personne dans un navigateur.

### IGN / CNIG (Espagne)

- Organisme : Instituto Geográfico Nacional (officiel).
- Données : base topographique nationale et points d'intérêt dérivés. Présence d'une classe « refuge » : **non vérifiée**. Nombre : inconnu.
- Format : téléchargement au CNIG (page non lue).
- Licence : CC BY 4.0 (Ordre FOM/2807/2015), lu.
- Attribution : « <produit> <date> CC-BY 4.0 ign.es », précédée de « Obra derivada de » si les données sont transformées ; visible avec les données.
- Contact : consulta@cnig.es.
- Lu : `https://www.ign.es/web/ign/portal/politica-datos`, `http://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf`.
- Mode : **reprendre** si la classe existe.

### ICGC (Catalogne)

- Organisme : Institut Cartogràfic i Geològic de Catalunya (officiel).
- Données : bases topographiques. Couche refuge : non vérifiée. Nombre : inconnu.
- Licence : CC BY 4.0 pour l'information dont l'ICGC est propriétaire, avec quelques exceptions (lu). Citer l'ICGC.
- Contact : non relevé.
- Lu : `https://www.icgc.cat/en/ICGC/Public-Information/Transparency/Re-use-information`.
- Mode : **reprendre** si la couche existe.

### Wikidata (Europe)

- Organisme : Wikimedia (contributive).
- Données : coordonnées, altitude, exploitant, site web, identifiants croisés, selon les fiches. Nombre : inconnu (le `robots.txt` de `query.wikidata.org` exclut `/sparql`, aucune requête lancée).
- Licence : CC0 pour les données structurées (lu). Attribution non exigée, à afficher tout de même.
- Lu : `https://www.wikidata.org/wiki/Wikidata:Licensing`.
- Mode : **reprendre** pour recouper les autres sources.

### Open Data Euskadi, « Albergues turísticos »

- Organisme : Gobierno Vasco (officiel).
- Données : nom, coordonnées, capacité, contacts, adresse web (champs lus dans le JSON). 86 entrées, aucune dont le nom contient « refugi », malgré l'étiquette « refugios ».
- Format : GeoJSON, JSON, XML, XLSX, KML ; mise à jour quotidienne.
- Licence : CC BY 4.0 (lu). Attribution : Gobierno Vasco.
- Contact : non relevé. Les champs de contact des exploitants peuvent viser des personnes : ne pas les reprendre sans tri.
- Lu : `https://opendata.euskadi.eus/catalogo/-/albergues-turisticos-de-euskadi/`, `.../contenidos/ds_recursos_turisticos/albergues_de_euskadi/opendata/alojamientos.json` (fichier entier, 161 ko, lu pour le comptage puis non conservé dans le dépôt).
- Mode : **reprendre**, intérêt faible.

### Navarre, registre du tourisme

- Organisme : Comunidad Foral de Navarra (officiel).
- Données : « Alojamientos inscritos » et « Albergues turísticos en activo » : nom, type, adresse, places, contacts. Un échantillon des 200 premiers ko ne montre aucun « refugio ». Nombre : inconnu.
- Format : CSV, XML et autres ; l'API `/api/` et `/datastore/` sont exclues par `robots.txt`, le fichier à télécharger ne l'est pas.
- Licence : CC BY 4.0 (lu sur datos.gob.es). Attribution : Comunidad Foral de Navarra.
- Lu : `https://datos.gob.es/es/catalogo/a15002917-alojamientos-inscritos-en-el-registro-de-turismo-de-navarra1`, `.../a15002917-albergues-turisticos-en-activo-del-registro-de-turismo-de-navarra1`.
- Mode : **reprendre**, intérêt faible.

### Planinska zveza Slovenije (PZS)

- Organisme : fédération de montagne slovène (club).
- Données : annuaire public des cabanes et bivouacs, réservation. 177 entrées comptées sur la page par l'outil de lecture, à recompter.
- Licence et conditions de réutilisation : aucune trouvée ; la page de l'annuaire n'en affiche pas. Aucune API vue.
- Contact : info@pzs.si.
- Lu : `https://www.pzs.si/koce/`. Portail ouvert slovène (`podatki.gov.si`) : aucun jeu national de cabanes trouvé en recherche ; son API est exclue par `robots.txt`.
- Mode : **relier** ; **demander** pour reprendre.

### AJPES, Register nastanitvenih obratov (Slovénie)

- Organisme : agence publique des registres (officiel).
- Données : registre complet des hébergements (actifs, inactifs, radiés), XML dans un ZIP, mis à jour chaque jour. Une catégorie « planinski dom » existe (extrait). Coordonnées et champs : inconnus.
- Licence : non indiquée sur la page ; conditions générales et tarifs non lus. Fichier non téléchargé ; il peut contenir des données de personnes.
- Contact : non relevé.
- Lu : `https://www.ajpes.si/Registri/Drugi_registri/Register_nastanitvenih_obratov/Splosno`.
- Mode : **demander**.

### GURS (Slovénie)

- Organisme : service géodésique (officiel). CC BY 4.0 (extrait, et lien présent dans le PDF des conditions, dont le texte est non lu). Aucun jeu de cabanes identifié.
- Adresse : `https://www.e-prostor.gov.si/fileadmin/struktura/EGP/General_terms.pdf`.
- Mode : en attente ; utile si le cadastre des bâtiments distingue les cabanes.

### Deutscher Alpenverein (DAV)

- Organisme : club alpin allemand.
- Données : recherche de cabanes (région, exploitation, couchages, altitude). 325 cabanes du DAV, 575 avec l'ÖAV et l'AVS (lu, chiffres non datés).
- Licence : aucune licence de réutilisation trouvée ; le Impressum ne traite pas la question ; la page de recherche répond 404 à l'adresse essayée.
- Contact : info@alpenverein.de (extrait).
- Lu : `http://www.alpenverein.de/verband/impressum`, `https://www.alpenverein.de/verband/presse/hintergrundinfos/zahlen-und-fakten-zu-den-dav-huetten`.
- Mode : **relier** ; **demander**.

### Österreichischer Alpenverein (ÖAV)

- `https://www.alpenverein.at/huetten/` répond 403 à notre outil : non lue, pas d'autre essai. Un site de cabane réserve les droits et demande un accord écrit (extrait, une seule cabane). Aucun jeu ÖAV trouvé sur data.gv.at. Nombre : inconnu.
- Mode : **relier** ; **demander**.

### alpenvereinaktiv (Outdooractive)

- Plateforme des clubs DE, AT, Tyrol du Sud. L'API Outdooractive demande une clé et des conditions commerciales (extrait). `robots.txt` exclut `/api/*` ; la page de conditions essayée répond 404.
- Mode : **relier**.

### hut-reservation.org

- Portail commun de réservation des clubs. La page ne rend que son titre (application web) ; conditions et API **non lues**, comme le 21/12/2026.
- Mode : **relier** la fiche de réservation ; jamais de disponibilité affichée.

### FEEC (Catalogne)

- Fédération (club). Avis légal lu : droits réservés, reproduction à fins commerciales interdite sans accord, aucune licence concédée. Nombre de refuges : non relevé.
- Contact : feec@feec.cat. Lu : `https://www.feec.cat/avis-legal/`.
- Mode : **relier** ; **demander**.

### FAM (Aragon)

- Fédération (club). Avis légal lu : toute copie ou reproduction sans autorisation écrite est interdite.
- Contact : fam@fam.es (extrait). Lu : `https://fam.es/aviso-legal`.
- Mode : **relier** ; **demander**.

### FEDME (Espagne)

- Fédération. Liste PDF des refuges sous convention (places, altitude, fédération) vue en extrait : `https://fedme.es/wp-content/uploads/2026/07/Refugios_FEDME_formato.pdf`. **Non lue** : le site ne répond pas (délai dépassé). Aucune licence connue. Nombre : inconnu.
- Mode : en attente.

### Govern d'Andorra et cartographie andorrane

- Avis légal du Govern lu : reproduction et diffusion interdites sans accord écrit (`https://www.govern.ad/avis-legal`). Aucun jeu ouvert de refuges trouvé.
- Cartographie : `www.cartografia.ad` annonce le géoportail ancien hors service et renvoie vers `sig.govern.ad/IDE/` (page de téléchargement vide à la lecture, sans JavaScript). Le `robots.txt` de `www.cartografia.ad` exclut tous les robots : constaté après deux lectures (accueil et avis légal), dont rien d'autre n'est tiré. Licence des données : **non vérifiée**.
- Nombre : 28 refuges de montagne dont 21 non gardés selon une note statistique de 2025 (extrait).
- Contact : cartografia@govern.ad.
- Mode : **relier** ; **demander**.

### data.gv.at et Länder autrichiens

- Recherche sur data.gv.at (« Schutzhütten », « Alpenverein », « Berghütten », « Biwak », « Naturfreunde ») : aucun jeu de refuges.
- Tyrol : portail en CC BY 4.0, mention « Datenquelle: Land Tirol - data.tirol.gv.at », le Land demande à être informé des applications (lu : `https://www.tirol.gv.at/data/nutzungsbedingungen/`) ; aucun jeu de cabanes trouvé. Contact : opendata@tirol.gv.at.
- Carinthie : portail annoncé en CC BY 4.0 (extrait). Salzbourg, Vorarlberg, Styrie : aucun jeu de cabanes trouvé en recherche, portails **non explorés** un à un.
- Mode : en attente.

### Bavière (open data)

- Données géographiques en CC BY 4.0 ou CC BY-ND 4.0 selon le produit (extrait). Aucune classe « refuge » identifiée ; catalogue d'objets non lu.
- Mode : en attente.

### Naturfreunde

- Maisons et cabanes de l'association. Annuaires en PDF ou livre, aucune API ni licence trouvée (extraits). Pages **non lues**. Nombre : inconnu.
- Mode : **relier**.

### data.europa.eu

- Catalogue des portails publics ; la licence est celle de chaque jeu. Son `robots.txt` exclut `/api/hub/search/*` : six recherches ont été lancées sur cette API avant ce constat, et leurs résultats ne fondent aucune ligne de ce document. Consultation par le site, à la main.
- Mode : repérage seulement.

## Les trois premières à brancher

1. **BEV DLM « Bauten » (Autriche).** C'est la seule base officielle trouvée qui couvre tout un pays des Alpes de l'Est avec une classe « Schutzhütte ». Préalable : confirmation que le jeu est gratuit et en CC BY 4.0, puis comparaison d'un échantillon avec OpenStreetMap.
2. **CEEC (Catalogne).** Licence lue, API sans clé, coordonnées, catégorie qui inclut les refuges. Préalable : trier les auberges et les installations radiées.
3. **Aragón Open Data.** Jeu nommé pour les refuges, licence par défaut lue. Préalable : lire la fiche et ses champs, ce que nos lectures n'ont pas permis.

Aucune de ces trois ne dit si un refuge est ouvert. Pour l'Allemagne, la Slovénie et l'Andorre, aucune reprise institutionnelle n'est possible à ce jour : garder OpenStreetMap et refuges.info, et relier vers les clubs.

## Ce qui dépend de la personne

- Demander au BEV la confirmation de licence du DLM « Bauten ».
- Ouvrir la fiche Aragon dans un navigateur.
- Décider s'il faut préparer des demandes à PZS, DAV, ÖAV, FEEC, FAM et au Govern d'Andorra (dans `docs/demandes-autorisation.md`). Rien n'a été envoyé.
