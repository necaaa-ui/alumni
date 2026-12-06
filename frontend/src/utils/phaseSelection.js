const dateKey = (value) => {
  const date = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
};

export const getIndiaDateKey = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const phaseId = (phase) => Number(phase?.phaseId) || 0;

export const getDateBasedPhaseSelection = (phases, now = new Date()) => {
  const today = getIndiaDateKey(now);
  const datedPhases = (Array.isArray(phases) ? phases : [])
    .map((phase) => ({
      phase,
      start: dateKey(phase.startingDate),
      end: dateKey(phase.endingDate)
    }))
    .filter(({ start, end }) => start && end && start <= end);
  const activePhases = datedPhases
    .filter(({ start, end }) => start <= today && today <= end)
    .sort((left, right) => (
      right.start.localeCompare(left.start) || phaseId(right.phase) - phaseId(left.phase)
    ));

  if (activePhases.length) return { phase: activePhases[0].phase, status: 'active' };

  const upcomingPhases = datedPhases
    .filter(({ start }) => start > today)
    .sort((left, right) => (
      left.start.localeCompare(right.start) || phaseId(left.phase) - phaseId(right.phase)
    ));
  if (upcomingPhases.length) return { phase: upcomingPhases[0].phase, status: 'upcoming' };

  const previousPhases = datedPhases
    .filter(({ end }) => end < today)
    .sort((left, right) => (
      right.end.localeCompare(left.end) || phaseId(right.phase) - phaseId(left.phase)
    ));
  if (previousPhases.length) return { phase: previousPhases[0].phase, status: 'previous' };

  const fallbackPhase = [...(Array.isArray(phases) ? phases : [])]
    .sort((left, right) => phaseId(right) - phaseId(left))[0] || null;
  return { phase: fallbackPhase, status: fallbackPhase ? 'previous' : null };
};

export const selectPhaseForToday = (phases, now = new Date()) => (
  getDateBasedPhaseSelection(phases, now).phase
);
