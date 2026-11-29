import { BadRequestException } from '@nestjs/common';
import { ProbeTargetPolicyService } from './probe-target-policy.service';

describe('ProbeTargetPolicyService', () => {
  const originalTargets = process.env.PROBE_ALLOWED_TARGETS;
  const policy = new ProbeTargetPolicyService();

  afterEach(() => {
    if (originalTargets === undefined) delete process.env.PROBE_ALLOWED_TARGETS;
    else process.env.PROBE_ALLOWED_TARGETS = originalTargets;
  });

  it('rejects a target not explicitly present in the allowlist', () => {
    process.env.PROBE_ALLOWED_TARGETS = 'localhost:4000';
    expect(() => policy.assertAllowed('HTTP', 'http://localhost:5000'))
      .toThrow(BadRequestException);
  });

  it('allows only explicitly allowlisted Docker host TCP ports', () => {
    process.env.PROBE_ALLOWED_TARGETS =
      'host.docker.internal:4000,host.docker.internal:4001';

    expect(() => policy.assertAllowed('TCP', 'host.docker.internal', 4001))
      .not.toThrow();
    expect(() => policy.assertAllowed('TCP', 'host.docker.internal', 4002))
      .toThrow(BadRequestException);
  });

  it('rejects unsafe HTTP URLs even when the host is allowlisted', () => {
    process.env.PROBE_ALLOWED_TARGETS = 'example.test:443';
    expect(() => policy.assertAllowed('HTTP', 'https://user:pass@example.test'))
      .toThrow(BadRequestException);
  });
});
