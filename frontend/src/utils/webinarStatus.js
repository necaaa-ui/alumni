const normalizeWebinarStatusKey = (status) => {
  const normalizedStatus = String(status || '').trim().toLowerCase();

  if (['completed', 'conducted', 'completed fully', 'completedfully'].includes(normalizedStatus)) return 'completed';
  if (['feedback to be filled', 'feedback-to-be-filled', 'feedbacktobefilled', 'feedback yet to be filled', 'feedback-yet-to-be-filled'].includes(normalizedStatus)) return 'feedback-to-be-filled';
  if (['in progress', 'in-progress', 'inprogress', 'in_progress'].includes(normalizedStatus)) return 'in-progress';
  if (['cancelled', 'cancelled / deterred', 'cancelled / deferred', 'cancelled/deterred', 'cancelled/deferred', 'deferred', 'deterred'].includes(normalizedStatus)) return 'cancelled';
  if (['postponed', 'postpone'].includes(normalizedStatus)) return 'postponed';
  return 'planned';
};

export const getDerivedWebinarStatus = (webinar, now = new Date()) => {
  const normalizedStoredStatus = normalizeWebinarStatusKey(webinar?.status);

  if (normalizedStoredStatus === 'cancelled') {
    return { key: 'deterred', label: 'DETERRED' };
  }

  if (normalizedStoredStatus === 'postponed') {
    return { key: 'postponed', label: 'POSTPONED' };
  }

  if (!webinar?.webinarDate || !webinar?.time) {
    return { key: 'planned', label: 'PLANNED' };
  }

  const webinarStart = new Date(webinar.webinarDate);
  const match = String(webinar.time).match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?/);

  if (!match || Number.isNaN(webinarStart.getTime())) {
    return { key: 'planned', label: 'PLANNED' };
  }

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2] || '0', 10);
  const period = match[3]?.toUpperCase();

  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }

  webinarStart.setHours(hours, minutes, 0, 0);
  const webinarEnd = new Date(webinarStart);
  webinarEnd.setHours(webinarEnd.getHours() + 1);

  if (now < webinarStart) {
    return { key: 'planned', label: 'PLANNED' };
  }

  if (now < webinarEnd) {
    return { key: 'in-progress', label: 'IN PROGRESS' };
  }

  const registrationCount = Math.max(0, Number(webinar.registeredCount ?? webinar.registrationCount ?? 0));
  const feedbackCount = Math.max(0, Number(webinar.feedbackCount || 0));
  const feedbackComplete = feedbackCount >= Math.ceil(registrationCount / 2);

  if (!feedbackComplete) {
    return { key: 'feedback-to-be-filled', label: 'FEEDBACK YET TO BE FILLED' };
  }

  const hasPrizeWinner = Boolean(
    webinar.hasPrizeWinner || String(webinar.prizeWinnerEmail || '').trim()
  );

  return hasPrizeWinner
    ? { key: 'completed', label: 'COMPLETED' }
    : { key: 'in-progress', label: 'IN PROGRESS' };
};
