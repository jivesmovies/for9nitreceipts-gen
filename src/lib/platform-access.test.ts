import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLATFORMS, PLATFORM_OPTIONS, ACCESS_OPTIONS, isPlatformAllowed, partitionPlatformOptions } from './platform-access';

describe('platform access', () => {
  it('allows every listed platform and tool when no override exists', () => {
    assert.deepEqual(DEFAULT_PLATFORMS, ACCESS_OPTIONS.map(p => p.id));
    assert.equal(ACCESS_OPTIONS.every(p => isPlatformAllowed(p.id)), true);
  });
  it('keeps the four core platforms as a selectable admin preset', () => {
    assert.deepEqual(PLATFORM_OPTIONS.slice(0, 4).map(p => p.id), ['bitcoin', 'binance', 'cashapp', 'paypal']);
  });
  it('lets an admin enable all platforms for a user', () => {
    const all = PLATFORM_OPTIONS.map(p => p.id);
    assert.equal(all.every(id => isPlatformAllowed(id, all)), true);
    assert.equal(isPlatformAllowed('coinbase', all), true);
  });
  it('lets an admin restrict even the default four', () => {
    assert.equal(isPlatformAllowed('paypal', ['paypal']), true);
    assert.equal(isPlatformAllowed('bitcoin', ['paypal']), false);
  });
  it('treats an empty selection as no platforms, not defaults', () => {
    assert.equal(isPlatformAllowed('bitcoin', []), false);
  });
  for (const feature of ['sms', 'email', 'boarding_pass']) {
    it(`allows ${feature} without an override and still respects explicit restrictions`, () => {
      assert.equal(isPlatformAllowed(feature), true);
      assert.equal(isPlatformAllowed(feature, [...DEFAULT_PLATFORMS]), true);
      assert.equal(isPlatformAllowed(feature, [feature]), true);
      assert.equal(isPlatformAllowed(feature, []), false);
      assert.equal(isPlatformAllowed(feature, ACCESS_OPTIONS.map(p => p.id)), true);
    });
  }
  it('keeps email and SMS approvals independent', () => {
    assert.equal(isPlatformAllowed('sms', ['email']), false);
    assert.equal(isPlatformAllowed('email', ['sms']), false);
  });
  it('lists accessible platforms above unavailable ones', () => {
    const { available, unavailable } = partitionPlatformOptions(PLATFORM_OPTIONS, ['paypal', 'bitcoin']);
    assert.deepEqual(available.map(p => p.id), ['bitcoin', 'paypal']);
    assert.equal(unavailable[0].id, 'binance');
    assert.equal(unavailable.some(p => p.id === 'paypal'), false);
    assert.equal(available.length + unavailable.length, PLATFORM_OPTIONS.length);
  });
  it('puts all options in the available group by default', () => {
    const { available, unavailable } = partitionPlatformOptions(PLATFORM_OPTIONS);
    assert.deepEqual(available.map(p => p.id), PLATFORM_OPTIONS.map(p => p.id));
    assert.deepEqual(unavailable, []);
  });
  it('marks every option unavailable for an empty selection', () => {
    const { available, unavailable } = partitionPlatformOptions(PLATFORM_OPTIONS, []);
    assert.deepEqual(available, []);
    assert.equal(unavailable.length, PLATFORM_OPTIONS.length);
  });
});