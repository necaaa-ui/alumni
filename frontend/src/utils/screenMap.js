import { lazy } from 'react';
import {
  SCREEN_NAMES,
  getScreenIdByName,
  getScreenPath,
  ROLE_SCREEN_MAP,
  getScreenNameByRoleId,
} from './screenPaths';

const WebinarDashboard = lazy(() => import('../components/WebinarDashboard'));
const StudentRequestForm = lazy(() => import('../components/webinar/StudentRequestForm'));
const WebinarSpeakerAssignmentForm = lazy(() => import('../components/webinar/WebinarSpeakerAssignmentForm'));
const WebinarEvents = lazy(() => import('../components/webinar/WebinarEvents'));
const WebinarCompletedDetailsForm = lazy(() => import('../components/webinar/WebinarCompletedDetailsForm'));
const WebinarStudentFeedbackForm = lazy(() => import('../components/webinar/WebinarStudentFeedbackForm'));
const TopicApprovalForm = lazy(() => import('../components/webinar/TopicApprovalForm'));
const WebinarCircular = lazy(() => import('../components/webinar/WebinarCircular'));
const WebinarCertificate = lazy(() => import('../components/webinar/WebinarCertificate'));
const Adminpage = lazy(() => import('../components/webinar/Adminpage'));

const PlacementAdminDashboard = lazy(() => import('../components/placement/AdminDashboard'));
const AssignedCompanies = lazy(() => import('../components/placement/AssignedCompanies'));
const CompanyRegistrationForm = lazy(() => import('../components/placement/CompanyRegistrationForm'));
const Companies = lazy(() => import('../components/placement/companies'));
const InterviewResults = lazy(() => import('../components/placement/InterviewResults'));
const InterviewResultsView = lazy(() => import('../components/placement/InterviewResultsView'));
const PlacementDataRequestForm = lazy(() => import('../components/placement/PlacementDataRequestForm'));
const PlacementFeedbackForm = lazy(() => import('../components/placement/PlacementFeedbackForm'));
const RequesterFeedbackForm = lazy(() => import('../components/placement/RequesterFeedbackForm'));
const AlumniFeedbackDisplay = lazy(() => import('../components/placement/AlumniFeedbackDisplay'));
const AlumniJobRequestsDisplay = lazy(() => import('../components/placement/AlumniJobRequestsDisplay'));
const PlacementDashboard = lazy(() => import('../components/placement/PlacementDashboard'));

const MenteeRegistration = lazy(() => import('../components/mentorship/MenteeRegistration'));
const MentorRegistration = lazy(() => import('../components/mentorship/MentorRegistration'));
const MenteeMentorAssignment = lazy(() => import('../components/mentorship/Mentee-Mentor'));
const MentorshipSchedulingForm = lazy(() => import('../components/mentorship/Mentor_scheduling'));
const MeetingStatusUpdateForm = lazy(() => import('../components/mentorship/Meeting_Status'));
const ProgramFeedbackForm = lazy(() => import('../components/mentorship/Feedback'));
const Dashboard = lazy(() => import('../components/mentorship/Dashboard'));
const ScheduledDashboard = lazy(() => import('../components/mentorship/ScheduledDashboard'));
const LoginPage1 = lazy(() => import('../components/mentorship/LoginPage'));
const MentorshipAdminDashboard = lazy(() => import('../components/mentorship/AdminDashboard'));
const MentorshipDashboard = lazy(() => import('../components/mentorship/MentorshipDashboard'));

export {
  SCREEN_NAMES,
  getScreenIdByName,
  getScreenPath,
  ROLE_SCREEN_MAP,
  getScreenNameByRoleId,
};

export const SCREEN_COMPONENTS = {
  1: WebinarDashboard,
  2: StudentRequestForm,
  3: WebinarSpeakerAssignmentForm,
  4: WebinarEvents,
  6: WebinarCompletedDetailsForm,
  8: WebinarStudentFeedbackForm,
  9: TopicApprovalForm,
  10: WebinarCircular,
  11: WebinarCertificate,
  12: Adminpage,
  24: PlacementDashboard,
  30: PlacementAdminDashboard,
  31: AssignedCompanies,
  32: PlacementFeedbackForm,
  33: RequesterFeedbackForm,
  34: AlumniFeedbackDisplay,
  35: AlumniJobRequestsDisplay,
  36: CompanyRegistrationForm,
  37: Companies,
  38: InterviewResults,
  39: InterviewResultsView,
  40: PlacementDataRequestForm,
  13: MentorshipDashboard,
  14: Dashboard,
  15: MenteeRegistration,
  16: MentorRegistration,
  17: MenteeMentorAssignment,
  18: MentorshipSchedulingForm,
  19: MeetingStatusUpdateForm,
  20: ProgramFeedbackForm,
  21: ScheduledDashboard,
  22: MentorshipAdminDashboard,
  23: MentorshipDashboard,
};

export const getScreenComponent = (screenId) => {
  return SCREEN_COMPONENTS[screenId];
};

export const WEBINAR_SCREEN_IDS = {
  DASHBOARD: 1,
  STUDENT_REQUEST: 2,
  SPEAKER_ASSIGNMENT: 3,
  EVENTS: 4,
  COMPLETED_DETAILS: 6,
  STUDENT_FEEDBACK: 8,
  TOPIC_APPROVAL: 9,
  CIRCULAR: 10,
  CERTIFICATE: 11,
  ADMIN: 12,
};

export const PLACEMENT_SCREEN_IDS = {
  DASHBOARD: 24,
  ADMIN_DASHBOARD: 30,
  ASSIGNED_COMPANIES: 31,
  PLACEMENT_FEEDBACK_FORM: 32,
  REQUESTER_FEEDBACK_FORM: 33,
  ALUMNI_FEEDBACK_DISPLAY: 34,
  ALUMNI_JOB_REQUESTS_DISPLAY: 35,
  COMPANY_REGISTRATION: 36,
  COMPANIES: 37,
  INTERVIEW_RESULTS: 38,
  INTERVIEW_RESULTS_VIEW: 39,
  PLACEMENT_DATA_REQUEST: 40,
};

export const MENTORSHIP_SCREEN_IDS = {
  MENTORSHIP_DASHBOARD: 13,
  DASHBOARD: 14,
  MENTEE_REGISTRATION: 15,
  MENTOR_REGISTRATION: 16,
  MENTEE_MENTOR_ASSIGN: 17,
  MENTOR_SCHEDULING: 18,
  MEETING_UPDATION: 19,
  PROGRAM_FEEDBACK: 20,
  SCHEDULED_DASHBOARD: 21,
  ADMIN_DASHBOARD: 22,
  COORDINATOR: 23,
};

export const SCREEN_IDS = {
  ...WEBINAR_SCREEN_IDS,
  ...PLACEMENT_SCREEN_IDS,
  ...MENTORSHIP_SCREEN_IDS,
};
