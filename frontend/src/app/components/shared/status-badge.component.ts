import { Component, Input } from '@angular/core';
import { NgClass } from '@angular/common';

@Component({
  standalone: true,
  selector: 'secureops-status-badge',
  imports: [NgClass],
  template: '<span [ngClass]="[\'status-pill\', value.toLowerCase()]">{{ value }}</span>',
})
export class StatusBadgeComponent {
  @Input({ required: true }) value!: string;
}
