import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    if (storedHash.startsWith('$2')) {
      return bcrypt.compare(password, storedHash);
    }

    const [algorithm, saltHex, keyHex] = storedHash.split('$');
    if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/i.test(saltHex || '') ||
        !/^[a-f0-9]{128}$/i.test(keyHex || '')) {
      return false;
    }

    const expected = Buffer.from(keyHex, 'hex');
    const derived = await new Promise<Buffer>((resolve, reject) => {
      scryptCallback(password, Buffer.from(saltHex, 'hex'), expected.length, (error, key) => {
        if (error) reject(error);
        else resolve(key);
      });
    });
    return timingSafeEqual(derived, expected);
  }
}
