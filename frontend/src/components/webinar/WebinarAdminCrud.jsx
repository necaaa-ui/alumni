import React, { useCallback, useEffect, useState } from 'react';

const isLocalDev = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || (
    isLocalDev
      ? 'http://localhost:5000'
      : (typeof window !== 'undefined' ? `${window.location.origin}/alumnimain` : '/alumnimain')
  )
).replace(/\/$/, '');
const sections = [
  { id: 'phases', label: 'Phase Management' },
  { id: 'requests', label: 'Student Requests' },
  { id: 'speakers', label: 'Speaker Assignments' },
  { id: 'approvals', label: 'Topic Approvals' }
];

const emptyPhase = () => ({
  phaseId: '',
  startingDate: '',
  endingDate: '',
  conductedWebinarCount: '',
  domains: [{ department: '', domain: '', plannedWebinarCount: 1 }]
});
const emptyRequest = () => ({ email: '', domain: '', topic: '', reason: '', phaseId: '' });
const emptyApproval = () => ({ phaseId: '', domain: '', topic: '', total_requested: 0, approval: 'On Hold' });
const emptySpeaker = () => ({
  email: '',
  name: '',
  department: '',
  batch: '',
  designation: '',
  companyName: '',
  phoneNumber: '',
  speakerPhoto: '',
  domain: '',
  topic: '',
  webinarVenue: '',
  alumniCity: '',
  meetingLink: '',
  phaseId: '',
  slots: [{ webinarDate: '', deadline: '', time: '' }]
});

const dateInputValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';
const normalizeDepartment = (value) => String(value || '')
  .toLowerCase()
  .replace(/department/g, '')
  .replace(/[^a-z0-9]/g, '');
const providedPhaseSummaries = {
  1: { planned: 28, conducted: 26, postponed: 0, departments: { it: 4, aids: 2, cse: 4, mech: 4, eee: 4, ece: 4, civil: 4 } },
  2: { planned: 28, conducted: 26, postponed: 0, departments: { it: 4, aids: 2, cse: 4, mech: 4, eee: 4, ece: 4, civil: 4 } },
  3: { planned: 28, conducted: 27, postponed: 1, departments: { it: 4, aids: 4, cse: 3, mech: 4, eee: 4, ece: 4, civil: 4 } },
  4: { planned: 28, conducted: 31, postponed: 5, departments: { it: 6, aids: 5, cse: 4, mech: 4, eee: 4, ece: 4, civil: 4 } },
  5: { planned: 28, conducted: 27, postponed: 1, departments: { it: 4, aids: 4, cse: 4, mech: 4, eee: 4, ece: 3, civil: 4 } },
  6: { planned: 21, conducted: 20, postponed: 0, departments: { it: 3, cse: 3, ece: 3, mech: 3, eee: 3, civil: 3, aids: 2 } },
  7: { planned: 21, conducted: 20, postponed: 1, departments: { it: 3, cse: 3, ece: 3, mech: 3, eee: 3, civil: 3, aids: 2 } }
};
const withPhaseSummaries = (phases) => phases.map((phase) => {
  const provided = providedPhaseSummaries[phase.phaseId];
  const domains = phase.domains || [];
  const departmentConductedCounts = phase.departmentConductedCounts || domains.reduce((counts, domain) => {
    const key = normalizeDepartment(domain.department);
    if (key) counts[key] = (counts[key] || 0) + Number(domain.conductedWebinarCount || 0);
    return counts;
  }, {});
  const calculatedConductedWebinarCount = phase.calculatedConductedWebinarCount ??
    domains.reduce((total, domain) => total + Number(domain.conductedWebinarCount || 0), 0);
  const postponedWebinarCount = phase.postponedWebinarCount ??
    domains.reduce((total, domain) => total + Number(domain.postponedWebinarCount || 0), 0);

  if (provided) {
    return {
      ...phase,
      plannedWebinarCount: provided.planned,
      calculatedConductedWebinarCount: provided.conducted,
      displayedConductedWebinarCount: provided.conducted,
      postponedWebinarCount: provided.postponed,
      departmentConductedCounts: provided.departments,
      summarySource: 'provided'
    };
  }

  return {
    ...phase,
    plannedWebinarCount: phase.plannedWebinarCount ??
      domains.reduce((total, domain) => total + Number(domain.plannedWebinarCount ?? 1), 0),
    calculatedConductedWebinarCount,
    displayedConductedWebinarCount: phase.displayedConductedWebinarCount ??
      phase.conductedWebinarCount ?? calculatedConductedWebinarCount,
    postponedWebinarCount,
    departmentConductedCounts,
    summarySource: phase.summarySource || 'calculated'
  };
});

const normalizeEmail = (value) => {
  const candidate = String(value || '').trim();
  if (!candidate || candidate.includes('@')) return candidate;
  try {
    const decoded = decodeURIComponent(atob(decodeURIComponent(candidate)));
    return decoded.includes('@') ? decoded : candidate;
  } catch {
    return candidate;
  }
};

export default function WebinarAdminCrud({ initialEmail = '' }) {
  const adminEmail = normalizeEmail(
    initialEmail || (typeof window !== 'undefined' ? localStorage.getItem('userEmail') : '')
  ).toLowerCase();
  const [activeSection, setActiveSection] = useState('phases');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [phases, setPhases] = useState([]);
  const [requests, setRequests] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [phaseDraft, setPhaseDraft] = useState(emptyPhase);
  const [editingPhase, setEditingPhase] = useState(null);
  const [requestDraft, setRequestDraft] = useState(emptyRequest);
  const [editingRequest, setEditingRequest] = useState(null);
  const [speakerDraft, setSpeakerDraft] = useState(emptySpeaker);
  const [editingSpeaker, setEditingSpeaker] = useState(null);
  const [approvalDraft, setApprovalDraft] = useState(emptyApproval);
  const [editingApproval, setEditingApproval] = useState(null);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_BASE_URL}/api/webinar-admin${path}`, {
      ...options,
      headers: {
        ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(adminEmail ? { 'x-admin-email': adminEmail } : {}),
        ...options.headers
      }
    });

    const body = await response.text();
    let data = {};
    try {
      data = body ? JSON.parse(body) : {};
    } catch {
      throw new Error(response.status === 404
        ? 'The running backend does not have the Admin CRUD API yet. Restart it from the backend folder, then refresh this page.'
        : `Admin API returned ${response.status} with a non-JSON response.`);
    }

    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }, [adminEmail]);

  const loadSection = useCallback(async (sectionId) => {
    if (!adminEmail) return;
    await Promise.resolve();
    setLoading(true);
    setError('');
    try {
      if (sectionId === 'phases') {
        const data = await request('/phases');
        setPhases(withPhaseSummaries(data.phases || []));
      } else if (sectionId === 'requests') {
        const [data, phaseData] = await Promise.all([
          request('/student-requests'),
          request('/phases')
        ]);
        setRequests(data.requests || []);
        setPhases(withPhaseSummaries(phaseData.phases || []));
      } else if (sectionId === 'speakers') {
        const [speakerData, phaseData] = await Promise.all([
          request('/speakers'),
          request('/phases')
        ]);
        setSpeakers(speakerData.speakers || []);
        setPhases(withPhaseSummaries(phaseData.phases || []));
      } else if (sectionId === 'approvals') {
        const [approvalData, phaseData] = await Promise.all([
          request('/topic-approvals'),
          request('/phases')
        ]);
        setApprovals(approvalData.approvals || []);
        setPhases(withPhaseSummaries(phaseData.phases || []));
      }
      setAccessGranted(true);
    } catch (loadError) {
      setAccessGranted(false);
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [adminEmail, request]);

  useEffect(() => {
    Promise.resolve().then(() => loadSection(activeSection));
  }, [activeSection, loadSection]);

  const runSave = async (path, method, data, reset, sectionId = activeSection) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request(path, { method, body: JSON.stringify(data) });
      reset();
      setNotice('Changes saved.');
      await loadSection(sectionId);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const runDelete = async (path, confirmation, sectionId = activeSection) => {
    if (!window.confirm(confirmation)) return;
    setError('');
    setNotice('');
    try {
      await request(path, { method: 'DELETE' });
      setNotice('Record deleted.');
      await loadSection(sectionId);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const setDomainField = (index, field, value) => {
    setPhaseDraft((current) => ({
      ...current,
      domains: current.domains.map((domain, domainIndex) => (
        domainIndex === index ? { ...domain, [field]: value } : domain
      ))
    }));
  };

  const savePhase = (event) => {
    event.preventDefault();
    const payload = {
      ...phaseDraft,
      phaseId: Number(phaseDraft.phaseId),
      conductedWebinarCount: phaseDraft.conductedWebinarCount === ''
        ? null
        : Number(phaseDraft.conductedWebinarCount),
      domains: phaseDraft.domains.map((domain) => ({
        ...domain,
        plannedWebinarCount: Number(domain.plannedWebinarCount)
      }))
    };
    const path = editingPhase ? `/phases/${editingPhase}` : '/phases';
    runSave(path, editingPhase ? 'PUT' : 'POST', payload, () => {
      setPhaseDraft(emptyPhase());
      setEditingPhase(null);
    });
  };

  const editPhase = (phase) => {
    setEditingPhase(phase.phaseId);
    setPhaseDraft({
      phaseId: String(phase.phaseId),
      startingDate: dateInputValue(phase.startingDate),
      endingDate: dateInputValue(phase.endingDate),
      conductedWebinarCount: phase.conductedWebinarCount ?? '',
      domains: (phase.domains || []).map((domain) => ({
        department: domain.department || '',
        domain: domain.domain || '',
        plannedWebinarCount: domain.plannedWebinarCount ?? 1
      }))
    });
    setNotice('');
  };

  const saveRequest = (event) => {
    event.preventDefault();
    const path = editingRequest ? `/student-requests/${editingRequest}` : '/student-requests';
    runSave(path, editingRequest ? 'PUT' : 'POST', {
      ...requestDraft,
      phaseId: Number(requestDraft.phaseId)
    }, () => {
      setRequestDraft(emptyRequest());
      setEditingRequest(null);
    });
  };

  const editRequest = (item) => {
    setEditingRequest(item._id);
    setRequestDraft({
      email: item.email || '',
      domain: item.domain || '',
      topic: item.topic || '',
      reason: item.reason || '',
      phaseId: String(item.phaseId || '')
    });
  };

  const saveApproval = (event) => {
    event.preventDefault();
    const path = editingApproval ? `/topic-approvals/${editingApproval}` : '/topic-approvals';
    runSave(path, editingApproval ? 'PUT' : 'POST', {
      ...approvalDraft,
      phaseId: Number(approvalDraft.phaseId),
      total_requested: Number(approvalDraft.total_requested)
    }, () => {
      setApprovalDraft(emptyApproval());
      setEditingApproval(null);
    });
  };

  const editApproval = (item) => {
    setEditingApproval(item._id);
    setApprovalDraft({
      phaseId: String(item.phaseId),
      domain: item.domain || '',
      topic: item.topic || '',
      total_requested: item.total_requested ?? 0,
      approval: item.approval || 'On Hold'
    });
  };

  const setSpeakerField = (field, value) => {
    setSpeakerDraft((current) => ({ ...current, [field]: value }));
  };

  const setSpeakerSlotField = (index, field, value) => {
    setSpeakerDraft((current) => ({
      ...current,
      slots: current.slots.map((slot, slotIndex) => (
        slotIndex === index ? { ...slot, [field]: value } : slot
      ))
    }));
  };

  const saveSpeaker = (event) => {
    event.preventDefault();
    const path = editingSpeaker ? `/speakers/${editingSpeaker}` : '/speakers';
    runSave(path, editingSpeaker ? 'PUT' : 'POST', {
      ...speakerDraft,
      phaseId: Number(speakerDraft.phaseId),
      slots: speakerDraft.slots.map((slot) => ({
        ...slot,
        webinarDate: slot.webinarDate,
        deadline: slot.deadline
      }))
    }, () => {
      setSpeakerDraft(emptySpeaker());
      setEditingSpeaker(null);
    });
  };

  const editSpeaker = (speaker) => {
    setEditingSpeaker(speaker._id);
    setSpeakerDraft({
      ...emptySpeaker(),
      ...speaker,
      phaseId: String(speaker.phaseId),
      speakerPhoto: speaker.speakerPhoto || '',
      slots: (speaker.slots || []).map((slot) => ({
        webinarDate: dateInputValue(slot.webinarDate),
        deadline: dateInputValue(slot.deadline),
        time: slot.time || ''
      }))
    });
  };

  const uploadSpeakerPhoto = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 50 * 1024) {
      setError('Choose an image that is 50 KB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSpeakerField('speakerPhoto', String(reader.result || ''));
    reader.onerror = () => setError('Unable to read the selected image.');
    reader.readAsDataURL(file);
  };

  const fieldStyle = { width: '100%', padding: '0.65rem', border: '1px solid #cbd5e1', borderRadius: '6px' };
  const buttonStyle = { border: 0, borderRadius: '6px', padding: '0.6rem 0.9rem', cursor: 'pointer' };
  const tableStyle = { width: '100%', borderCollapse: 'collapse', minWidth: '650px' };
  const cellStyle = { padding: '0.65rem', borderBottom: '1px solid #e2e8f0', textAlign: 'left', verticalAlign: 'top' };
  const formGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.8rem', marginBottom: '1rem' };
  const phaseDepartments = [...new Map(
    phases.flatMap((phase) => (phase.domains || []).map((domain) => {
      const key = normalizeDepartment(domain.department);
      return [key, domain.department];
    }))
  ).values()];

  return (
    <section className="form-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <h2 style={{ color: '#5b21b6', margin: 0 }}>Admin Data Management</h2>
        <span style={{ color: '#475569' }}>{adminEmail || 'Admin coordinator not identified'}</span>
      </div>
      <nav aria-label="Admin data modules" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', margin: '1rem 0' }}>
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => { setActiveSection(section.id); setError(''); setNotice(''); }}
            aria-pressed={activeSection === section.id}
            style={{ ...buttonStyle, color: 'white', background: activeSection === section.id ? '#6d28d9' : '#8b5cf6' }}
          >
            {section.label}
          </button>
        ))}
      </nav>
      {!adminEmail && <p role="alert" style={{ color: '#b91c1c' }}>Could not identify the admin coordinator from the existing dashboard session.</p>}
      {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#166534' }}>{notice}</p>}
      {loading ? <p>Loading records…</p> : !accessGranted ? null : (
        <>
          {activeSection === 'phases' && (
            <>
              <form onSubmit={savePhase}>
                <h3>{editingPhase ? `Edit Phase ${editingPhase}` : 'Create Phase'}</h3>
                <div style={formGridStyle}>
                  <label>Phase ID<input required disabled={Boolean(editingPhase)} type="number" min="1" value={phaseDraft.phaseId} onChange={(event) => setPhaseDraft({ ...phaseDraft, phaseId: event.target.value })} style={fieldStyle} /></label>
                  <label>Starting date<input required type="date" value={phaseDraft.startingDate} onChange={(event) => setPhaseDraft({ ...phaseDraft, startingDate: event.target.value })} style={fieldStyle} /></label>
                  <label>Ending date<input required type="date" value={phaseDraft.endingDate} onChange={(event) => setPhaseDraft({ ...phaseDraft, endingDate: event.target.value })} style={fieldStyle} /></label>
                  <label>Total conducted webinars<input type="number" min="0" step="1" value={phaseDraft.conductedWebinarCount} onChange={(event) => setPhaseDraft({ ...phaseDraft, conductedWebinarCount: event.target.value })} style={fieldStyle} /><small>Leave blank to use the calculated total.</small></label>
                </div>
                <h4>Domains and webinar targets</h4>
                {phaseDraft.domains.map((domain, index) => (
                  <div key={index} style={{ ...formGridStyle, borderBottom: '1px solid #e2e8f0', paddingBottom: '0.8rem' }}>
                    <label>Department<input required value={domain.department} onChange={(event) => setDomainField(index, 'department', event.target.value)} style={fieldStyle} /></label>
                    <label>Domain<input required value={domain.domain} onChange={(event) => setDomainField(index, 'domain', event.target.value)} style={fieldStyle} /></label>
                    <label>Planned webinars<input required type="number" min="1" step="1" value={domain.plannedWebinarCount} onChange={(event) => setDomainField(index, 'plannedWebinarCount', event.target.value)} style={fieldStyle} /></label>
                    <button type="button" disabled={phaseDraft.domains.length <= 1} onClick={() => setPhaseDraft({ ...phaseDraft, domains: phaseDraft.domains.filter((_, domainIndex) => domainIndex !== index) })} style={{ ...buttonStyle, alignSelf: 'end', background: '#fee2e2', color: '#991b1b' }}>Remove domain</button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.2rem' }}>
                  <button type="button" onClick={() => setPhaseDraft({ ...phaseDraft, domains: [...phaseDraft.domains, { department: '', domain: '', plannedWebinarCount: 1 }] })} style={{ ...buttonStyle, background: '#ede9fe' }}>Add domain</button>
                  <button type="submit" disabled={saving} className="submit-btn">{saving ? 'Saving…' : editingPhase ? 'Save phase changes' : 'Create phase'}</button>
                  {editingPhase && <button type="button" onClick={() => { setEditingPhase(null); setPhaseDraft(emptyPhase()); }} style={{ ...buttonStyle, background: '#e2e8f0' }}>Cancel</button>}
                </div>
              </form>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ ...tableStyle, minWidth: `${Math.max(800, 700 + phaseDepartments.length * 90)}px` }}>
                  <thead><tr>
                    {['Phase', 'Dates', 'Planned', 'Conducted', 'Postponed'].map((label) => (
                      <th key={label} style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{label}</th>
                    ))}
                    {phaseDepartments.map((department) => (
                      <th
                        key={normalizeDepartment(department)}
                        style={{ ...cellStyle, whiteSpace: 'nowrap', textAlign: 'center' }}
                        title={`${department}: conducted webinars`}
                      >
                        {department}
                      </th>
                    ))}
                    <th style={{ ...cellStyle, whiteSpace: 'nowrap' }}>Actions</th>
                  </tr></thead>
                  <tbody>{phases.map((phase) => (
                    <tr key={phase.phaseId}>
                      <td style={cellStyle}>{phase.phaseId}</td>
                      <td style={cellStyle}>{dateInputValue(phase.startingDate)} – {dateInputValue(phase.endingDate)}</td>
                      <td style={{ ...cellStyle, textAlign: 'center' }}>{phase.plannedWebinarCount ?? 0}</td>
                      <td
                        style={{ ...cellStyle, textAlign: 'center' }}
                        title={phase.summarySource === 'provided'
                          ? 'From the figures provided'
                          : phase.conductedWebinarCount == null
                            ? 'Calculated from webinar records'
                            : `Admin override; webinar records show ${phase.calculatedConductedWebinarCount ?? 0}`}
                      >
                        {phase.displayedConductedWebinarCount ?? 0}
                      </td>
                      <td style={{ ...cellStyle, textAlign: 'center' }}>{phase.postponedWebinarCount ?? 0}</td>
                      {phaseDepartments.map((department) => (
                        <td key={normalizeDepartment(department)} style={{ ...cellStyle, textAlign: 'center' }}>
                          {phase.departmentConductedCounts?.[normalizeDepartment(department)] ?? 0}
                        </td>
                      ))}
                      <td style={cellStyle}>
                        <button type="button" onClick={() => editPhase(phase)} style={{ ...buttonStyle, background: '#ede9fe', marginRight: '0.4rem' }}>Edit</button>
                        <button type="button" onClick={() => runDelete(`/phases/${phase.phaseId}`, `Delete Phase ${phase.phaseId}? Phases with related records cannot be deleted.`)} style={{ ...buttonStyle, background: '#fee2e2', color: '#991b1b' }}>Delete</button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}

          {activeSection === 'requests' && (
            <>
              <form onSubmit={saveRequest}>
                <h3>{editingRequest ? 'Edit Student Request' : 'Create Student Request'}</h3>
                <div style={formGridStyle}>
                  <label>Email<input required type="email" value={requestDraft.email} onChange={(event) => setRequestDraft({ ...requestDraft, email: event.target.value })} style={fieldStyle} /></label>
                  <label>Phase<select required value={requestDraft.phaseId} onChange={(event) => setRequestDraft({ ...requestDraft, phaseId: event.target.value })} style={fieldStyle}><option value="">Select phase</option>{phases.map((phase) => <option key={phase.phaseId} value={phase.phaseId}>Phase {phase.phaseId}</option>)}</select></label>
                  <label>Domain<input required value={requestDraft.domain} onChange={(event) => setRequestDraft({ ...requestDraft, domain: event.target.value })} style={fieldStyle} /></label>
                  <label>Topic<input required value={requestDraft.topic} onChange={(event) => setRequestDraft({ ...requestDraft, topic: event.target.value })} style={fieldStyle} /></label>
                  <label style={{ gridColumn: '1 / -1' }}>Reason<textarea required value={requestDraft.reason} onChange={(event) => setRequestDraft({ ...requestDraft, reason: event.target.value })} style={{ ...fieldStyle, minHeight: '80px' }} /></label>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem' }}>
                  <button type="submit" disabled={saving} className="submit-btn">{saving ? 'Saving…' : editingRequest ? 'Save request' : 'Create request'}</button>
                  {editingRequest && <button type="button" onClick={() => { setEditingRequest(null); setRequestDraft(emptyRequest()); }} style={{ ...buttonStyle, background: '#e2e8f0' }}>Cancel</button>}
                </div>
              </form>
              <div style={{ overflowX: 'auto' }}><table style={tableStyle}>
                <thead><tr>{['Phase', 'Email', 'Domain', 'Topic', 'Reason', 'Actions'].map((label) => <th key={label} style={cellStyle}>{label}</th>)}</tr></thead>
                <tbody>{requests.map((item) => (
                  <tr key={item._id}>
                    <td style={cellStyle}>{item.phaseId}</td><td style={cellStyle}>{item.email}</td><td style={cellStyle}>{item.domain}</td><td style={cellStyle}>{item.topic}</td><td style={cellStyle}>{item.reason}</td>
                    <td style={cellStyle}><button type="button" onClick={() => editRequest(item)} style={{ ...buttonStyle, background: '#ede9fe', marginRight: '0.4rem' }}>Edit</button><button type="button" onClick={() => runDelete(`/student-requests/${item._id}`, 'Delete this student request? Its topic request count will be recalculated.')} style={{ ...buttonStyle, background: '#fee2e2', color: '#991b1b' }}>Delete</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            </>
          )}

          {activeSection === 'speakers' && (
            <>
              <form onSubmit={saveSpeaker}>
                <h3>{editingSpeaker ? 'Edit Speaker Assignment' : 'Create Speaker Assignment'}</h3>
                <div style={formGridStyle}>
                  {[
                    ['email', 'Email'], ['name', 'Name'], ['department', 'Department'], ['batch', 'Batch'],
                    ['designation', 'Designation'], ['companyName', 'Company'], ['phoneNumber', 'Phone'],
                    ['domain', 'Domain'], ['topic', 'Topic'], ['webinarVenue', 'Venue'],
                    ['alumniCity', 'City'], ['meetingLink', 'Meeting link']
                  ].map(([field, label]) => (
                    <label key={field}>{label}<input required={field !== 'department' && field !== 'batch'} value={speakerDraft[field] || ''} onChange={(event) => setSpeakerField(field, event.target.value)} style={fieldStyle} /></label>
                  ))}
                  <label>Phase<select required value={speakerDraft.phaseId} onChange={(event) => setSpeakerField('phaseId', event.target.value)} style={fieldStyle}><option value="">Select phase</option>{phases.map((phase) => <option key={phase.phaseId} value={phase.phaseId}>Phase {phase.phaseId}</option>)}</select></label>
                  <label>Speaker image<input type="file" accept="image/*" onChange={(event) => uploadSpeakerPhoto(event.target.files?.[0])} style={fieldStyle} />{speakerDraft.speakerPhoto && <small>Image selected / existing image retained</small>}</label>
                </div>
                <h4>Webinar schedule</h4>
                {speakerDraft.slots.map((slot, index) => (
                  <div key={index} style={formGridStyle}>
                    <label>Webinar date<input required type="date" value={dateInputValue(slot.webinarDate)} onChange={(event) => setSpeakerSlotField(index, 'webinarDate', event.target.value)} style={fieldStyle} /></label>
                    <label>Registration deadline<input required type="date" value={dateInputValue(slot.deadline)} onChange={(event) => setSpeakerSlotField(index, 'deadline', event.target.value)} style={fieldStyle} /></label>
                    <label>Time<input required value={slot.time} onChange={(event) => setSpeakerSlotField(index, 'time', event.target.value)} style={fieldStyle} /></label>
                    <button type="button" disabled={speakerDraft.slots.length <= 1} onClick={() => setSpeakerDraft({ ...speakerDraft, slots: speakerDraft.slots.filter((_, slotIndex) => slotIndex !== index) })} style={{ ...buttonStyle, alignSelf: 'end', background: '#fee2e2', color: '#991b1b' }}>Remove slot</button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem' }}>
                  <button type="button" onClick={() => setSpeakerDraft({ ...speakerDraft, slots: [...speakerDraft.slots, { webinarDate: '', deadline: '', time: '' }] })} style={{ ...buttonStyle, background: '#ede9fe' }}>Add slot</button>
                  <button type="submit" disabled={saving} className="submit-btn">{saving ? 'Saving…' : editingSpeaker ? 'Save assignment' : 'Create assignment'}</button>
                  {editingSpeaker && <button type="button" onClick={() => { setEditingSpeaker(null); setSpeakerDraft(emptySpeaker()); }} style={{ ...buttonStyle, background: '#e2e8f0' }}>Cancel</button>}
                </div>
              </form>
              <div style={{ overflowX: 'auto' }}><table style={tableStyle}>
                <thead><tr>{['Phase', 'Speaker', 'Email', 'Topic', 'Domain', 'Slots', 'Actions'].map((label) => <th key={label} style={cellStyle}>{label}</th>)}</tr></thead>
                <tbody>{speakers.map((speaker) => (
                  <tr key={speaker._id}>
                    <td style={cellStyle}>{speaker.phaseId}</td><td style={cellStyle}>{speaker.name}</td><td style={cellStyle}>{speaker.email}</td><td style={cellStyle}>{speaker.topic}</td><td style={cellStyle}>{speaker.domain}</td><td style={cellStyle}>{speaker.slots?.length || 0}</td>
                    <td style={cellStyle}><button type="button" onClick={() => editSpeaker(speaker)} style={{ ...buttonStyle, background: '#ede9fe', marginRight: '0.4rem' }}>Edit</button><button type="button" onClick={() => runDelete(`/speakers/${speaker._id}`, 'Archive this assignment? Its existing webinars and history will remain available.')} style={{ ...buttonStyle, background: '#fee2e2', color: '#991b1b' }}>Delete</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            </>
          )}

          {activeSection === 'approvals' && (
            <>
              <form onSubmit={saveApproval}>
                <h3>{editingApproval ? 'Edit Topic Approval' : 'Create Topic Approval'}</h3>
                <div style={formGridStyle}>
                  <label>Phase<select required value={approvalDraft.phaseId} onChange={(event) => setApprovalDraft({ ...approvalDraft, phaseId: event.target.value })} style={fieldStyle}><option value="">Select phase</option>{phases.map((phase) => <option key={phase.phaseId} value={phase.phaseId}>Phase {phase.phaseId}</option>)}</select></label>
                  <label>Domain<input required value={approvalDraft.domain} onChange={(event) => setApprovalDraft({ ...approvalDraft, domain: event.target.value })} style={fieldStyle} /></label>
                  <label>Topic<input required value={approvalDraft.topic} onChange={(event) => setApprovalDraft({ ...approvalDraft, topic: event.target.value })} style={fieldStyle} /></label>
                  <label>Total requested<input required type="number" min="0" step="1" value={approvalDraft.total_requested} onChange={(event) => setApprovalDraft({ ...approvalDraft, total_requested: event.target.value })} style={fieldStyle} /></label>
                  <label>Status<select value={approvalDraft.approval} onChange={(event) => setApprovalDraft({ ...approvalDraft, approval: event.target.value })} style={fieldStyle}><option>On Hold</option><option>Approved</option><option>Rejected</option></select></label>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem' }}>
                  <button type="submit" disabled={saving} className="submit-btn">{saving ? 'Saving…' : editingApproval ? 'Save approval' : 'Create approval'}</button>
                  {editingApproval && <button type="button" onClick={() => { setEditingApproval(null); setApprovalDraft(emptyApproval()); }} style={{ ...buttonStyle, background: '#e2e8f0' }}>Cancel</button>}
                </div>
              </form>
              <div style={{ overflowX: 'auto' }}><table style={tableStyle}>
                <thead><tr>{['Phase', 'Domain', 'Topic', 'Requested', 'Status', 'Actions'].map((label) => <th key={label} style={cellStyle}>{label}</th>)}</tr></thead>
                <tbody>{approvals.map((item) => (
                  <tr key={item._id}>
                    <td style={cellStyle}>{item.phaseId}</td><td style={cellStyle}>{item.domain}</td><td style={cellStyle}>{item.topic}</td><td style={cellStyle}>{item.total_requested}</td><td style={cellStyle}>{item.approval}</td>
                    <td style={cellStyle}><button type="button" onClick={() => editApproval(item)} style={{ ...buttonStyle, background: '#ede9fe', marginRight: '0.4rem' }}>Edit</button><button type="button" onClick={() => runDelete(`/topic-approvals/${item._id}`, 'Delete this topic approval?')} style={{ ...buttonStyle, background: '#fee2e2', color: '#991b1b' }}>Delete</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            </>
          )}
        </>
      )}
    </section>
  );
}
