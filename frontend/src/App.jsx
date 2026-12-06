import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from 'react';

const Home = lazy(() => import('./components/webinar/Home'));
const PlacementDashboard = lazy(() => import('./components/placement/PlacementDashboard'));
const WebinarDashboard = lazy(() => import('./components/WebinarDashboard'));
const PlacementAdminDashboard = lazy(() => import('./components/placement/AdminDashboard'));
const AssignedCompanies = lazy(() => import('./components/placement/AssignedCompanies'));
const CompanyRegistrationForm = lazy(() => import('./components/placement/CompanyRegistrationForm'));
const Companies = lazy(() => import('./components/placement/companies'));
const InterviewResults = lazy(() => import('./components/placement/InterviewResults'));
const InterviewResultsView = lazy(() => import('./components/placement/InterviewResultsView'));
const PlacementDataRequestForm = lazy(() => import('./components/placement/PlacementDataRequestForm'));
const PlacementFeedbackForm = lazy(() => import('./components/placement/PlacementFeedbackForm'));
const RequesterFeedbackForm = lazy(() => import('./components/placement/RequesterFeedbackForm'));
const AlumniFeedbackDisplay = lazy(() => import('./components/placement/AlumniFeedbackDisplay'));
const AlumniJobRequestsDisplay = lazy(() => import('./components/placement/AlumniJobRequestsDisplay'));
const WebinarAlumniFeedbackForm = lazy(() => import('./components/webinar/WebinarAlumniFeedbackForm'));
const WebinarCompletedDetailsForm = lazy(() => import('./components/webinar/WebinarCompletedDetailsForm'));
const StudentRequestForm = lazy(() => import('./components/webinar/StudentRequestForm'));
const WebinarSpeakerAssignmentForm = lazy(() => import('./components/webinar/WebinarSpeakerAssignmentForm'));
const WebinarStudentFeedbackForm = lazy(() => import('./components/webinar/WebinarStudentFeedbackForm'));
const TopicApprovalForm = lazy(() => import('./components/webinar/TopicApprovalForm'));
const WebinarCircular = lazy(() => import('./components/webinar/WebinarCircular'));
const WebinarCertificate = lazy(() => import('./components/webinar/WebinarCertificate'));
const WebinarEvents = lazy(() => import('./components/webinar/WebinarEvents'));
const Adminpage = lazy(() => import('./components/webinar/Adminpage'));
const GuestDashboard = lazy(() => import('./components/webinar/GuestDashboard'));
const WebinarDetails = lazy(() => import('./components/webinar/WebinarDetails'));
const MenteeRegistration = lazy(() => import('./components/mentorship/MenteeRegistration'));
const MentorRegistration = lazy(() => import('./components/mentorship/MentorRegistration'));
const MenteeMentorAssignment = lazy(() => import('./components/mentorship/Mentee-Mentor'));
const MentorshipSchedulingForm = lazy(() => import('./components/mentorship/Mentor_scheduling'));
const MeetingStatusUpdateForm = lazy(() => import('./components/mentorship/Meeting_Status'));
const ProgramFeedbackForm = lazy(() => import('./components/mentorship/Feedback'));
const Dashboard = lazy(() => import('./components/mentorship/Dashboard'));
const ScheduledDashboard = lazy(() => import('./components/mentorship/ScheduledDashboard'));
const LoginPage1 = lazy(() => import('./components/mentorship/LoginPage'));
const MentorshipAdminDashboard = lazy(() => import('./components/mentorship/AdminDashboard'));
const MentorshipDashboard = lazy(() => import('./components/mentorship/MentorshipDashboard'));
const LocalAdminDashboard = lazy(() => import('./components/local_administration/AdminDashboard'));
const DynamicScreen = lazy(() => import('./components/DynamicScreen'));

function App() {
  return (
    <Router basename="/alumnimain">
      <Suspense fallback={<div role="status" aria-live="polite" style={{ padding: '2rem', textAlign: 'center' }}>Loading page…</div>}>
      <Routes>
        {/* Home */}
        <Route path="/" element={<Home />} />
        
        {/* Dynamic screen IDs - handles all webinar screens via screenId */}
        <Route path="/:screenId" element={<DynamicScreen />} />
        <Route path="/webinar-details/:id/:encodedUserEmail?" element={<WebinarDetails />} />
        <Route path="/webinar-guest-dashboard" element={<GuestDashboard />} />
        <Route path="/guest-dashboard" element={<GuestDashboard />} />
        <Route path="/webinar-alumni-feedback/:email" element={<WebinarAlumniFeedbackForm />} />
        
        {/* PLACEMENT - unchanged */}
        <Route path="/placement-dashboard" element={<PlacementDashboard />} />
        <Route path="/placement/admin-dashboard" element={<PlacementAdminDashboard />} />
        <Route path="/placement/assigned-companies" element={<AssignedCompanies />} />
        <Route path="/placement/company-registration" element={<CompanyRegistrationForm />} />
        <Route path="/placement/companies" element={<Companies />} />
        <Route path="/placement/interview-results" element={<InterviewResults />} />
        <Route path="/placement/interview-results-view" element={<InterviewResultsView />} />
        <Route path="/placement/placement-data-request" element={<PlacementDataRequestForm />} />
        <Route path="/placement/feedback" element={<PlacementFeedbackForm />} />
        <Route path="/placement/requester-feedback" element={<RequesterFeedbackForm />} />
        <Route path="/placement/alumni-feedback-display" element={<AlumniFeedbackDisplay />} />
        <Route path="/placement/job-requests-display" element={<AlumniJobRequestsDisplay />} />
        
        {/* MENTORSHIP - unchanged */}
        <Route path="/login1" element={<LoginPage1 />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/menteeregistration" element={<MenteeRegistration />} />
        <Route path="/mentorregistration" element={<MentorRegistration />} />
        <Route path="/menteementor_assign" element={<MenteeMentorAssignment />} />
        <Route path="/mentor_scheduling" element={<MentorshipSchedulingForm />} />
        <Route path="/meeting_updatation" element={<MeetingStatusUpdateForm />} />
        <Route path="/program_feedback" element={<ProgramFeedbackForm />} />
        <Route path="/scheduled_dashboard" element={<ScheduledDashboard />} />
        <Route path="/admin_dashboard" element={<MentorshipAdminDashboard />} />
        <Route path="/co-ordinator" element={<MentorshipDashboard />} />
        
        {/* LOCAL ADMIN - unchanged */}
        <Route path="/local-admin" element={<LocalAdminDashboard />} />
        <Route path="/local-admin-dashboard" element={<LocalAdminDashboard />} />
      </Routes>
      </Suspense>
    </Router>
  );
}

export default App;

