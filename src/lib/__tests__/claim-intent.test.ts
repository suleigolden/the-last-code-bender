import { beforeEach, describe, expect, it } from 'vitest';
import { clearClaimIntent, rankPrefix, readClaimIntent, saveClaimIntent } from '../claim-intent';

describe('claim intent', () => {
  beforeEach(() => sessionStorage.clear());

  it('round-trips a picked rank', () => {
    saveClaimIntent({ discipline: 'Frontend', rankName: 'FirstFrontendBender' });
    expect(readClaimIntent()).toEqual({ discipline: 'Frontend', rankName: 'FirstFrontendBender' });
  });

  it('rejects values that do not match the discipline suffix', () => {
    saveClaimIntent({ discipline: 'Backend', rankName: 'FirstFrontendBender' });
    expect(readClaimIntent()).toBeNull();
  });

  it('ignores corrupt storage', () => {
    sessionStorage.setItem('claim:intent', '{nope');
    expect(readClaimIntent()).toBeNull();
  });

  it('clears the intent', () => {
    saveClaimIntent({ discipline: 'AI', rankName: 'SecondAIBender' });
    clearClaimIntent();
    expect(readClaimIntent()).toBeNull();
  });

  it('strips the discipline suffix to get the handle prefix', () => {
    expect(rankPrefix({ discipline: 'FullStack', rankName: 'TwentyFirstFullStackBender' })).toBe('TwentyFirst');
  });
});
