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
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { ecouterTempsReel } from '../../../core/services/temps-reel.service';

@Component({
  selector: 'app-recommandations',
  templateUrl: './recommandations.component.html',
  standalone: false,
})
export class RecommandationsComponent implements OnInit {
  // Rafraichissement automatique quand un autre utilisateur enregistre
  private readonly direct = ecouterTempsReel(['recommandations'], () => this.ngOnInit());

  private readonly dialog = inject(DialogService);
  loading = true;
  saving  = false;
  error: string | null = null;
  rapport: any = null;
  frequence: string | null = null;
  dateSaisie: string | null = null;

  // ── Consultation d'un jour (saisie quotidienne) ou d'une semaine (hebdomadaire) passés : lecture seule
  jourVu: string | null = null;   // null = période en cours (saisie)
  aujourdhui = '';
  consultation = false;
  get hebdo(): boolean { return this.frequence !== 'QUOTIDIEN'; }
  get semaineVue(): string | null { return this.hebdo && this.rapport ? `semaine ${this.rapport.semaine_iso} / ${this.rapport.annee}` : null; }
  private jourAvant: string | null = null;
  allerA(date: string | null): void { this.jourAvant = this.jourVu; this.jourVu = date; this.consultation = !!date; this.loading = true; this.ngOnInit(); }

  // Informations utiles du rapport : reprises de la derniere semaine renseignee tant qu'elles ne sont pas modifiees
  informations_utiles = '';
  informationsRepriseDe: { semaine_iso: number; annee: number } | null = null;
  tendance_generale  = '';
  risques_majeurs    = '';
  impact_sonabhy     = '';
  recommandations    = '';

  constructor(
    private http:  HttpClient,
    private cdr:   ChangeDetectorRef,
    private toast: ToastService,
    public authService: AuthService,
  ) {}

  get canWrite(): boolean { return !this.consultation && this.authService.hasPermission('recommandations', 'WRITE'); }

  ngOnInit(): void {
    this.http.get<any>(`${environment.apiUrl}/recommandations/semaine-courante`, { params: this.jourVu ? { date: this.jourVu } : {} }).subscribe({
      next: (data) => {
        this.rapport           = data.rapport;
        this.frequence = data.frequence || null;
        this.aujourdhui = data.aujourdhui || '';
        this.consultation = !!data.consultation;
        this.dateSaisie = data.date_saisie || null;
        // Le serveur renvoie les champs a plat (auparavant lus sous data.recommandation : les textes
        // enregistres ne se reaffichaient pas et etaient effaces au prochain enregistrement)
        this.informations_utiles   = data.informations_utiles || '';
        this.informationsRepriseDe = data.informations_reprises_de || null;
        this.tendance_generale = data.tendance_generale || '';
        this.risques_majeurs   = data.risques_majeurs   || '';
        this.impact_sonabhy    = data.impact_sonabhy    || '';
        this.recommandations   = data.recommandations   || '';
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        // Période sans rapport : message, puis retour à la période affichée
        if (this.jourVu && err.status === 404) {
          this.toast.info(err.error?.message || 'Aucun rapport pour cette période.');
          this.jourVu = this.jourAvant;
          this.consultation = !!this.jourVu;
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }
        this.error   = 'Erreur lors du chargement (' + (err.status || 'réseau') + ').';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  async onSave(): Promise<void> {
    if (!(await this.dialog.confirmerEnregistrement('les recommandations de la semaine'))) return;
    this.saving = true;
    this.http.post(`${environment.apiUrl}/recommandations/saisie`, {
      rapport_id:          this.rapport.id,
      informations_utiles: this.informations_utiles,
      tendance_generale:   this.tendance_generale,
      risques_majeurs:     this.risques_majeurs,
      impact_sonabhy:      this.impact_sonabhy,
      recommandations:     this.recommandations,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.informationsRepriseDe = null;
        this.toast.success('Recommandations enregistrées avec succès.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.saving = false;
        this.toast.error(err.error?.message || 'Erreur lors de l\'enregistrement.');
        this.cdr.detectChanges();
      },
    });
  }
}
