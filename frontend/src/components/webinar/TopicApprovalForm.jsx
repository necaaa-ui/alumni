import React, { useState, useEffect } from 'react';
import { CheckCircle, Eye, X, ChevronDown, ChevronUp } from 'lucide-react';
import { FaFileExport } from "react-icons/fa";
import stringSimilarity from 'string-similarity';
import Popup from './Popup';
import './Common.css';
import './TopicApprovalForm.css';
import '../WebinarDashboard.css';

// API Base URL from environment variable
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TopicApprovalForm() {
  // Admin-only guard: prevents coordinators/students from seeing/using topic approval UI.
  // NOTE: If your app already passes a role prop, wire it here instead of using localStorage.
  const [isAdmin, setIsAdmin] = useState(() => {
    const role = localStorage.getItem('role');
    const email = localStorage.getItem('userEmail');
    return role === 'admin' || email === 'admin';
  });

  useEffect(() => {
    const role = localStorage.getItem('role');
    const email = localStorage.getItem('userEmail');
    setIsAdmin(role === 'admin' || email === 'admin');
  }, []);

  const [selectedPhase, setSelectedPhase] = useState('');
  const [isPhaseDropdownOpen, setIsPhaseDropdownOpen] = useState(false);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isApprovalPopupVisible, setIsApprovalPopupVisible] = useState(false);
  const [approvalPopupMessage, setApprovalPopupMessage] = useState('');
  const [phases, setPhases] = useState([]);
  const [phasesLoading, setPhasesLoading] = useState(true);

  // Fetch all phases on component mount
  useEffect(() => {
    const fetchPhases = async () => {
      try {
        setPhasesLoading(true);
        const [phasesResponse, currentPhaseResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/phases`),
          fetch(`${API_BASE_URL}/api/current-phase`)
        ]);
        const [phasesData, currentPhaseData] = await Promise.all([
          phasesResponse.json(),
          currentPhaseResponse.json()
        ]);
        const phasesArray = phasesData.phases || (Array.isArray(phasesData) ? phasesData : []);
        if (Array.isArray(phasesArray) && phasesArray.length > 0) {
          const phaseNames = phasesArray.map(phase => `Phase ${phase.phaseId}`).sort((a, b) => parseInt(a.split(' ')[1]) - parseInt(b.split(' ')[1]));
          const currentPhaseName = currentPhaseData?.phaseId ? `Phase ${currentPhaseData.phaseId}` : '';
          const currentPhaseNumber = currentPhaseData?.phaseId ? Number(currentPhaseData.phaseId) : null;
          const availablePhaseNames = currentPhaseNumber
            ? phaseNames.filter((phaseName) => Number(phaseName.replace('Phase ', '')) <= currentPhaseNumber)
            : phaseNames;
          setPhases(availablePhaseNames);
          setSelectedPhase(availablePhaseNames.includes(currentPhaseName) ? currentPhaseName : availablePhaseNames[availablePhaseNames.length - 1]);
        }
      } catch (error) {
        console.error('Error fetching phases:', error);
      } finally {
        setPhasesLoading(false);
      }
    };
    fetchPhases();
  }, []);

  // Fetch topic approvals when selectedPhase changes
  useEffect(() => {
    if (selectedPhase) {
      fetchTopicApprovals(selectedPhase);
    }
  }, [selectedPhase]);

  const fetchTopicApprovals = async (phase = selectedPhase) => {
    try {
      setLoading(true);
      const url = phase
        ? `${API_BASE_URL}/api/topic-approvals?phase=${encodeURIComponent(phase)}`
        : `${API_BASE_URL}/api/topic-approvals`;
      const response = await fetch(url);
      const data = await response.json();
      setTopics(data.map(item => ({
        ...item,
        totalRequested: item.total_requested,
        status: item.approval
      })));
    } catch (error) {
      console.error('Error fetching topic approvals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePhaseChange = (phase) => {
    setSelectedPhase(phase);
    setIsPhaseDropdownOpen(false);
    fetchTopicApprovals(phase);
  };

  const handleApprove = async (index) => {
    const topic = topics[index];
    const newStatus = topic.status === "Approved" ? "On Hold" : "Approved";

    try {
      const response = await fetch(`${API_BASE_URL}/api/topic-approvals/${topic._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ approval: newStatus }),
      });

      if (response.ok) {
        const updatedTopics = [...topics];
        updatedTopics[index].status = newStatus;
        setTopics(updatedTopics);

        // Show approval popup
        setApprovalPopupMessage(`Topic "${topic.topic}" is now ${newStatus}.`);
        setIsApprovalPopupVisible(true);
      }
    } catch (error) {
      console.error('Error updating approval:', error);
    }
  };

  const handleView = async (topic) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/student-requests/${encodeURIComponent(topic.domain)}/${encodeURIComponent(topic.topic)}`);
      const students = await response.json();

      // Fetch member details for each student email
      const studentsWithDetails = await Promise.all(
        students.map(async (student, index) => {
          try {
            const memberResponse = await fetch(`${API_BASE_URL}/api/member-by-email?email=${encodeURIComponent(student.email)}`);
            const memberData = await memberResponse.json();

            return {
              serialNumber: index + 1,
              email: student.email,
              name: memberData.found ? memberData.name : 'N/A',
              department: memberData.found ? memberData.department : 'N/A',
              topic: student.topic,
              reason: student.reason
            };
          } catch (error) {
            console.error('Error fetching member details for email:', student.email, error);
            return {
              serialNumber: index + 1,
              email: student.email,
              name: 'N/A',
              department: 'N/A',
              topic: student.topic,
              reason: student.reason
            };
          }
        })
      );

      setSelectedTopic({
        ...topic,
        students: studentsWithDetails
      });
      setIsPopupOpen(true);
    } catch (error) {
      console.error('Error fetching student requests:', error);
    }
  };

  const exportTopicsToExcel = async () => {
    const summaryData = topics.map((item) => ({
      Domain: item.domain || '',
      Topic: item.topic || '',
      'Total Requested': item.totalRequested || '',
      Status: item.status || ''
    }));

    const xlsxModule = await import('xlsx');
    const XLSX = xlsxModule.default || xlsxModule;
    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Topic Requests');

    if (selectedTopic?.students?.length) {
      const studentDetailsData = selectedTopic.students.map((student) => ({
        'Serial Number': student.serialNumber,
        Name: student.name,
        Email: student.email,
        Department: student.department,
        Reason: student.reason
      }));
      const detailsSheet = XLSX.utils.json_to_sheet(studentDetailsData);
      XLSX.utils.book_append_sheet(workbook, detailsSheet, 'Selected Topic Details');
    }

    const fileName = `topic_requests_${selectedPhase ? selectedPhase.replace(/\s+/g, '_') : 'all'}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  return (
    <div className="student-form-page">
      <div className="form-wrapper">
        <div>
          <div className="form-header">
            <div className="icon-wrapper">
              <CheckCircle className="header-icon" />
            </div>
            <h1 className="text-2xl font-bold text-[#7d48b9] mb-4 tracking-wider topic-approval-header">Requested Topic Approval</h1>
          </div>

          {/* Export button + Phase Dropdown */}
          <div className="topic-phase-row" style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', marginRight: '10.5rem' }}>
            <button
              type="button"
              onClick={exportTopicsToExcel}
              className="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-white bg-gradient-to-r from-green-600 to-teal-500 hover:from-green-700 hover:to-teal-600 transition-all whitespace-nowrap"
            >
              Export Topics
            </button>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <select
                value={selectedPhase}
                onChange={(e) => handlePhaseChange(e.target.value)}
                className="phase-dropdown"
                style={{
                  appearance: 'none',
                  backgroundColor: 'white',
                  border: '2px solid #7c3aed',
                  borderRadius: '8px',
                  padding: '0.75rem 2.5rem 0.75rem 1rem',
                  fontSize: '1rem',
                  fontWeight: '500',
                  color: '#5b21b6',
                  cursor: 'pointer',
                  outline: 'none',
                  minWidth: '150px'
                }}
              >
                {phases.map((phase) => (
                  <option key={phase} value={phase}>
                    {phase}
                  </option>
                ))}
              </select>
              <div style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                color: '#5b21b6'
              }}>
               ▼
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-lg topic-approval-scroll-wrap" style={{ maxWidth: '80%', margin: '0 auto' }}>
            <table className="w-full topic-approval-table" style={{ borderCollapse: 'separate', borderSpacing: '0 10px', tableLayout: 'fixed', backgroundColor: 'transparent', fontSize: '1.1rem' }}>
              <thead className="bg-gradient-to-r from-purple-600 to-blue-500">
                <tr>
                  <th className="px-6 py-5 text-left text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '25%' }}>DOMAIN</th>
                  <th className="px-6 py-5 text-left text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '18%' }}>TOPIC</th>
                  <th className="px-6 py-5 text-center text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '12%' }}>TOTAL REQUESTED</th>
                  <th className="px-6 py-5 text-center text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '12%' }}>STATUS</th>
                  <th className="px-6 py-5 text-center text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '16%' }}>ACTION</th>
                  <th className="px-6 py-5 text-center text-2xl font-semibold text-white uppercase tracking-wide" style={{ width: '17%' }}>DETAILS</th>
                </tr>
              </thead>
              <tbody style={{ backgroundColor: 'transparent' }}>
                {topics.map((item, index) => (
                   
                  <tr key={index} className="hover:bg-purple-50 transition-colors " style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: 'transparent', marginBottom: '0.5rem', display: 'table-row' }}>
                    <td className="px-6 py-6  text-2xl font-medium text-gray-900" style={{ width: '25%' ,}}>{item.domain} </td>
                  <td 
  className="px-6 py-6 text-2xl text-gray-700" 
  style={{ 
    width: '18%',
    maxWidth: '180px',
    whiteSpace: 'normal',        /* allow wrapping */
    wordBreak: 'break-word',
    verticalAlign: 'top'         /* align to top when row grows tall */
  }}
>
  {item.topic}
</td>
                    <td className="px-6 py-6 text-2xl font-semibold text-center text-gray-900" style={{ width: '12%' }}>{item.totalRequested}</td>
                    <td className="px-6 py-6 text-center" style={{ width: '12%' }}>
                      <span
                        className={`inline-flex px-4 py-2 text-base font-semibold rounded-full ${
                          item.status === "Approved"
                            ? "bg-green-100 text-green-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-6 py-6 text-center" style={{ width: '16%' }}>
                      <button
                        onClick={() => handleApprove(index)}
                        disabled={item.status === "Approved"}
                        style={item.status === "Approved" ? { color: '#111111' } : undefined}
                        className={`inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-white transition-all whitespace-nowrap ${
                          item.status === "Approved"
                            ? "bg-gray-300 border-gray-400 text-gray-800 opacity-100 cursor-not-allowed"
                            : "bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-700 hover:to-blue-600"
                        }`}
                      >
                        {item.status === "Approved" ? "✓ Approved" : "✓ Approve"}
                      </button>
                    </td>
                    <td className="px-6 py-6 text-center" style={{ width: '17%' }}>
                      <button
                        onClick={() => handleView(item)}
                        className="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-white bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-700 hover:to-blue-600 transition-all whitespace-nowrap"
                      >
                        <Eye className="w-5 h-5 mr-2" />
                        View
                      </button>
                    </td>
                  </tr>
              
                  
                ))
                
                }
              </tbody>
            </table>
          </div>
          <div className="mt-6 text-center text-sm text-gray-500">
            Designed with 💜 for Alumni Network
          </div>
        </div>
      </div>

      {/* Popup */}
      {isPopupOpen && selectedTopic && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Students Requested for "{selectedTopic.topic}"</h3>
            </div>

            <div className="modal-body">
              <div className="stats-grid">
                <div className="stat">
                  <div className="label">Domain</div>
                  <div className="value">{selectedTopic.domain}</div>
                </div>
                <div className="stat">
                  <div className="label">Total Requested</div>
                  <div className="value">{selectedTopic.totalRequested}</div>
                </div>
                <div className="stat">
                  <div className="label">Status</div>
                  <div className="value">{selectedTopic.status}</div>
                </div>
              </div>

              <h4 style={{ marginTop: '24px', marginBottom: '16px', color: '#5b21b6', fontWeight: '600', fontSize: '18px' }}>Student Details</h4>

              {/* Table Header */}
              <div className="hidden md:grid md:grid-cols-5 gap-4 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold p-4 text-center" style={{ borderRadius: '8px 8px 0 0' }}>
                <div>Serial Number</div>
                <div>Name</div>
                <div>Email</div>
                <div>Department</div>
                <div>Reason</div>
              </div>

              {/* Mobile Header */}
              <div className="md:hidden bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold p-4 text-center">
                <h5 className="text-sm">Student Details</h5>
              </div>

              {/* Table Rows */}
              <div className="divide-y divide-gray-200" style={{ backgroundColor: 'white', borderRadius: '0 0 8px 8px' }}>
                {selectedTopic.students.map((student, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 items-center hover:bg-purple-50 transition-colors"
                  >
                    {/* Mobile */}
                    <div className="md:hidden space-y-2">
                      <div className="font-semibold text-purple-800">#{student.serialNumber} - {student.name}</div>
                      <div className="text-sm text-gray-700">{student.email}</div>
                      <div className="text-sm text-gray-600">Department: {student.department}</div>
                      <div className="text-sm text-gray-600">Reason: {student.reason}</div>
                    </div>

                    {/* Desktop */}
                    <div className="hidden md:block text-gray-800 font-medium text-center">{student.serialNumber}</div>
                    <div className="hidden md:block text-gray-700 text-center">{student.name}</div>
                    <div className="hidden md:block text-gray-700 text-center">{student.email}</div>
                    <div className="hidden md:block text-gray-700 text-center font-semibold">{student.department}</div>
                    <div className="hidden md:block text-gray-700 text-center">{student.reason}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setIsPopupOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Popup */}
      {isApprovalPopupVisible && (
        <Popup
          message={approvalPopupMessage}
          type="success"
          onClose={() => setIsApprovalPopupVisible(false)}
        />
      )}
    </div>
  );
}
