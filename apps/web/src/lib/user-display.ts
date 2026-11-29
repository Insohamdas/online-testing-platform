import type { User } from '@examora/shared-types';

interface ProfileLike {
  firstName?: unknown;
  lastName?: unknown;
  name?: unknown;
}

/**
 * Formats a user's display name from their profile fields, falling back to
 * the email local-part or a caller-provided default.
 */
export function getUserDisplayName(
  user: Pick<User, 'email' | 'profile'> | null | undefined,
  fallback = 'there',
): string {
  const profile = user?.profile as ProfileLike | null | undefined;
  const firstName = typeof profile?.firstName === 'string' ? profile.firstName.trim() : '';
  const lastName = typeof profile?.lastName === 'string' ? profile.lastName.trim() : '';

  if (firstName || lastName) {
    if (firstName && lastName && firstName !== lastName) {
      return `${firstName} ${lastName}`;
    }
    return firstName || lastName;
  }

  const name = typeof profile?.name === 'string' ? profile.name.trim() : '';
  if (name) return name;

  const emailPrefix = user?.email?.split('@')[0]?.trim();
  return emailPrefix && emailPrefix.length > 0 ? emailPrefix : fallback;
}

