import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const ip =
      (req['ips'] as string[] | undefined)?.[0] ??
      (req['ip'] as string | undefined) ??
      'unknown';
    return ip;
  }
}
