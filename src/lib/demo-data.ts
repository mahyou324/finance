'use client';

import { localDatabase } from './database';

const EMPLOYEES = [
  { id: 'demo-emp-001', employee_number: 'EMP001', first_name: 'Ahmed', last_name: 'Benali', email: 'ahmed.benali@entreprise.dz', phone: '0550 11 22 33', address: 'Cité des Palmiers, Hydra, Alger', birth_date: '1985-03-15T00:00:00.000Z', hire_date: '2020-01-15T00:00:00.000Z', position: 'Développeur Full Stack', department: 'IT', salary: 120000, salary_type: 'monthly', nss: '198503151234567', marital_status: 'married', children_count: 2, bank_account: 'CPA 001 12345 6789012 34', status: 'active', company_id: 'default-company' },
  { id: 'demo-emp-002', employee_number: 'EMP002', first_name: 'Fatima', last_name: 'Khelifi', email: 'fatima.khelifi@entreprise.dz', phone: '0551 33 44 55', address: 'Rue Didouche Mourad, Alger Centre', birth_date: '1990-07-22T00:00:00.000Z', hire_date: '2021-03-01T00:00:00.000Z', position: 'Comptable Senior', department: 'Finance', salary: 95000, salary_type: 'monthly', nss: '199007221234568', marital_status: 'married', children_count: 1, bank_account: 'BNA 002 23456 7890123 45', status: 'active', company_id: 'default-company' },
  { id: 'demo-emp-003', employee_number: 'EMP003', first_name: 'Mohamed', last_name: 'Saidi', email: 'mohamed.saidi@entreprise.dz', phone: '0552 44 55 66', address: 'Lotissement Belvédère, Kouba, Alger', birth_date: '1992-11-08T00:00:00.000Z', hire_date: '2022-06-15T00:00:00.000Z', position: 'Commercial', department: 'Ventes', salary: 70000, salary_type: 'monthly', nss: '199211081234569', marital_status: 'single', children_count: 0, bank_account: 'BADR 003 34567 8901234 56', status: 'active', company_id: 'default-company' },
  { id: 'demo-emp-004', employee_number: 'EMP004', first_name: 'Amina', last_name: 'Boudiaf', email: 'amina.boudiaf@entreprise.dz', phone: '0553 55 66 77', address: 'Cité 5 Juillet, Bab Ezzouar, Alger', birth_date: '1995-05-30T00:00:00.000Z', hire_date: '2023-01-10T00:00:00.000Z', position: 'Chargée RH', department: 'Administration', salary: 55000, salary_type: 'monthly', nss: '199505301234560', marital_status: 'single', children_count: 0, bank_account: 'CPA 004 45678 9012345 67', status: 'active', company_id: 'default-company' },
  { id: 'demo-emp-005', employee_number: 'EMP005', first_name: 'Karim', last_name: 'Meziane', email: 'karim.meziane@entreprise.dz', phone: '0554 66 77 88', address: 'Rue des Frères Arbaoui, Bordj El Kiffan', birth_date: '1988-09-14T00:00:00.000Z', hire_date: '2019-09-01T00:00:00.000Z', position: 'Technicien Support', department: 'Maintenance', salary: 48000, salary_type: 'monthly', nss: '198809141234561', marital_status: 'married', children_count: 3, bank_account: 'BNA 005 56789 0123456 78', status: 'active', company_id: 'default-company' },
];

const CLIENTS = [
  { id: 'demo-cli-001', name: 'SARL Nord Africaine Services', email: 'contact@nordafricaine.dz', phone: '021 45 67 89', address: 'Cité des Oliviers, Blida', nif: '199712345678901', nis: '123456789012345', rc: 'B1234567890', art: '9012345678', contact_person: 'M. Hakim Benali', payment_terms: 30, credit_limit: 500000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-002', name: 'ETS Hamouda Frères et Fils', email: 'info@hamouda-freres.dz', phone: '0560 98 76 54', address: 'Rue Didouche Mourad, Alger Centre', nif: '199812345678902', nis: '234567890123456', rc: 'A0987654321', art: '8123456790', contact_person: 'M. Slimane Hamouda', payment_terms: 45, credit_limit: 350000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-003', name: 'SPA Construction Bâtiment', email: 'compta@constru-bat.dz', phone: '023 67 89 01', address: 'Zone Industrielle Oued Smar, Alger', nif: '199612345678903', nis: '345678901234567', rc: 'B2345678901', art: '7234567890', contact_person: 'M. Rachid Toumi', payment_terms: 60, credit_limit: 800000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-004', name: 'EURL Pharma Santé DZ', email: 'pharma@santedz.dz', phone: '025 78 90 12', address: 'Cité Ibn Rochd, Oran', nif: '200012345678904', nis: '456789012345678', rc: 'C3456789012', art: '6345678901', contact_person: 'Mme Dalia Mansouri', payment_terms: 30, credit_limit: 600000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-005', name: 'SARL Agro Alimentaire DZ', email: 'direction@agro-dz.dz', phone: '027 89 01 23', address: 'Route de Baraki, Eucalyptus, Alger', nif: '200112345678905', nis: '567890123456789', rc: 'D4567890123', art: '5456789012', contact_person: 'M. Farid Bensalem', payment_terms: 30, credit_limit: 450000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-006', name: 'ETS Transport Logistique', email: 'fret@transport-log.dz', phone: '029 01 23 45', address: 'Zone Portuaire, Alger Centre', nif: '200212345678906', nis: '678901234567890', rc: 'E5678901234', art: '4567890123', contact_person: 'M. Kamel Merabet', payment_terms: 45, credit_limit: 700000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-007', name: 'SPA Hôtellerie Méditerranée', email: 'reservation@hotel-med.dz', phone: '031 23 45 67', address: 'Boulevard Front de Mer, Annaba', nif: '200312345678907', nis: '789012345678901', rc: 'F6789012345', art: '3678901234', contact_person: 'Mme Nadia Hamdi', payment_terms: 15, credit_limit: 300000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-008', name: 'EURL Informatique Solutions', email: 'info@informatique-sol.dz', phone: '033 45 67 89', address: 'Parc Technologique, Sidi Abdellah, Alger', nif: '200412345678908', nis: '890123456789012', rc: 'G7890123456', art: '2789012345', contact_person: 'M. Yacine Ait', payment_terms: 30, credit_limit: 400000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-009', name: 'SARL Énergies Renouvelables DZ', email: 'contact@energie-renouvelable.dz', phone: '035 67 89 01', address: 'RN 24, Boumerdès', nif: '200512345678909', nis: '901234567890123', rc: 'H8901234567', art: '1890123456', contact_person: 'M. Lamine Ouali', payment_terms: 60, credit_limit: 1000000, status: 'active', company_id: 'default-company' },
  { id: 'demo-cli-010', name: 'Cabinet Fiduciaire Compta DZ', email: 'cabinet@fiducompta.dz', phone: '037 89 01 23', address: 'Rue Khemisti, Hydra, Alger', nif: '200612345678900', nis: '012345678901234', rc: 'I9012345678', art: '0901234567', contact_person: 'Mme Samira Boukraa', payment_terms: 30, credit_limit: 250000, status: 'active', company_id: 'default-company' },
];

const SUPPLIERS = [
  { id: 'demo-supp-001', name: 'Sarl Informatique DZ', email: 'contact@informatique-dz.dz', phone: '021 45 67 89', address: 'Zone Industrielle Oued Smar, Alger', nif: '199612345678904', rc: 'B9876543210', contact_person: 'M. Rachid', payment_terms: 30, status: 'active', company_id: 'default-company' },
  { id: 'demo-supp-002', name: 'EURL Fourniture Bureau', email: 'info@fourbureau.dz', phone: '023 78 90 12', address: 'Rue Ben M_hidi, Bab Ezzouar', nif: '199512345678905', rc: 'A1234509876', contact_person: 'Mme Salima', payment_terms: 45, status: 'active', company_id: 'default-company' },
  { id: 'demo-supp-003', name: 'SPA Services Généraux Algérie', email: 'contact@servicesgen-algerie.dz', phone: '025 34 56 78', address: 'Cité 5 Juillet, Blida', nif: '199412345678906', rc: 'B1122334455', contact_person: 'M. Kamel', payment_terms: 60, status: 'active', company_id: 'default-company' },
];

const PRODUCTS = [
  { id: 'demo-prod-001', name: 'Service Conseil ERP', sku: 'SRV-CNS-001', price: 120000, quantity: 10, unit: 'forfait', category: 'Service', description: 'Accompagnement déploiement ERP', tvaRate: 19, min_stock_level: 1, max_stock_level: 20, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-002', name: 'Licence Forsa Finance Annuelle', sku: 'LIC-FRS-002', price: 45000, quantity: 25, unit: 'an', category: 'Licence', description: 'Abonnement annuel Forsa Finance', tvaRate: 19, min_stock_level: 1, max_stock_level: 50, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-003', name: 'Mission Audit Comptable', sku: 'SRV-AUD-003', price: 80000, quantity: 5, unit: 'mission', category: 'Service', description: 'Audit de conformité fiscale et comptable', tvaRate: 19, min_stock_level: 1, max_stock_level: 10, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-004', name: 'Formation Paie Algérienne', sku: 'FRM-PAI-004', price: 25000, quantity: 15, unit: 'session', category: 'Formation', description: 'Formation complète paie algérienne', tvaRate: 9, min_stock_level: 1, max_stock_level: 30, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-005', name: 'Support Technique Mensuel', sku: 'SRV-SUP-005', price: 15000, quantity: 35, unit: 'mois', category: 'Service', description: 'Support technique mensuel', tvaRate: 19, min_stock_level: 1, max_stock_level: 50, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-006', name: 'Pack Fiscalité G50/TAP/IBS', sku: 'SRV-FIS-006', price: 95000, quantity: 8, unit: 'forfait', category: 'Service', description: 'Déclarations G50 TAP IBS', tvaRate: 19, min_stock_level: 1, max_stock_level: 15, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-007', name: 'Contrat Maintenance Réseau', sku: 'SRV-MTN-007', price: 35000, quantity: 12, unit: 'mois', category: 'Maintenance', description: 'Maintenance réseau mensuelle', tvaRate: 19, min_stock_level: 1, max_stock_level: 20, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-008', name: 'Développement Spécifique Sur Mesure', sku: 'SRV-DEV-008', price: 200000, quantity: 3, unit: 'projet', category: 'Service', description: 'Développement sur mesure', tvaRate: 19, min_stock_level: 1, max_stock_level: 5, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-009', name: 'Pack Dématérialisation Documents', sku: 'SRV-DMT-009', price: 65000, quantity: 7, unit: 'forfait', category: 'Service', description: 'Solution dématérialisation GED', tvaRate: 19, min_stock_level: 1, max_stock_level: 15, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-010', name: 'Formation Excel Comptable', sku: 'FRM-EXC-010', price: 18000, quantity: 20, unit: 'session', category: 'Formation', description: 'Formation Excel pour comptables', tvaRate: 9, min_stock_level: 1, max_stock_level: 40, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-011', name: 'Audit Sécurité SI', sku: 'SRV-SEC-011', price: 150000, quantity: 4, unit: 'mission', category: 'Service', description: 'Audit de sécurité des systèmes', tvaRate: 19, min_stock_level: 1, max_stock_level: 8, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-012', name: 'Licence Module Paie DZ', sku: 'LIC-PAI-012', price: 35000, quantity: 18, unit: 'an', category: 'Licence', description: 'Module paie algérienne', tvaRate: 19, min_stock_level: 1, max_stock_level: 30, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-013', name: 'Pack GED Archivage', sku: 'SRV-GED-013', price: 75000, quantity: 6, unit: 'forfait', category: 'Service', description: 'Solution archivage documents', tvaRate: 19, min_stock_level: 1, max_stock_level: 12, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-014', name: 'Formation Gestion de Paie', sku: 'FRM-GDP-014', price: 22000, quantity: 12, unit: 'session', category: 'Formation', description: 'Formation gestion complète de la paie', tvaRate: 9, min_stock_level: 1, max_stock_level: 25, status: 'active', company_id: 'default-company' },
  { id: 'demo-prod-015', name: 'Hébergement Cloud Sécurisé', sku: 'SRV-CLD-015', price: 28000, quantity: 30, unit: 'mois', category: 'Service', description: 'Hébergement cloud avec backup', tvaRate: 19, min_stock_level: 1, max_stock_level: 50, status: 'active', company_id: 'default-company' },
];

const INVOICES = [
  { id: 'demo-inv-001', number: 'F-2025-001', client_id: 'demo-cli-001', clientName: 'SARL Nord Africaine Services', issueDate: '2025-10-01T00:00:00.000Z', dueDate: '2025-10-31T00:00:00.000Z', totalHT: 120000, totalTTC: 142800, totalTVA: 22800, status: 'Payée', notes: 'Conseil ERP octobre 2025' },
  { id: 'demo-inv-002', number: 'F-2025-002', client_id: 'demo-cli-002', clientName: 'ETS Hamouda Frères et Fils', issueDate: '2025-10-15T00:00:00.000Z', dueDate: '2025-11-15T00:00:00.000Z', totalHT: 45000, totalTTC: 53550, totalTVA: 8550, status: 'Payée', notes: 'Licence annuelle Forsa Finance' },
  { id: 'demo-inv-003', number: 'F-2025-003', client_id: 'demo-cli-003', clientName: 'SPA Construction Bâtiment', issueDate: '2025-11-01T00:00:00.000Z', dueDate: '2025-12-01T00:00:00.000Z', totalHT: 95000, totalTTC: 113050, totalTVA: 18050, status: 'Payée', notes: 'Pack Fiscalité G50' },
  { id: 'demo-inv-004', number: 'F-2025-004', client_id: 'demo-cli-004', clientName: 'EURL Pharma Santé DZ', issueDate: '2025-11-15T00:00:00.000Z', dueDate: '2025-12-15T00:00:00.000Z', totalHT: 25000, totalTTC: 27250, totalTVA: 2250, status: 'En retard', notes: 'Formation Paie (taux 9%)' },
  { id: 'demo-inv-005', number: 'F-2025-005', client_id: 'demo-cli-002', clientName: 'ETS Hamouda Frères et Fils', issueDate: '2025-12-01T00:00:00.000Z', dueDate: '2025-12-31T00:00:00.000Z', totalHT: 80000, totalTTC: 95200, totalTVA: 15200, status: 'Payée', notes: 'Audit comptable annuel' },
  { id: 'demo-inv-006', number: 'F-2025-006', client_id: 'demo-cli-005', clientName: 'SARL Agro Alimentaire DZ', issueDate: '2025-12-15T00:00:00.000Z', dueDate: '2026-01-15T00:00:00.000Z', totalHT: 35000, totalTTC: 41650, totalTVA: 6650, status: 'En attente', notes: 'Maintenance réseau décembre' },
  { id: 'demo-inv-007', number: 'F-2025-007', client_id: 'demo-cli-006', clientName: 'ETS Transport Logistique', issueDate: '2026-01-02T00:00:00.000Z', dueDate: '2026-02-02T00:00:00.000Z', totalHT: 15000, totalTTC: 17850, totalTVA: 2850, status: 'En attente', notes: 'Support technique mensuel' },
  { id: 'demo-inv-008', number: 'F-2025-008', client_id: 'demo-cli-002', clientName: 'ETS Hamouda Frères et Fils', issueDate: '2026-01-10T00:00:00.000Z', dueDate: '2026-02-10T00:00:00.000Z', totalHT: 200000, totalTTC: 238000, totalTVA: 38000, status: 'Payée', notes: 'Développement spécifique ERP' },
  { id: 'demo-inv-009', number: 'F-2026-001', client_id: 'demo-cli-007', clientName: 'SPA Hôtellerie Méditerranée', issueDate: '2026-01-20T00:00:00.000Z', dueDate: '2026-02-04T00:00:00.000Z', totalHT: 75000, totalTTC: 89250, totalTVA: 14250, status: 'En retard', notes: 'Pack dématérialisation' },
  { id: 'demo-inv-010', number: 'F-2026-002', client_id: 'demo-cli-008', clientName: 'EURL Informatique Solutions', issueDate: '2026-02-01T00:00:00.000Z', dueDate: '2026-03-01T00:00:00.000Z', totalHT: 45000, totalTTC: 53550, totalTVA: 8550, status: 'Brouillon', notes: 'Licence module paie' },
  { id: 'demo-inv-011', number: 'F-2026-003', client_id: 'demo-cli-009', clientName: 'SARL Énergies Renouvelables DZ', issueDate: '2026-02-15T00:00:00.000Z', dueDate: '2026-03-15T00:00:00.000Z', totalHT: 150000, totalTTC: 178500, totalTVA: 28500, status: 'En attente', notes: 'Audit sécurité SI' },
  { id: 'demo-inv-012', number: 'F-2026-004', client_id: 'demo-cli-001', clientName: 'SARL Nord Africaine Services', issueDate: '2026-03-01T00:00:00.000Z', dueDate: '2026-03-31T00:00:00.000Z', totalHT: 65000, totalTTC: 77350, totalTVA: 12350, status: 'Brouillon', notes: 'Pack GED archivage' },
];

const JOURNAL_ENTRIES = [
  { id: 'demo-journ-001', entry_number: 'J-2025-001', date: '2025-10-01T00:00:00.000Z', label: 'Vente Conseil ERP oct 2025', type: 'vente', reference: 'demo-inv-001', lines: [{ account_code: '411', label: 'Client Nord Africaine Services', debit: 142800, credit: 0 }, { account_code: '70', label: 'Ventes prestations', debit: 0, credit: 120000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 22800 }] },
  { id: 'demo-journ-002', entry_number: 'J-2025-002', date: '2025-10-31T00:00:00.000Z', label: 'Encaissement client Nord Africaine', type: 'banque', reference: 'demo-inv-001', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 142800, credit: 0 }, { account_code: '411', label: 'Client Nord Africaine', debit: 0, credit: 142800 }] },
  { id: 'demo-journ-003', entry_number: 'J-2025-003', date: '2025-11-01T00:00:00.000Z', label: 'Vente Licence et Formation nov 2025', type: 'vente', reference: 'demo-inv-003', lines: [{ account_code: '411', label: 'Client Construction Bâtiment', debit: 113050, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 95000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 18050 }] },
  { id: 'demo-journ-004', entry_number: 'J-2025-004', date: '2025-11-15T00:00:00.000Z', label: 'Vente Formation Paie nov 2025', type: 'vente', reference: 'demo-inv-004', lines: [{ account_code: '411', label: 'Client Pharma Santé', debit: 27250, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 25000 }, { account_code: '442', label: 'TVA collectée 9%', debit: 0, credit: 2250 }] },
  { id: 'demo-journ-005', entry_number: 'J-2025-005', date: '2025-11-30T00:00:00.000Z', label: 'Paie novembre 2025', type: 'paie', reference: 'paie-2025-11', lines: [{ account_code: '64', label: 'Salaires bruts', debit: 388000, credit: 0 }, { account_code: '421', label: 'Personnel - salaires nets', debit: 0, credit: 310400 }, { account_code: '431', label: 'CNAS part salariale 9%', debit: 0, credit: 34920 }, { account_code: '443', label: 'IRG retenue à la source', debit: 0, credit: 42680 }] },
  { id: 'demo-journ-006', entry_number: 'J-2025-006', date: '2025-12-01T00:00:00.000Z', label: 'Vente Audit et Maintenance déc 2025', type: 'vente', reference: 'demo-inv-005', lines: [{ account_code: '411', label: 'Client Hamouda Frères', debit: 95200, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 80000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 15200 }] },
  { id: 'demo-journ-007', entry_number: 'J-2025-007', date: '2025-12-15T00:00:00.000Z', label: 'Vente Maintenance déc 2025', type: 'vente', reference: 'demo-inv-006', lines: [{ account_code: '411', label: 'Client Agro Alimentaire', debit: 41650, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 35000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 6650 }] },
  { id: 'demo-journ-008', entry_number: 'J-2025-008', date: '2025-12-20T00:00:00.000Z', label: 'Encaissement Hamouda Frères', type: 'banque', reference: 'demo-inv-005', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 95200, credit: 0 }, { account_code: '411', label: 'Client Hamouda Frères', debit: 0, credit: 95200 }] },
  { id: 'demo-journ-009', entry_number: 'J-2025-009', date: '2025-12-31T00:00:00.000Z', label: 'Paie décembre 2025', type: 'paie', reference: 'paie-2025-12', lines: [{ account_code: '64', label: 'Salaires bruts', debit: 388000, credit: 0 }, { account_code: '421', label: 'Personnel - salaires nets', debit: 0, credit: 310400 }, { account_code: '431', label: 'CNAS part salariale 9%', debit: 0, credit: 34920 }, { account_code: '443', label: 'IRG retenue à la source', debit: 0, credit: 42680 }] },
  { id: 'demo-journ-010', entry_number: 'J-2026-001', date: '2026-01-10T00:00:00.000Z', label: 'Vente Développement jan 2026', type: 'vente', reference: 'demo-inv-008', lines: [{ account_code: '411', label: 'Client Hamouda Frères', debit: 238000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 200000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 38000 }] },
  { id: 'demo-journ-011', entry_number: 'J-2026-002', date: '2026-01-20T00:00:00.000Z', label: 'Vente Pack GED jan 2026', type: 'vente', reference: 'demo-inv-009', lines: [{ account_code: '411', label: 'Client Hôtellerie Méditerranée', debit: 89250, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 75000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 14250 }] },
  { id: 'demo-journ-012', entry_number: 'J-2026-003', date: '2026-01-25T00:00:00.000Z', label: 'Encaissement développement Hamouda', type: 'banque', reference: 'demo-inv-008', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 238000, credit: 0 }, { account_code: '411', label: 'Client Hamouda Frères', debit: 0, credit: 238000 }] },
  { id: 'demo-journ-013', entry_number: 'J-2026-004', date: '2026-01-31T00:00:00.000Z', label: 'Paie janvier 2026', type: 'paie', reference: 'paie-2026-01', lines: [{ account_code: '64', label: 'Salaires bruts', debit: 388000, credit: 0 }, { account_code: '421', label: 'Personnel - salaires nets', debit: 0, credit: 310400 }, { account_code: '431', label: 'CNAS part salariale 9%', debit: 0, credit: 34920 }, { account_code: '443', label: 'IRG retenue à la source', debit: 0, credit: 42680 }] },
  { id: 'demo-journ-014', entry_number: 'J-2026-005', date: '2026-02-01T00:00:00.000Z', label: 'Vente Licence Paie fév 2026', type: 'vente', reference: 'demo-inv-010', lines: [{ account_code: '411', label: 'Client Informatique Solutions', debit: 53550, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 45000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 8550 }] },
  { id: 'demo-journ-015', entry_number: 'J-2026-006', date: '2026-02-15T00:00:00.000Z', label: 'Vente Audit Sécurité fév 2026', type: 'vente', reference: 'demo-inv-011', lines: [{ account_code: '411', label: 'Client Énergies Renouvelables', debit: 178500, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 150000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 28500 }] },
  { id: 'demo-journ-016', entry_number: 'J-2026-007', date: '2026-02-28T00:00:00.000Z', label: 'Paie février 2026', type: 'paie', reference: 'paie-2026-02', lines: [{ account_code: '64', label: 'Salaires bruts', debit: 388000, credit: 0 }, { account_code: '421', label: 'Personnel - salaires nets', debit: 0, credit: 310400 }, { account_code: '431', label: 'CNAS part salariale 9%', debit: 0, credit: 34920 }, { account_code: '443', label: 'IRG retenue à la source', debit: 0, credit: 42680 }] },
];

const STOCK_MOVEMENTS = [
  { id: 'demo-mov-001', product_id: 'demo-prod-001', movement_type: 'in', quantity: 10, unit_price: 120000, reference: 'CMD-INIT-001', notes: 'Approvisionnement initial conseil ERP', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-01T00:00:00.000Z' },
  { id: 'demo-mov-002', product_id: 'demo-prod-002', movement_type: 'in', quantity: 25, unit_price: 45000, reference: 'CMD-INIT-002', notes: 'Approvisionnement initial licences', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-05T00:00:00.000Z' },
  { id: 'demo-mov-003', product_id: 'demo-prod-003', movement_type: 'in', quantity: 5, unit_price: 80000, reference: 'CMD-INIT-003', notes: 'Approvisionnement initial missions audit', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-10T00:00:00.000Z' },
  { id: 'demo-mov-004', product_id: 'demo-prod-004', movement_type: 'in', quantity: 15, unit_price: 25000, reference: 'CMD-INIT-004', notes: 'Sessions formation paie', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-15T00:00:00.000Z' },
  { id: 'demo-mov-005', product_id: 'demo-prod-005', movement_type: 'in', quantity: 35, unit_price: 15000, reference: 'CMD-INIT-005', notes: 'Abonnements support technique', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-20T00:00:00.000Z' },
  { id: 'demo-mov-006', product_id: 'demo-prod-006', movement_type: 'in', quantity: 8, unit_price: 95000, reference: 'CMD-INIT-006', notes: 'Forfaits fiscalité', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-25T00:00:00.000Z' },
  { id: 'demo-mov-007', product_id: 'demo-prod-009', movement_type: 'in', quantity: 7, unit_price: 65000, reference: 'CMD-INIT-007', notes: 'Packs dématérialisation', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-01T00:00:00.000Z' },
  { id: 'demo-mov-008', product_id: 'demo-prod-012', movement_type: 'in', quantity: 18, unit_price: 35000, reference: 'CMD-INIT-008', notes: 'Licences module paie', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-05T00:00:00.000Z' },
  { id: 'demo-mov-009', product_id: 'demo-prod-015', movement_type: 'in', quantity: 30, unit_price: 28000, reference: 'CMD-INIT-009', notes: 'Abonnements hébergement cloud', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-10T00:00:00.000Z' },
  { id: 'demo-mov-010', product_id: 'demo-prod-001', movement_type: 'out', quantity: 1, unit_price: 120000, reference: 'demo-inv-001', notes: 'Conseil ERP oct 2025', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-01T00:00:00.000Z' },
  { id: 'demo-mov-011', product_id: 'demo-prod-002', movement_type: 'out', quantity: 1, unit_price: 45000, reference: 'demo-inv-002', notes: 'Licence annuelle Hamouda', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-15T00:00:00.000Z' },
  { id: 'demo-mov-012', product_id: 'demo-prod-006', movement_type: 'out', quantity: 1, unit_price: 95000, reference: 'demo-inv-003', notes: 'Pack fiscalité Construction', user_id: 'admin', company_id: 'default-company', created_at: '2025-11-01T00:00:00.000Z' },
  { id: 'demo-mov-013', product_id: 'demo-prod-004', movement_type: 'out', quantity: 1, unit_price: 25000, reference: 'demo-inv-004', notes: 'Formation paie Pharma', user_id: 'admin', company_id: 'default-company', created_at: '2025-11-15T00:00:00.000Z' },
  { id: 'demo-mov-014', product_id: 'demo-prod-003', movement_type: 'out', quantity: 1, unit_price: 80000, reference: 'demo-inv-005', notes: 'Audit comptable Hamouda', user_id: 'admin', company_id: 'default-company', created_at: '2025-12-01T00:00:00.000Z' },
  { id: 'demo-mov-015', product_id: 'demo-prod-007', movement_type: 'out', quantity: 1, unit_price: 35000, reference: 'demo-inv-006', notes: 'Maintenance réseau déc', user_id: 'admin', company_id: 'default-company', created_at: '2025-12-15T00:00:00.000Z' },
  { id: 'demo-mov-016', product_id: 'demo-prod-005', movement_type: 'out', quantity: 1, unit_price: 15000, reference: 'demo-inv-007', notes: 'Support technique janvier', user_id: 'admin', company_id: 'default-company', created_at: '2026-01-02T00:00:00.000Z' },
  { id: 'demo-mov-017', product_id: 'demo-prod-008', movement_type: 'out', quantity: 1, unit_price: 200000, reference: 'demo-inv-008', notes: 'Développement spécifique', user_id: 'admin', company_id: 'default-company', created_at: '2026-01-10T00:00:00.000Z' },
  { id: 'demo-mov-018', product_id: 'demo-prod-009', movement_type: 'out', quantity: 1, unit_price: 65000, reference: 'demo-inv-009', notes: 'Pack GED hôtellerie', user_id: 'admin', company_id: 'default-company', created_at: '2026-01-20T00:00:00.000Z' },
];

const CRM_LEADS = [
  { id: 'demo-lead-001', name: 'SPA Building Services', email: 'contact@buildingservices.dz', phone: '0551 11 22 33', status: 'new', source: 'site_web', notes: 'Intéressé par pack fiscalité', created_at: '2026-01-10T00:00:00.000Z' },
  { id: 'demo-lead-002', name: 'EURL Pharma Med', email: 'info@pharmamed.dz', phone: '0552 22 33 44', status: 'contacted', source: 'recommendation', notes: 'Recommandé par client Nord Africaine', created_at: '2026-01-15T00:00:00.000Z' },
  { id: 'demo-lead-003', name: 'SARL Tech Solutions', email: 'ceo@techsolutions.dz', phone: '0553 33 44 55', status: 'qualified', source: 'salon', notes: 'Rencontré au salon Digital 2026', created_at: '2026-01-25T00:00:00.000Z' },
  { id: 'demo-lead-004', name: 'Mme Fatima Zohra Mansouri', email: 'fz.mansouri@email.dz', phone: '0554 44 55 66', status: 'new', source: 'reseau', notes: 'Auto-entrepreneur besoin compta', created_at: '2026-02-01T00:00:00.000Z' },
  { id: 'demo-lead-005', name: 'SPA Agro DZ', email: 'contact@agrodz.dz', phone: '0555 55 66 77', status: 'negotiation', source: 'site_web', notes: 'Négociation en cours déploiement ERP complet', created_at: '2026-02-05T00:00:00.000Z' },
  { id: 'demo-lead-006', name: 'Liban Store EURL', email: 'contact@libanstore.dz', phone: '0556 66 77 88', status: 'new', source: 'site_web', notes: 'Boutique en ligne cherche solution compta', created_at: '2026-02-10T00:00:00.000Z' },
  { id: 'demo-lead-007', name: 'SPA Métallurgie Est', email: 'info@metallurgie-est.dz', phone: '0557 77 88 99', status: 'contacted', source: 'salon', notes: 'Salon de l_industrie 2026', created_at: '2026-02-20T00:00:00.000Z' },
];

export function hasDemoData(): boolean {
  return localDatabase.getTable('demo_loaded').length > 0;
}

export function loadDemoData(): void {
  const db = localDatabase;

  const tables = ['employees', 'clients', 'suppliers', 'products', 'invoices', 'journal_entries', 'stock_movements', 'crm_leads', 'accounts', 'demo_loaded'];
  tables.forEach(t => db.setTable(t, []));

  const accounts = [
    { id: 'demo-acct-101', code: '101', name: 'Capital social', type: 'capitaux' },
    { id: 'demo-acct-401', code: '401', name: 'Fournisseurs', type: 'tiers' },
    { id: 'demo-acct-411', code: '411', name: 'Clients', type: 'tiers' },
    { id: 'demo-acct-421', code: '421', name: 'Personnel - Rémunérations dues', type: 'tiers' },
    { id: 'demo-acct-431', code: '431', name: 'Sécurité sociale', type: 'tiers' },
    { id: 'demo-acct-442', code: '442', name: 'Etat - TVA collectée', type: 'tiers' },
    { id: 'demo-acct-443', code: '443', name: 'Etat - IRG', type: 'tiers' },
    { id: 'demo-acct-446', code: '446', name: 'Etat - TVA déductible', type: 'tiers' },
    { id: 'demo-acct-512', code: '512', name: 'Banque', type: 'tresorerie' },
    { id: 'demo-acct-53', code: '53', name: 'Caisse', type: 'tresorerie' },
    { id: 'demo-acct-60', code: '60', name: 'Achats', type: 'charges' },
    { id: 'demo-acct-64', code: '64', name: 'Charges de personnel', type: 'charges' },
    { id: 'demo-acct-70', code: '70', name: 'Ventes de services', type: 'produits' },
    { id: 'demo-acct-701', code: '701', name: 'Ventes de marchandises', type: 'produits' },
    { id: 'demo-acct-631', code: '631', name: 'Impôts et taxes', type: 'charges' },
  ];
  accounts.forEach(a => db.insert('accounts', a));

  [...EMPLOYEES, ...CLIENTS, ...SUPPLIERS].forEach(r => {
    const table = r.id.startsWith('demo-emp') ? 'employees' : r.id.startsWith('demo-cli') ? 'clients' : 'suppliers';
    db.insert(table, r);
  });

  PRODUCTS.forEach(p => db.insert('products', p));
  INVOICES.forEach(inv => db.insert('invoices', inv));
  JOURNAL_ENTRIES.forEach(j => db.insert('journal_entries', j));
  STOCK_MOVEMENTS.forEach(m => db.insert('stock_movements', m));
  CRM_LEADS.forEach(l => db.insert('crm_leads', l));

  db.setTable('demo_loaded', [{ id: 'demo-loaded', loaded_at: new Date().toISOString(), version: '3.0' }]);

  window.dispatchEvent(new CustomEvent('forsa-db-changed'));
}
