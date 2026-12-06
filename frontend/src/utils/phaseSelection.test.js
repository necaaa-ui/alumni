import { describe, expect, it } from 'vitest';
import { getDateBasedPhaseSelection, getIndiaDateKey } from './phaseSelection';

const phases = [
  { phaseId: 1, startingDate: '2026-01-01T00:00:00.000Z', endingDate: '2026-01-31T00:00:00.000Z' },
  { phaseId: 2, startingDate: '2026-03-01T00:00:00.000Z', endingDate: '2026-03-31T00:00:00.000Z' },
  { phaseId: 3, startingDate: '2026-03-15T00:00:00.000Z', endingDate: '2026-04-15T00:00:00.000Z' }
];

describe('date-based phase selection', () => {
  it('uses the Asia/Kolkata calendar date for date transitions', () => {
    expect(getIndiaDateKey(new Date('2026-03-01T18:30:00.000Z'))).toBe('2026-03-02');
  });

  it('selects the active phase, including its final date', () => {
    expect(getDateBasedPhaseSelection(phases, new Date('2026-01-31T12:00:00.000Z'))).toEqual({
      phase: phases[0],
      status: 'active'
    });
  });

  it('selects the nearest upcoming phase during a date gap', () => {
    expect(getDateBasedPhaseSelection(phases, new Date('2026-02-15T12:00:00.000Z'))).toEqual({
      phase: phases[1],
      status: 'upcoming'
    });
  });

  it('selects the most recently ended phase when no future phase exists', () => {
    expect(getDateBasedPhaseSelection(phases.slice(0, 2), new Date('2026-05-01T12:00:00.000Z'))).toEqual({
      phase: phases[1],
      status: 'previous'
    });
  });

  it('chooses the phase with the latest start date when phases overlap', () => {
    expect(getDateBasedPhaseSelection(phases, new Date('2026-03-20T12:00:00.000Z'))).toEqual({
      phase: phases[2],
      status: 'active'
    });
  });
});
