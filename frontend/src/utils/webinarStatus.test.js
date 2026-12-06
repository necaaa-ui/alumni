import { describe, expect, it } from 'vitest';
import { getDerivedWebinarStatus } from './webinarStatus';

const endedWebinar = {
  webinarDate: '2020-01-01',
  time: '10:00 AM',
  registeredCount: 10,
  feedbackCount: 5
};

describe('derived webinar status', () => {
  it('marks an event completed when half its registrants gave feedback and a prize winner is recorded', () => {
    expect(getDerivedWebinarStatus({
      ...endedWebinar,
      prizeWinnerEmail: 'winner@example.com'
    })).toEqual({ key: 'completed', label: 'COMPLETED' });
  });

  it('keeps an event in progress when half its registrants gave feedback but no prize winner is recorded', () => {
    expect(getDerivedWebinarStatus({
      ...endedWebinar,
      status: 'Completed'
    })).toEqual({
      key: 'in-progress',
      label: 'IN PROGRESS'
    });
  });

  it('requires at least half the registrants to submit feedback before completion', () => {
    expect(getDerivedWebinarStatus({
      ...endedWebinar,
      feedbackCount: 4,
      prizeWinnerEmail: 'winner@example.com'
    })).toEqual({
      key: 'feedback-to-be-filled',
      label: 'FEEDBACK YET TO BE FILLED'
    });
  });

  it('rounds the half-feedback threshold up for an odd registration count', () => {
    expect(getDerivedWebinarStatus({
      ...endedWebinar,
      registeredCount: 9,
      feedbackCount: 4,
      hasPrizeWinner: true
    })).toEqual({
      key: 'feedback-to-be-filled',
      label: 'FEEDBACK YET TO BE FILLED'
    });
  });
});
