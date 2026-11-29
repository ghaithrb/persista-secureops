import { BadRequestException, Injectable } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface AuthorizedTarget {
  host: string;
  port: number;
  address: string;
  family: number;
  url?: URL;
}

function isPublicIPv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some((value) => value < 0 || value > 255)) return false;
  const [a, b, c] = octets;
  return a !== 0 && a !== 10 && a !== 127 && a < 224 &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && (b === 168 || (b === 0 && c === 0) ||
      (b === 0 && c === 2) || (b === 88 && c === 99))) &&
    !(a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) &&
    !(a === 203 && b === 0 && c === 113);
}

function isPublicIPv6(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice(7);
    if (isIP(mapped) === 4) return isPublicIPv4(mapped);
  }
  if (normalized.startsWith('2001:db8:') || normalized.startsWith('2001:2:') ||
      normalized.startsWith('2001:0:') || normalized.startsWith('2002:')) return false;
  return normalized.startsWith('2') || normalized.startsWith('3');
}

@Injectable()
export class ProbeTargetPolicyService {
  assertAllowed(type: string, target: string, port?: number | null): void {
    let host: string;
    let targetPort: number;
    const normalizedType = type.toUpperCase();
    if (normalizedType === 'HTTP') {
      let url: URL;
      try {
        url = new URL(target);
      } catch {
        throw new BadRequestException('Invalid HTTP probe URL');
      }
      if (!['http:', 'https:'].includes(url.protocol) || url.username ||
          url.password || url.hash) {
        throw new BadRequestException('Unsupported or unsafe HTTP probe URL');
      }
      host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      targetPort = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
    } else if (normalizedType === 'TCP') {
      if (!Number.isInteger(port) || !port || port < 1 || port > 65535 ||
          !target.trim() || /[/\\?#@]/.test(target)) {
        throw new BadRequestException('Invalid TCP target or port');
      }
      host = target.trim().replace(/^\[|\]$/g, '').toLowerCase();
      targetPort = port;
    } else {
      throw new BadRequestException('service_type must be HTTP or TCP');
    }

    const authority = `${isIP(host) === 6 ? `[${host}]` : host}:${targetPort}`;
    const allowed = new Set(
      (process.env.PROBE_ALLOWED_TARGETS || '')
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean),
    );
    if (!allowed.has(authority)) {
      throw new BadRequestException('Probe target is not explicitly authorized');
    }
  }

  async resolveAuthorized(
    type: string,
    target: string,
    port?: number | null,
  ): Promise<AuthorizedTarget> {
    this.assertAllowed(type, target, port);
    const normalizedType = type.toUpperCase();
    let host: string;
    let targetPort: number;
    let url: URL | undefined;
    if (normalizedType === 'HTTP') {
      url = new URL(target);
      host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      targetPort = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
    } else {
      host = target.trim().replace(/^\[|\]$/g, '').toLowerCase();
      targetPort = Number(port);
    }

    let addresses: Array<{ address: string; family: number }>;
    if (isIP(host)) {
      addresses = [{ address: host, family: isIP(host) }];
    } else {
      addresses = await lookup(host, { all: true, verbatim: true });
      if (host === 'host.docker.internal') {
        const privateAddresses = addresses.filter(({ address }) => {
          if (isIP(address) === 4) {
            const [a, b] = address.split('.').map(Number);
            return a === 10 || (a === 172 && b >= 16 && b <= 31) ||
              (a === 192 && b === 168);
          }
          const normalized = address.toLowerCase();
          return normalized.startsWith('fc') || normalized.startsWith('fd');
        });
        const ipv4 = privateAddresses.find(({ family }) => family === 4);
        if (!ipv4 || privateAddresses.length !== addresses.length) {
          throw new BadRequestException('Docker host gateway resolved outside approved private ranges');
        }
        addresses = [ipv4];
      } else if (!addresses.length || addresses.some(({ address, family }) =>
        family === 4 ? !isPublicIPv4(address) : !isPublicIPv6(address))) {
        throw new BadRequestException('Probe target resolves to a non-public address');
      }
    }
    return { host, port: targetPort, address: addresses[0].address, family: addresses[0].family, url };
  }
}
