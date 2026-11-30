# 0005 : Configurations immuables et photographie des entrées

**Contexte.** L'administration modifie les règles sans développeur, et toute affectation doit pouvoir
être rejouée à l'identique.

**Décision.** Une configuration n'a pas de route de modification : on crée une nouvelle version. Les
bornes des critères y sont copiées à la création. Chaque simulation stocke une photographie complète de
ses entrées (`inputSnapshot` : valeurs des étudiants, vœux, places et seuils). `POST
/simulations/{id}/replay` relance le moteur sur cette photographie et répond `identical`.

**Alternatives.** Configurations modifiables avec historique : plus complexe, et une simulation
pourrait pointer vers une version différente de celle qui l'a produite.

**Conséquences.** Rejeu exact même après regénération de la cohorte ou modification d'un critère.
Stockage plus important (environ 330 ko de JSON, 170 ko compressés par PostgreSQL, par simulation de 1000 étudiants), acceptable. Les critères
sont ajoutés sans code : clé et bornes en base, valeurs dans `Student.attributes`.
