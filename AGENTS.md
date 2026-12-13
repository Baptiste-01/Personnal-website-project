# AGENTS.md — Smik Party

## Doc par branche (style PR)
- Une fiche générale par branche (pas une par commit) dans `documentation/fr/` et `documentation/en/` :
  - FR : `documentation/fr/Branche_<nom-branche>_<YYYY-MM-DD>.md` (index : `documentation/fr/README.md`)
  - EN : `documentation/en/Branch_<nom-branche>_<YYYY-MM-DD>.md` (index : `documentation/en/README.md`)
- Mettre à jour/créer la fiche de la branche en cours ; sections : Titre, Métadonnées (Date, Auteur: `Antigravity & Baptiste-01`, Statut), Résumé PR / Objectif, Changements (fichiers modifiés), Vérifications (`tsc`, tests, build).

## Interdictions & Formats de fin de réponse
- Interdit : `git commit`, `git push`.
- Fin de chaque réponse :
  `Nom commit : "<type: description in english>"`
  `Tokens used : "<nombre>", pourcentage de la limite utilisé : "<pourcentage>"%`
- Sur demande explicite :
  - Compte-rendu : `Compte-rendu_<num>_yyyy-mm-jj`
  - Tâche : `Tache_<num>_yyyy-mm-dd`
  - Plan d'action : `PA-Tache-<num_ou_nom>-<nom_projet>`

## Frugalité
- Terminal : exclure `node_modules`, `.venv`, `.git`, `.next`, `dist`, `__pycache__` ; sorties courtes (`Select-Object -First 20`, flags silencieux).
- `read_file` : toujours cibler `StartLine` et `EndLine` sur les gros fichiers.
- Écrire/modifier directement (`write_file`, `edit_file`) ; pas de gros blocs répétés dans le chat : 3-5 puces + liens `file://`, zéro bavardage.
- Suggérer `/compact` en fin de sous-tâche complexe.