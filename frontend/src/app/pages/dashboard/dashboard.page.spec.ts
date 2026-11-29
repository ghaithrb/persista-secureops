import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { DashboardResponse } from '../../models/dashboard.model';
import { DashboardPage } from './dashboard.page';

const dashboardResponse: DashboardResponse = {
  status: 'success',
  data: {
    range: '24h',
    activeIncidentCount: 1,
    activeCriticalIncidentCount: 1,
    hosts: [{
      id: '1',
      name: 'Test host',
      hostname: 'test-host.local',
      environment: 'development',
      is_active: true,
      cpu_percent: '30.60',
      memory_percent: '61.50',
      disk_percent: '97.70',
      availability_status: 'UP',
      host_status: 'AVAILABLE',
      last_metric_at: '2026-11-07T00:00:00.000Z',
    }],
    services: [{
      id: '2',
      name: 'HTTP service',
      host_name: 'Test host',
      availability_status: 'AVAILABLE',
      last_probe_at: '2026-11-07T00:00:00.000Z',
      response_time_ms: '21',
    }],
    incidents: [{
      id: '3',
      title: 'Test incident',
      severity: 'CRITICAL',
      status: 'OPEN',
      opened_at: '2026-11-07T00:00:00.000Z',
      host_name: 'Test host',
      service_name: 'HTTP service',
    }],
    recentActivity: [{
      id: '4',
      event_type: 'TRIGGERED',
      message: 'Test event',
      created_at: '2026-11-07T00:00:00.000Z',
      actor_username: null,
      incident_title: 'Test incident',
      severity: 'CRITICAL',
    }],
    metrics: [{
      bucket: '2026-11-07T00:00:00.000Z',
      cpu_percent: '30.60',
      memory_percent: '61.50',
      disk_percent: '97.70',
    }],
  },
};

describe('DashboardPage', () => {
  async function createPage(get: ReturnType<typeof vi.fn>) {
    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { get } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the completed response and clears loading in zoneless change detection', async () => {
    const response = new Subject<DashboardResponse>();
    const get = vi.fn().mockReturnValue(response.asObservable());
    const fixture = await createPage(get);
    const page = fixture.componentInstance;

    expect(page.loading()).toBe(true);
    response.next(dashboardResponse);
    response.complete();
    await fixture.whenStable();

    const html = fixture.nativeElement as HTMLElement;
    expect(page.loading()).toBe(false);
    expect(html.textContent).toContain('Test host');
    expect(html.textContent).toContain('HTTP service');
    expect(html.textContent).toContain('Test incident');
    expect(html.textContent).toContain('TRIGGERED');
    expect(html.textContent).not.toContain('Actualisation…');
    expect(html.querySelector('.cpu-line')?.getAttribute('points')).toBe('500,138.8');
  });

  it('shows an API error and ends loading when the request fails', async () => {
    const get = vi.fn().mockReturnValue(
      throwError(() => new Error('request failed')),
    );
    const fixture = await createPage(get);
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Impossible de charger le tableau de bord.',
    );
  });

  it('renders empty states when the API returns no records', async () => {
    const emptyResponse: DashboardResponse = {
      status: 'success',
      data: {
        ...dashboardResponse.data,
        activeIncidentCount: 0,
        activeCriticalIncidentCount: 0,
        hosts: [],
        services: [],
        incidents: [],
        recentActivity: [],
        metrics: [],
      },
    };
    const get = vi.fn().mockReturnValue(of(emptyResponse));
    const fixture = await createPage(get);
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Aucun hôte correspondant.');
    expect(fixture.nativeElement.textContent).toContain('Aucun service correspondant.');
    expect(fixture.nativeElement.textContent).toContain('Aucun incident ouvert');
    expect(fixture.nativeElement.textContent).toContain('Aucune activité enregistrée.');
    expect(fixture.nativeElement.textContent).toContain('Aucune mesure enregistrée');
    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('deduplicates an in-flight request and cancels it when filters change', async () => {
    const firstRequest = new Subject<DashboardResponse>();
    const secondRequest = new Subject<DashboardResponse>();
    const get = vi.fn()
      .mockReturnValueOnce(firstRequest.asObservable())
      .mockReturnValueOnce(secondRequest.asObservable());
    const fixture = await createPage(get);
    const page = fixture.componentInstance;

    page.load();
    expect(get).toHaveBeenCalledTimes(1);

    page.range = '7d';
    page.load();
    expect(get).toHaveBeenCalledTimes(2);
    expect(firstRequest.observed).toBe(false);
    expect(page.loading()).toBe(true);
  });
});
