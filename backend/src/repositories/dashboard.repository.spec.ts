import { DashboardRepository } from './dashboard.repository';
import { PostgresRepository } from './postgres.repository';

describe('DashboardRepository', () => {
  let repository: DashboardRepository;
  let database: jest.Mocked<Pick<PostgresRepository, 'query'>>;

  beforeEach(() => {
    database = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes("severity = 'CRITICAL'")) {
          return Promise.resolve({ rows: [{ count: 2 }] });
        }
        if (sql.includes("status IN ('OPEN', 'ACKNOWLEDGED')")) {
          return Promise.resolve({ rows: [{ count: 7 }] });
        }
        return Promise.resolve({ rows: [] });
      }),
    } as unknown as jest.Mocked<Pick<PostgresRepository, 'query'>>;
    repository = new DashboardRepository(database as PostgresRepository);
  });

  it('counts all active incidents independently from the selected chart period', async () => {
    const result = await repository.load({
      range: '24h',
      rangeSeconds: 86400,
      bucketSeconds: 900,
      probeMaxAgeSeconds: 180,
      metricMaxAgeSeconds: 180,
      hostId: null,
    });
    const activeCountQuery = database.query.mock.calls.find(([sql]) =>
      typeof sql === 'string' &&
      sql.includes("status IN ('OPEN', 'ACKNOWLEDGED')") &&
      !sql.includes("severity = 'CRITICAL'"));
    const criticalCountQuery = database.query.mock.calls.find(([sql]) =>
      typeof sql === 'string' && sql.includes("severity = 'CRITICAL'"));

    expect(result.activeIncidentCount).toBe(7);
    expect(result.activeCriticalIncidentCount).toBe(2);
    expect(activeCountQuery?.[0]).not.toContain('opened_at');
    expect(activeCountQuery?.[0]).not.toContain('INTERVAL');
    expect(criticalCountQuery?.[0]).not.toContain('opened_at');
  });

  it('distinguishes never-checked and stale probes using each service interval', async () => {
    await repository.load({
      range: '7d',
      rangeSeconds: 604800,
      bucketSeconds: 3600,
      probeMaxAgeSeconds: 180,
      metricMaxAgeSeconds: 180,
      hostId: null,
    });
    const servicesQuery = database.query.mock.calls.find(([sql]) =>
      typeof sql === 'string' && sql.includes('FROM services s'));

    expect(servicesQuery?.[0]).toContain("THEN 'UNKNOWN'");
    expect(servicesQuery?.[0]).toContain("THEN 'STALE'");
    expect(servicesQuery?.[0]).toContain('GREATEST(s.check_interval_seconds * 3');
  });
});
