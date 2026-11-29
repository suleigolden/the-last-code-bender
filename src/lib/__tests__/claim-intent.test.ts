import { beforeEach, describe, expect, it } from 'vitest';
import { composeCodeBenderHandle, validateNamePart } from '@/apps/dash-board/registration-handle';
import { clearClaimIntent, namePart, readClaimIntent, saveClaimIntent } from '../claim-intent';

describe('claim intent', () => {
  beforeEach(() => sessionStorage.clear());

  it('round-trips a picked name', () => {
    saveClaimIntent({ discipline: 'Frontend', handle: 'GoldenCodeBender' });
    expect(readClaimIntent()).toEqual({ discipline: 'Frontend', handle: 'GoldenCodeBender' });
  });

  it('rejects names without the CodeBender ending', () => {
    saveClaimIntent({ discipline: 'Backend', handle: 'Golden' });
    expect(readClaimIntent()).toBeNull();
  });

  it('ignores corrupt storage', () => {
    sessionStorage.setItem('claim:intent', '{nope');
    expect(readClaimIntent()).toBeNull();
  });

  it('clears the intent', () => {
    saveClaimIntent({ discipline: 'AI', handle: 'GoldenCodeBender' });
    clearClaimIntent();
    expect(readClaimIntent()).toBeNull();
  });

  it('gets the name part back', () => {
    expect(namePart({ discipline: 'AI', handle: 'GoldenCodeBender' })).toBe('Golden');
  });
});

describe('composeCodeBenderHandle', () => {
  it('adds CodeBender and capitalises the first letter', () => {
    expect(composeCodeBenderHandle('golden')).toBe('GoldenCodeBender');
    expect(composeCodeBenderHandle('  my-name ')).toBe('My-nameCodeBender');
  });

  it('does not double the ending', () => {
    expect(composeCodeBenderHandle('goldenCodeBender')).toBe('GoldenCodeBender');
    expect(composeCodeBenderHandle('GOLDENCODEBENDER')).toBe('GOLDENCodeBender');
  });

  it('returns empty for empty input', () => {
    expect(composeCodeBenderHandle('')).toBe('');
  });
});

describe('validateNamePart', () => {
  it('accepts normal names and rejects bad ones', () => {
    expect(validateNamePart('golden')).toBeNull();
    expect(validateNamePart('')).not.toBeNull();
    expect(validateNamePart('bad name!')).not.toBeNull();
    expect(validateNamePart('x'.repeat(23))).not.toBeNull();
    expect(validateNamePart('x'.repeat(22))).toBeNull();
  });
});
