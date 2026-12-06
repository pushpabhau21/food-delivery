import { describe, it, expect } from 'vitest';
import { validateEmail, validatePassword, validateTeamUid, validateTeamRole, validateTeamEmail, validateTeamName } from '../validators.js';
import { isAdminRole, isOwnerRole, googleFallbackName, needsLogin, postLoginPath } from '../authHelpers.js';

describe('validateEmail', () => {
  it('accepts normal addresses', () => {
    expect(validateEmail('asha@example.com')).toBeNull();
    expect(validateEmail('  a.b+c@shop.co.in ')).toBeNull();
  });
  it('rejects empty and malformed addresses', () => {
    expect(validateEmail('')).toMatch(/email/i);
    expect(validateEmail('not-an-email')).toMatch(/valid email/i);
    expect(validateEmail('a@b')).toMatch(/valid email/i);
    expect(validateEmail('a b@c.com')).toMatch(/valid email/i);
  });
});

describe('validatePassword', () => {
  it('requires at least 8 characters', () => {
    expect(validatePassword('short')).toMatch(/8 characters/);
    expect(validatePassword('1234567')).toMatch(/8 characters/);
    expect(validatePassword('12345678')).toBeNull();
    expect(validatePassword('a much longer password')).toBeNull();
  });
});

describe('team validators (Part A2)', () => {
  it('UID must be 20-128 alphanumerics', () => {
    expect(validateTeamUid('a'.repeat(20))).toBeNull();
    expect(validateTeamUid('Ab3'.repeat(10))).toBeNull();
    expect(validateTeamUid('short')).toMatch(/UID/);
    expect(validateTeamUid('has-dash-' + 'x'.repeat(20))).toMatch(/UID/);
    expect(validateTeamUid('')).toMatch(/paste/i);
  });
  it('role must be owner or staff', () => {
    expect(validateTeamRole('owner')).toBeNull();
    expect(validateTeamRole('staff')).toBeNull();
    expect(validateTeamRole('removed')).toMatch(/owner or staff/);
    expect(validateTeamRole('')).toMatch(/owner or staff/);
  });
  it('email optional but valid when given; name max 60', () => {
    expect(validateTeamEmail('')).toBeNull();
    expect(validateTeamEmail('a@b.com')).toBeNull();
    expect(validateTeamEmail('nope')).toMatch(/valid email/i);
    expect(validateTeamName('x'.repeat(60))).toBeNull();
    expect(validateTeamName('x'.repeat(61))).toMatch(/60/);
  });
});

describe('admin role check (Part A1)', () => {
  it('owner and staff pass; removed and anything else fail', () => {
    expect(isAdminRole('owner')).toBe(true);
    expect(isAdminRole('staff')).toBe(true);
    expect(isAdminRole('removed')).toBe(false);
    expect(isAdminRole('')).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
    expect(isAdminRole('Owner')).toBe(false);
  });
  it('isOwnerRole only for owner', () => {
    expect(isOwnerRole('owner')).toBe(true);
    expect(isOwnerRole('staff')).toBe(false);
  });
});

describe('googleFallbackName', () => {
  it('uses the Google display name when usable', () => {
    expect(googleFallbackName('Asha Patil', 'asha@example.com')).toBe('Asha Patil');
    expect(googleFallbackName('  Asha   Patil ', 'asha@example.com')).toBe('Asha Patil');
  });
  it('falls back to the email prefix when the name is too short', () => {
    expect(googleFallbackName('', 'asha.patil@example.com')).toBe('asha.patil');
    expect(googleFallbackName('A', 'asha@example.com')).toBe('asha');
    expect(googleFallbackName(null, null)).toBe('Customer');
  });
  it('trims to 60 characters', () => {
    expect(googleFallbackName('x'.repeat(80), 'a@b.com')).toHaveLength(60);
  });
});

describe('needsLogin route helper', () => {
  const verified = { user: { uid: 'u1' }, isVerified: true, profile: { name: 'Asha' }, profileLoaded: true };
  it('signed-out visitor needs login', () => {
    expect(needsLogin({ user: null })).toBe(true);
    expect(needsLogin({})).toBe(true);
  });
  it('unverified signed-in user needs login (verify screen)', () => {
    expect(needsLogin({ user: { uid: 'u' }, isVerified: false, profile: {}, profileLoaded: true })).toBe(true);
  });
  it('verified user with profile does not', () => {
    expect(needsLogin(verified)).toBe(false);
  });
  it('still-loading profile does not redirect yet', () => {
    expect(needsLogin({ user: { uid: 'u' }, isVerified: true, profile: null, profileLoaded: false })).toBe(false);
  });
  it('verified user without profile needs login', () => {
    expect(needsLogin({ user: { uid: 'u' }, isVerified: true, profile: null, profileLoaded: true })).toBe(true);
  });
});

describe('postLoginPath', () => {
  it('honours remembered same-origin targets only', () => {
    expect(postLoginPath('/cart')).toBe('/cart');
    expect(postLoginPath({ pathname: '/orders' })).toBe('/orders');
    expect(postLoginPath({ pathname: '/pay/DHK-ABCDEF', search: '' })).toBe('/pay/DHK-ABCDEF');
    expect(postLoginPath(null)).toBe('/');
    expect(postLoginPath('//evil.example')).toBe('/');
    expect(postLoginPath('/login')).toBe('/');
  });
});
