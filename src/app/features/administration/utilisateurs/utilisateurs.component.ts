/* ==================================================================
 *  Auteur : BATIONO Ulrich Rachid Kévin
 *           Expert en Sécurité Informatique
 *           Développeur FullStack
 *           Tel: +226 51 57 82 89 // 66 72 02 32
 *           Whatsapp: +226 51 57 82 89
 *           Mail: bkevin@sonabhy.bf // bationor10@gmail.com
 *  Projet : MICA – SONABHY
 *  Merci
 * ================================================================== */
import { inject } from '@angular/core';
import { DialogService } from '../../../core/services/dialog.service';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '../../../core/services/toast.service';
import { environment } from '../../../../environments/environment';
import { ecouterTempsReel } from '../../../core/services/temps-reel.service';

const API = environment.apiUrl;

// Modules pour lesquels on peut restreindre à un dépôt précis
const DEPOT_MODULES = new Set(['stocks', 'depots-int', 'impompable']);

const MODULE_LABELS: Record<string, string> = {
  'stocks': 'Stocks dépôts (saisie quotidienne)',
  'impompable': 'Référentiel dépôt : impompable et consommation (responsable de dépôt)',
  'referentiel-stocks': 'Référentiel stocks : besoins extérieurs, exclusions, paramètres (DSTA)',
  'actions-stocks': 'Actions pour relever les stocks (DSTA)',
  'corridors': 'Corridors',
  'depots-int': 'Dépôts intérieurs',
  'temps-attente': "Temps d'attente",
  'veille-marche': 'Veille marché',
  'veille-geo': 'Veille géopolitique',
  'achats-traders': 'Achats traders',
  'encours-livraison': 'Encours fournisseurs',
  'ventes': 'Ventes',
  'tresorerie': 'Trésorerie (saisie hebdomadaire)',
  'tresorerie-lignes': 'Trésorerie : gestion des lignes (chef Tréso)',
  'recommandations': 'Recommandations',
  'caf_moyen': 'CAF moyen des achats',
  'centrales': 'Centrale SONABEL',
  'rdc-ghana': 'RDC : Dépôt de Ghana',
  'rdc-benin': 'RDC : Dépôt de Bénin',
  'rdc-cote-ivoire': "RDC : Dépôt de Côte d'Ivoire",
  'rdc-togo': 'RDC : Dépôt de Togo',
  'dashboard': 'Tableau de bord',
  'suivi-saisies': 'Suivi des saisies (qui a saisi quoi et quand)',
  'rapports': 'Rapports PDF',
  'administration': 'Administration',
  'parametres': 'Paramètres',
};

@Component({
  selector: 'app-utilisateurs',
  templateUrl: './utilisateurs.component.html',
  standalone: false,
})
export class UtilisateursComponent implements OnInit {
  // Rafraichissement automatique quand un autre utilisateur enregistre
  private readonly direct = ecouterTempsReel(['utilisateurs', 'agents'], () => this.loadAll());

  private readonly dialog = inject(DialogService);
  tabs = [
    { key: 'agents', label: 'Agents' },
    { key: 'comptes', label: 'Comptes utilisateurs' },
    { key: 'directions', label: 'Directions' },
  ];
  activeTab = 'agents';

  agents: any[] = [];
  utilisateurs: any[] = [];
  // Comptes : tri par nom (ordre de l'API) ou par derniere connexion, la plus recente en premier
  triConnexion = false;

  get utilisateursTries(): any[] {
    if (!this.triConnexion) return this.utilisateurs;
    const t = (u: any) => (u.derniere_connexion_at ? new Date(u.derniere_connexion_at).getTime() : 0);
    return [...this.utilisateurs].sort((a, b) => t(b) - t(a));
  }

  // "a l'instant", "il y a 5 min", "il y a 3 h", "hier", "il y a 12 j", "il y a 2 mois", "il y a 1 an"
  depuis(date: string): string {
    const min = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
    if (min < 1) return "à l'instant";
    if (min < 60) return `il y a ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `il y a ${h} h`;
    const j = Math.floor(h / 24);
    if (j === 1) return 'hier';
    if (j < 31) return `il y a ${j} j`;
    const mois = Math.floor(j / 30.44);
    if (mois < 12) return `il y a ${mois} mois`;
    const ans = Math.floor(j / 365.25);
    return `il y a ${ans} an${ans > 1 ? 's' : ''}`;
  }

  // Vert : moins de 7 jours ; gris : moins de 30 jours ; orange : compte inactif depuis plus d'un mois
  classeConnexion(date: string): string {
    const j = (Date.now() - new Date(date).getTime()) / 86400000;
    return j < 7 ? 'text-green-700' : j < 30 ? 'text-gray-600' : 'text-amber-600';
  }
  entreprises: any[] = [];
  directions: any[] = [];
  depots: any[] = [];
  filteredDirections: any[] = [];
  modulesList: { key: string; label: string }[] = [];

  saving = false;

  // Agent modal
  showAgentModal = false;
  editingAgent: any = null;
  agentForm: any = {};

  // User modal
  showUserModal = false;
  editingUser: any = null;
  userForm: any = {};

  // Permissions modal
  showPermModal = false;
  permUser: any = null;
  currentPerms: Record<string, string> = {};
  // Depots autorises par module (vide = tous les depots)
  currentDepots: Record<string, number[]> = {};
  depotModules = DEPOT_MODULES;

  // Reset password modal
  showPwdModal = false;
  pwdUser: any = null;
  newPassword = '';
  pwdMustChange = false;

  // Direction modal
  showDirModal = false;
  editingDir: any = null;
  dirForm: any = {};

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef, private toast: ToastService) {}

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.http.get<any[]>(`${API}/agents`).subscribe({ next: d => { this.agents = d; this.cdr.detectChanges(); } });
    this.http.get<any[]>(`${API}/utilisateurs`).subscribe({ next: d => { this.utilisateurs = d; this.cdr.detectChanges(); } });
    this.http.get<any[]>(`${API}/entreprises`).subscribe({ next: d => { this.entreprises = d; this.cdr.detectChanges(); } });
    this.http.get<any[]>(`${API}/directions`).subscribe({ next: d => { this.directions = d; this.cdr.detectChanges(); } });
    this.http.get<any[]>(`${API}/depots`).subscribe({ next: d => { this.depots = d; this.cdr.detectChanges(); } });
    this.http.get<string[]>(`${API}/utilisateurs/modules`).subscribe({
      next: keys => {
        this.modulesList = keys.map(k => ({ key: k, label: MODULE_LABELS[k] || k }));
        this.cdr.detectChanges();
      }
    });
  }

  get agentsSansCompte(): any[] {
    const usedIds = new Set(this.utilisateurs.map(u => u.agent_id));
    return this.agents.filter(a => !usedIds.has(a.id));
  }

  // ── AGENTS ──────────────────────────────────

  openAgentForm(agent: any): void {
    this.editingAgent = agent;
    if (agent) {
      const ent = agent.direction?.entreprise?.id || '';
      this.agentForm = {
        entreprise_id: ent,
        direction_id: agent.direction_id,
        matricule: agent.matricule,
        nom: agent.nom,
        prenoms: agent.prenoms || '',
      };
      this.filteredDirections = this.directions.filter(d => d.entreprise_id == ent);
    } else {
      this.agentForm = { entreprise_id: '', direction_id: '', matricule: '', nom: '', prenoms: '' };
      this.filteredDirections = [];
    }
    this.showAgentModal = true;
    this.cdr.detectChanges();
  }

  onEntrepriseChange(): void {
    this.filteredDirections = this.directions.filter(d => d.entreprise_id == this.agentForm.entreprise_id);
    this.agentForm.direction_id = '';
    this.cdr.detectChanges();
  }

  async saveAgent(): Promise<void> {
    if (!this.agentForm.direction_id || !this.agentForm.matricule || !this.agentForm.nom) {
      this.toast.error('Direction, matricule et nom sont requis.'); return;
    }
    if (!(await this.dialog.confirmerEnregistrement(`l'agent « ${this.agentForm.nom} »`))) return;
    this.saving = true;
    const payload = {
      direction_id: this.agentForm.direction_id,
      matricule: this.agentForm.matricule,
      nom: this.agentForm.nom,
      prenoms: this.agentForm.prenoms,
    };
    const req = this.editingAgent?.id
      ? this.http.put(`${API}/agents/${this.editingAgent.id}`, payload)
      : this.http.post(`${API}/agents`, payload);
    req.subscribe({
      next: () => {
        this.saving = false;
        this.showAgentModal = false;
        this.toast.success('Agent enregistré.');
        this.loadAll();
      },
      error: (e) => { this.saving = false; this.toast.error(e.error?.message || 'Erreur.'); this.cdr.detectChanges(); },
    });
  }

  async deleteAgent(agent: any): Promise<void> {
    if (!(await this.dialog.confirmer({ titre: `Supprimer l'agent « ${agent.nom} » ?`, message: 'Cette action est définitive.', confirmer: 'Supprimer', danger: true }))) return;
    this.http.delete(`${API}/agents/${agent.id}`).subscribe({
      next: () => { this.toast.success('Agent supprimé.'); this.loadAll(); },
      error: (e) => this.toast.error(e.error?.message || 'Erreur.'),
    });
  }

  // ── COMPTES UTILISATEURS ────────────────────

  openUserForm(user: any): void {
    this.editingUser = user;
    if (user) {
      this.userForm = { username: user.username, email: user.email, tel: user.tel || '', is_admin: !!user.is_admin };
    } else {
      this.userForm = { agent_id: '', username: '', email: '', tel: '', password: '', profil: 'GESTIONNAIRE', is_admin: false, must_change_password: true };
    }
    this.showUserModal = true;
    this.cdr.detectChanges();
  }

  async saveUser(): Promise<void> {
    if (!(await this.dialog.confirmerEnregistrement(`le compte « ${this.userForm.username} »`))) return;
    this.saving = true;
    const req = this.editingUser?.id
      ? this.http.put(`${API}/utilisateurs/${this.editingUser.id}`, this.userForm)
      : this.http.post(`${API}/utilisateurs`, this.userForm);
    req.subscribe({
      next: () => {
        this.saving = false;
        this.showUserModal = false;
        this.toast.success('Compte enregistré.');
        this.loadAll();
      },
      error: (e) => { this.saving = false; this.toast.error(e.error?.message || 'Erreur.'); this.cdr.detectChanges(); },
    });
  }

  // Telephone et codes de secours perdus : l'utilisateur reconfigurera la double authentification
  async reinitialiserDoubleAuth(user: any): Promise<void> {
    if (!(await this.dialog.confirmer({
      titre: `Réinitialiser la double authentification de « ${user.username} » ?`,
      message: "À utiliser si l'utilisateur a perdu son téléphone et ses codes de secours. Il devra la reconfigurer (administrateur) ou pourra la réactiver depuis son profil.",
      confirmer: 'Réinitialiser', danger: true,
    }))) return;
    this.http.post<any>(`${API}/administration/utilisateurs/${user.id}/reinitialiser-2fa`, {}).subscribe({
      next: (r) => { this.toast.success(r.message); this.loadAll(); },
      error: (e) => this.toast.error(e.error?.message || 'Erreur.'),
    });
  }

  async deleteUser(user: any): Promise<void> {
    if (!(await this.dialog.confirmer({ titre: `Supprimer le compte « ${user.username} » ?`, message: "L'utilisateur ne pourra plus se connecter.", confirmer: 'Supprimer', danger: true }))) return;
    this.http.delete(`${API}/utilisateurs/${user.id}`).subscribe({
      next: () => { this.toast.success('Compte supprimé.'); this.loadAll(); },
      error: (e) => this.toast.error(e.error?.message || 'Erreur.'),
    });
  }

  // ── PERMISSIONS ─────────────────────────────

  openPermissions(user: any): void {
    this.permUser = user;
    this.currentPerms = {};
    this.currentDepots = {};
    this.modulesList.forEach(m => { this.currentPerms[m.key] = 'NONE'; this.currentDepots[m.key] = []; });
    this.http.get<any[]>(`${API}/utilisateurs/${user.id}/permissions`).subscribe({
      next: (perms) => {
        // Une ligne par depot autorise ; une ligne sans depot = tous les depots
        const tous = new Set(perms.filter(p => !p.depot_id).map(p => p.module));
        perms.forEach(p => {
          this.currentPerms[p.module] = p.action;
          if (p.depot_id && !tous.has(p.module) && !this.currentDepots[p.module].includes(p.depot_id)) {
            this.currentDepots[p.module].push(p.depot_id);
          }
        });
        this.showPermModal = true;
        this.cdr.detectChanges();
      },
      error: () => { this.showPermModal = true; this.cdr.detectChanges(); },
    });
  }

  getPermAction(module: string): string { return this.currentPerms[module] || 'NONE'; }
  setPermAction(module: string, action: string): void { this.currentPerms[module] = action; this.cdr.detectChanges(); }
  tousDepots(module: string): boolean { return !(this.currentDepots[module] || []).length; }
  depotCoche(module: string, depotId: number): boolean { return (this.currentDepots[module] || []).includes(depotId); }
  // Coche ou decoche un depot ; aucun depot coche = tous les depots
  basculerDepot(module: string, depotId: number): void {
    const ids = this.currentDepots[module] || [];
    this.currentDepots[module] = ids.includes(depotId) ? ids.filter(i => i !== depotId) : [...ids, depotId];
    this.cdr.detectChanges();
  }
  // Raccourci : tous les depots d'un type (null = aucune limite)
  choisirDepots(module: string, type: string | null): void {
    this.currentDepots[module] = type ? this.depots.filter(d => d.type === type).map(d => d.id) : [];
    this.cdr.detectChanges();
  }
  depotsDuType(module: string, type: string): boolean {
    const ids = this.depots.filter(d => d.type === type).map(d => d.id);
    const choisis = this.currentDepots[module] || [];
    return ids.length > 0 && choisis.length === ids.length && ids.every(i => choisis.includes(i));
  }

  async savePermissions(): Promise<void> {
    if (!(await this.dialog.confirmerEnregistrement(`les permissions de « ${this.permUser.username} »`, 'Les droits de cet utilisateur seront modifiés dès sa prochaine action.'))) return;
    this.saving = true;
    const permissions = this.modulesList.map(m => ({
      module: m.key,
      action: this.currentPerms[m.key] || 'NONE',
      depot_ids: this.currentDepots[m.key] || [],
    }));
    this.http.post(`${API}/utilisateurs/${this.permUser.id}/permissions`, { permissions }).subscribe({
      next: () => {
        this.saving = false;
        this.showPermModal = false;
        this.toast.success('Permissions enregistrées.');
        this.cdr.detectChanges();
      },
      error: (e) => { this.saving = false; this.toast.error(e.error?.message || 'Erreur.'); this.cdr.detectChanges(); },
    });
  }

  // ── DIRECTIONS ──────────────────────────────

  openDirForm(dir: any): void {
    this.editingDir = dir;
    this.dirForm = dir
      ? { entreprise_id: dir.entreprise_id, acronyme: dir.acronyme, description: dir.description || '' }
      : { entreprise_id: '', acronyme: '', description: '' };
    this.showDirModal = true;
    this.cdr.detectChanges();
  }

  async saveDir(): Promise<void> {
    if (!this.dirForm.entreprise_id || !this.dirForm.acronyme) {
      this.toast.error('Entreprise et acronyme sont requis.'); return;
    }
    if (!(await this.dialog.confirmerEnregistrement(`la direction « ${this.dirForm.acronyme} »`))) return;
    this.saving = true;
    const req = this.editingDir?.id
      ? this.http.put(`${API}/directions/${this.editingDir.id}`, this.dirForm)
      : this.http.post(`${API}/directions`, this.dirForm);
    req.subscribe({
      next: () => {
        this.saving = false;
        this.showDirModal = false;
        this.toast.success('Direction enregistrée.');
        this.loadAll();
      },
      error: (e) => { this.saving = false; this.toast.error(e.error?.message || 'Erreur.'); this.cdr.detectChanges(); },
    });
  }

  async deleteDir(dir: any): Promise<void> {
    if (!(await this.dialog.confirmer({ titre: `Supprimer la direction « ${dir.acronyme} » ?`, message: 'Cette action est définitive.', confirmer: 'Supprimer', danger: true }))) return;
    this.http.delete(`${API}/directions/${dir.id}`).subscribe({
      next: () => { this.toast.success('Direction supprimée.'); this.loadAll(); },
      error: (e) => this.toast.error(e.error?.message || 'Erreur.'),
    });
  }

  // ── RESET PASSWORD ──────────────────────────

  openResetPassword(user: any): void {
    this.pwdUser = user;
    this.newPassword = '';
    this.pwdMustChange = false;
    this.showPwdModal = true;
    this.cdr.detectChanges();
  }

  async doResetPassword(): Promise<void> {
    if (!this.newPassword || this.newPassword.length < 6) {
      this.toast.error('Le mot de passe doit contenir au moins 6 caractères.'); return;
    }
    if (!(await this.dialog.confirmerEnregistrement(`le nouveau mot de passe de « ${this.pwdUser.username} »`, 'L\'ancien mot de passe ne fonctionnera plus.'))) return;
    this.saving = true;
    this.http.post(`${API}/utilisateurs/${this.pwdUser.id}/reset-password`, { password: this.newPassword, must_change_password: this.pwdMustChange }).subscribe({
      next: () => {
        this.saving = false;
        this.showPwdModal = false;
        this.toast.success('Mot de passe réinitialisé.');
        this.cdr.detectChanges();
      },
      error: (e) => { this.saving = false; this.toast.error(e.error?.message || 'Erreur.'); this.cdr.detectChanges(); },
    });
  }
}
