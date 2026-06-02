// Seed data for first-run / empty localStorage fallback
// Utiliser localDatabase.getTable() dans le code applicatif

import type { DataEmployee } from '@/types';

export const SEED_EMPLOYEES: DataEmployee[] = [
  { id: "1", name: "Ahmed Zerguine", email: "ahmed.zerguine@example.com", role: "Chef de service", status: "Actif", avatar: "https://placehold.co/100x100", salary: 120000, nss: "123456789012", hireDate: "01/03/2020", maritalStatus: 'Marié(e)', children: 2, first_name: "Ahmed", last_name: "Zerguine", position: "Chef de service", department: "Direction" },
  { id: "2", name: "Fatima Zohra", email: "fatima.zohra@example.com", role: "Comptable", status: "Actif", avatar: "https://placehold.co/100x100", salary: 95000, nss: "234567890123", hireDate: "15/07/2021", maritalStatus: 'Célibataire', children: 0, first_name: "Fatima", last_name: "Zohra", position: "Comptable", department: "Comptabilité" },
  { id: "3", name: "Karim Belkacem", email: "karim.belkacem@example.com", role: "Gestionnaire de Paie", status: "Actif", avatar: "https://placehold.co/100x100", salary: 80000, nss: "345678901234", hireDate: "01/11/2022", maritalStatus: 'Marié(e)', children: 1, first_name: "Karim", last_name: "Belkacem", position: "Gestionnaire de Paie", department: "RH" },
  { id: "4", name: "Amina Hadj", email: "amina.hadj@example.com", role: "Auditeur", status: "En congé", avatar: "https://placehold.co/100x100", salary: 110000, nss: "456789012345", hireDate: "01/02/2019", maritalStatus: 'Célibataire', children: 0, first_name: "Amina", last_name: "Hadj", position: "Auditeur", department: "Audit" },
  { id: "5", name: "Yacine Bouzid", email: "yacine.bouzid@example.com", role: "Développeur", status: "Ancien employé", avatar: "https://placehold.co/100x100", salary: 100000, nss: "567890123456", hireDate: "10/10/2023", maritalStatus: 'Marié(e)', children: 3, first_name: "Yacine", last_name: "Bouzid", position: "Développeur", department: "IT" },
];

export const SEED_INVOICES: import('@/types').DataInvoice[] = [];
