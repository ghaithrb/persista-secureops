import { Routes } from '@angular/router';
import { adminGuard, authenticatedGuard } from './guards/auth.guard';
import { DashboardPage } from '../pages/dashboard/dashboard.page';
import { DataPage } from '../pages/data/data.page';
import { LoginPage } from '../pages/auth/login.page';
import { AppShellLayout } from '../layouts/app-shell/app-shell.layout';

const inventoryFields = [
  { name: 'name', label: 'Nom', required: true },
  { name: 'hostname', label: 'Nom d’hôte', required: true },
  { name: 'ip_address', label: 'Adresse IP' },
  { name: 'environment', label: 'Environnement', required: true },
  { name: 'description', label: 'Description' },
  { name: 'is_active', label: 'Actif', options: ['true', 'false'] },
];

const serviceFields = [
  { name: 'host_id', label: 'ID de l’hôte', type: 'number', required: true },
  { name: 'name', label: 'Nom du service', required: true },
  { name: 'service_type', label: 'Type', options: ['HTTP', 'TCP'], required: true },
  { name: 'target', label: 'Cible autorisée', required: true },
  { name: 'port', label: 'Port TCP', type: 'number' },
  { name: 'check_interval_seconds', label: 'Fréquence (secondes)', type: 'number', required: true },
  { name: 'is_active', label: 'Actif', options: ['true', 'false'] },
];

export const routes: Routes = [
  { path: 'login', component: LoginPage },
  {
    path: '',
    component: AppShellLayout,
    canActivate: [authenticatedGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardPage },
      {
        path: 'hosts',
        component: DataPage,
        data: {
          title: 'Hôtes',
          description: 'Inventaire des machines supervisées.',
          endpoint: '/hosts',
          kind: 'hosts',
          fields: inventoryFields,
        },
      },
      {
        path: 'services',
        component: DataPage,
        data: {
          title: 'Services',
          description: 'Sondes HTTP/TCP et fréquence de vérification.',
          endpoint: '/services',
          kind: 'services',
          fields: serviceFields,
        },
      },
      {
        path: 'metrics',
        component: DataPage,
        data: {
          title: 'Métriques',
          description: 'Historique des échantillons de ressources des hôtes.',
          endpoint: '/metrics?range=24h',
          kind: 'metrics',
        },
      },
      {
        path: 'alerts/rules',
        component: DataPage,
        data: {
          title: 'Règles d’alerte',
          description: 'Seuils, gravité et mécanisme anti-spam.',
          endpoint: '/alerts/rules',
          kind: 'rules',
          fields: [
            { name: 'name', label: 'Nom', required: true },
            { name: 'rule_type', label: 'Type', options: ['AVAILABILITY', 'CPU', 'RAM', 'DISK'], required: true },
            { name: 'service_id', label: 'ID du service (disponibilité)', type: 'number' },
            { name: 'host_id', label: 'ID de l’hôte (métriques)', type: 'number' },
            { name: 'threshold', label: 'Seuil', type: 'number', required: true },
            { name: 'severity', label: 'Gravité', options: ['INFO', 'WARNING', 'CRITICAL'], required: true },
            { name: 'cooldown_seconds', label: 'Cooldown (secondes)', type: 'number', required: true },
            { name: 'is_active', label: 'Active', options: ['true', 'false'] },
          ],
        },
      },
      {
        path: 'alerts/incidents',
        component: DataPage,
        data: {
          title: 'Incidents',
          description: 'Suivi du cycle ouvert, reconnu et résolu.',
          endpoint: '/alerts/incidents',
          kind: 'incidents',
        },
      },
      {
        path: 'alerts/events',
        component: DataPage,
        data: {
          title: 'Événements récents',
          description: 'Historique des alertes et transitions d’incident.',
          endpoint: '/alerts/events',
          kind: 'events',
        },
      },
      {
        path: 'users',
        component: DataPage,
        canActivate: [adminGuard],
        data: {
          title: 'Utilisateurs',
          description: 'Gestion des comptes et des rôles.',
          endpoint: '/users',
          kind: 'users',
          fields: [
            { name: 'username', label: 'Nom d’utilisateur', required: true },
            { name: 'password', label: 'Mot de passe', type: 'password', required: true },
            { name: 'role', label: 'Rôle', options: ['READ_ONLY', 'ADMIN'], required: true },
          ],
        },
      },
      {
        path: 'audit',
        component: DataPage,
        canActivate: [adminGuard],
        data: {
          title: 'Journal d’audit',
          description: 'Actions sensibles des utilisateurs, sans valeurs secrètes.',
          endpoint: '/audit',
          kind: 'audit',
        },
      },
      {
        path: 'profile',
        component: DataPage,
        data: {
          title: 'Mon compte',
          description: 'Informations du compte connecté.',
          endpoint: '/auth/me',
          kind: 'profile',
        },
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
