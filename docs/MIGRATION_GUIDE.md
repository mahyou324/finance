# Forsa Finance — Guide de migration

## Depuis un autre logiciel (Excel, Sage, EBP…)

### Format d'import supporté

| Donnée | Format | Colonnes attendues |
|--------|--------|-------------------|
| Employés | CSV/XLSX | `first_name`, `last_name`, `email`, `salary`, `nss`, `cin`, `hire_date`, `category`, `children` |
| Clients | CSV/XLSX | `name`, `email`, `phone`, `address`, `nif`, `rc` |
| Fournisseurs | CSV/XLSX | `name`, `email`, `phone`, `address`, `nif`, `rc` |
| Produits | CSV/XLSX | `name`, `sku`, `quantity`, `unit_price`, `cost_price`, `category`, `min_quantity` |
| Factures | CSV/XLSX | `number`, `client_name`, `date`, `totalHT`, `totalTTC`, `status` |
| Écritures comptables | CSV/XLSX | `account_code`, `label`, `debit`, `credit`, `date` |
| Plan comptable | CSV/XLSX | `code`, `name`, `type`, `nature` |
| Comptes bancaires | CSV/XLSX | `name`, `bank_name`, `account_number`, `rib`, `balance` |

### Procédure

1. **Exporter** depuis votre logiciel actuel en CSV ou XLSX
2. **Nettoyer** les colonnes pour correspondre aux noms ci-dessus
3. **Importer** dans Forsa Finance via l'interface dédiée :
   ```
   /ressources-humaines → Importer (employés)
   /clients → Importer
   /stock → Importer
   /comptabilite → Importer écritures
   ```
4. **Vérifier** les totaux (dashboard, rapports)
5. **Paramétrer** la TVA, l'IRG et les échéances fiscales dans `/fiscalite`

### Migration manuelle (SQLite)

Pour les utilisateurs du backend SQLite :

```bash
# Exporter depuis l'ancien système au format JSON
# Puis POST /api/restore avec le payload { "tables": { "employes": [...], ... } }
```

Ou directement dans la base SQLite :
```bash
# Forsa crée automatiquement les tables au démarrage
# Placer votre fichier .db dans backend/data/forsa.db
```

### Sauvegarde avant migration

```bash
# Via API
curl -o backup.json http://localhost:9003/api/backup

# Via interface
/parametres → Sauvegarde → Exporter
```

## Remarques importantes

- **Sécurité** : les mots de passe sont hashés (SHA-256 + sel). Pas de migration directe depuis un autre hash.
- **Fiscalité algérienne** : les taux TVA (19%/9%), IRG (barème 2024) et CNAS (9%/25%) sont préconfigurés.
- **localStorage vs SQLite** : les données navigateur restent dans le localStorage ; le backend SQLite est indépendant. Utiliser le sync engine pour les réconcilier.
