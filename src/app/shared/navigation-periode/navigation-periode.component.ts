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
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgIf } from '@angular/common';

/**
 * Chevrons + calendrier des écrans de saisie (comme Stocks) pour consulter une période passée.
 *  - saisie quotidienne : un jour à la fois ;
 *  - saisie hebdomadaire ou permanente : une semaine à la fois (7 jours) ; le calendrier choisit
 *    n'importe quel jour de la semaine voulue.
 * La page recharge ses données avec ?date=… et passe en lecture seule (consultation).
 *
 *   <app-navigation-periode [aujourdhui]="aujourdhui" [jourVu]="jourVu" [hebdo]="frequence !== 'QUOTIDIEN'"
 *     [desactive]="loading" (changer)="allerA($event)"></app-navigation-periode>
 */
@Component({
  selector: 'app-navigation-periode',
  standalone: true,
  imports: [NgIf],
  host: { class: 'flex items-center gap-2' },
  template: `
    <ng-container *ngIf="aujourdhui">
      <button type="button" class="btn-secondary !px-2" (click)="decaler(-1)" [disabled]="desactive"
        [attr.aria-label]="hebdo ? 'Semaine précédente' : 'Jour précédent'" [title]="hebdo ? 'Semaine précédente' : 'Jour précédent'">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
        </svg>
      </button>
      <input type="date" class="input-field w-40" [value]="jourVu || aujourdhui" [max]="aujourdhui" (change)="choisir($any($event.target))"
        [attr.aria-label]="hebdo ? 'Un jour de la semaine affichée' : 'Jour affiché'"/>
      <button type="button" class="btn-secondary !px-2" (click)="decaler(1)" [disabled]="!jourVu || desactive"
        [attr.aria-label]="hebdo ? 'Semaine suivante' : 'Jour suivant'" [title]="hebdo ? 'Semaine suivante' : 'Jour suivant'">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
        </svg>
      </button>
    </ng-container>
  `,
})
export class NavigationPeriodeComponent {
  /** Jour courant (AAAA-MM-JJ), renvoyé par le serveur */
  @Input() aujourdhui = '';
  /** Jour consulté ; null = période en cours (saisie) */
  @Input() jourVu: string | null = null;
  /** Pas d'une semaine au lieu d'un jour */
  @Input() hebdo = false;
  @Input() desactive = false;
  /** Nouveau jour consulté ; null = retour à la période en cours */
  @Output() changer = new EventEmitter<string | null>();

  private plus(iso: string, jours: number): string {
    const [a, m, j] = iso.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, j + jours)).toISOString().slice(0, 10);
  }

  decaler(sens: number): void {
    const base = this.jourVu || this.aujourdhui;
    if (base) this.aller(this.plus(base, sens * (this.hebdo ? 7 : 1)));
  }

  choisir(champ: HTMLInputElement): void {
    const v = champ.value;
    if (!v || v > this.aujourdhui) { champ.value = this.jourVu || this.aujourdhui; return; }
    this.aller(v);
  }

  private aller(date: string): void {
    if (date >= this.aujourdhui) date = this.aujourdhui;
    const cible = date === this.aujourdhui ? null : date;
    if (cible !== this.jourVu) this.changer.emit(cible);
  }
}
