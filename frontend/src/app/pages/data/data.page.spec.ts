import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../contexts/auth.context';
import { DataPage } from './data.page';

const routeData = {
  title: 'Hôtes',
  description: 'Inventaire des machines supervisées.',
  endpoint: '/hosts',
  kind: 'hosts',
  fields: [
    { name: 'name', label: 'Nom', required: true },
    { name: 'hostname', label: 'Nom d’hôte', required: true },
    { name: 'environment', label: 'Environnement', required: true },
  ],
};

const hostsResponse = {
  status: 'success',
  data: [{
    id: '1',
    name: 'Test host',
    hostname: 'test-host.local',
    environment: 'development',
    is_active: true,
  }],
};

describe('DataPage', () => {
  async function createPage(api: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    patch: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  }) {
    await TestBed.configureTestingModule({
      imports: [DataPage],
      providers: [
        { provide: ActivatedRoute, useValue: { data: of(routeData) } },
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { isAdmin: true } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(DataPage);
    fixture.detectChanges();
    return fixture;
  }

  it('updates the table and loading state after an async GET in zoneless mode', async () => {
    const response = new Subject<typeof hostsResponse>();
    const api = {
      get: vi.fn().mockReturnValue(response.asObservable()),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const fixture = await createPage(api);

    expect(fixture.componentInstance.loading()).toBe(true);
    response.next(hostsResponse);
    response.complete();
    await fixture.whenStable();

    const html = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(html.textContent).toContain('Test host');
    expect(html.textContent).not.toContain('Chargement…');
  });

  it('shows a useful error and ends loading when the GET fails', async () => {
    const api = {
      get: vi.fn().mockReturnValue(throwError(() => new Error('request failed'))),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const fixture = await createPage(api);
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Impossible de charger les données.',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Chargement…');
  });

  it('closes the create form and refreshes the table after a successful save', async () => {
    let getCount = 0;
    const api = {
      get: vi.fn().mockImplementation(() => {
        getCount += 1;
        return of(hostsResponse);
      }),
      post: vi.fn().mockReturnValue(of({ status: 'success' })),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    const fixture = await createPage(api);
    const page = fixture.componentInstance;

    page.openCreate();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).not.toBeNull();

    page.form = { name: 'New host', hostname: 'new-host.local', environment: 'test' };
    page.save();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.post).toHaveBeenCalledWith('/hosts', {
      name: 'New host',
      hostname: 'new-host.local',
      environment: 'test',
    });
    expect(getCount).toBe(2);
    expect(page.showForm()).toBe(false);
    expect(page.loading()).toBe(false);
    expect(page.success()).toBe('Élément créé.');
  });
});
