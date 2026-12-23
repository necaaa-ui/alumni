const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const dns = require('node:dns');
require('dotenv').config();
if (process.env.DNS_SERVERS) {
  const dnsServers = process.env.DNS_SERVERS.split(',').map(server => server.trim()).filter(Boolean);
  if (!dnsServers.length) {
    throw new Error('DNS_SERVERS is set but contains no DNS servers');
  }
  dns.setServers(dnsServers);
}
const dotenv = require('dotenv');
const app = express();
const PORT = process.env.PORT || 5000;
app.use(express.json({ limit: "30mb" }));
app.use(cors());
//SSO ROUTES
const webinarSSORoutes = require('./single-sign-on/routes/webinar');
app.use('/api/webinar', webinarSSORoutes);
const placementSSORoutes = require('./single-sign-on/routes/placement');
app.use('/api/placement', placementSSORoutes);
const mentorshipSSORoutes = require('./single-sign-on/routes/mentorShip');
app.use('/api/mentorship', mentorshipSSORoutes);





// Import string-similarity
const stringSimilarity = require('string-similarity');

// Function to group topics
function groupTopics(topics) {
  let groups = [];
  topics.forEach(t => {
    let found = false;
    for (let g of groups) {
      if (stringSimilarity.compareTwoStrings(t, g[0]) > 0.6) {
        g.push(t);
        found = true;
        break;
      }
    }
    if (!found) groups.push([t]);
  });
  return groups;
}

const normalizeAttendanceHeader = (header) => (
  String(header || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
);

const getAttendanceValue = (row, acceptedHeaders) => {
  const header = Object.keys(row || {}).find(key => (
    acceptedHeaders.includes(normalizeAttendanceHeader(key))
  ));
  return header ? row[header] : undefined;
};

const parseAttendanceDurationMinutes = (value) => {
  if (typeof value === 'number') return value;

  const duration = String(value ?? '').trim();
  const timeParts = duration.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (timeParts) {
    return (
      Number(timeParts[1]) * 60 +
      Number(timeParts[2]) +
      Number(timeParts[3] || 0) / 60
    );
  }

  const unitParts = duration.match(
    /(?:(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h))?\s*(?:(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m))?\s*(?:(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s))?/i
  );
  if (unitParts && unitParts.slice(1).some(part => part !== undefined)) {
    return (
      Number(unitParts[1] || 0) * 60 +
      Number(unitParts[2] || 0) +
      Number(unitParts[3] || 0) / 60
    );
  }

  return Number.parseFloat(duration) || 0;
};

const normalizeAttendanceName = (value) => (
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
);

const findMemberEmailByName = async (memberModel, name) => {
  const normalizedName = normalizeAttendanceName(name);
  if (!normalizedName) return '';

  const escapedName = normalizedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nameRegex = new RegExp(`^${escapedName}$`, 'i');
  const member = await memberModel.findOne({
    $or: [
      { 'basic.name': nameRegex },
      { 'basic.full_name': nameRegex },
      { 'basic.fullName': nameRegex },
      { name: nameRegex },
      { full_name: nameRegex },
      { fullName: nameRegex },
      { 'personal.name': nameRegex },
      { 'personal_details.name': nameRegex },
      { 'profile.name': nameRegex }
    ]
  });

  return member?.basic?.email_id || member?.email || member?.personal?.email || member?.profile?.email || '';
};

// Import models/schemas for webinar
const MemberSchema = require('./models/Member');
const StudentFeedback = require('./models/StudentFeedback');
const StudentRequestForm = require('./models/StudentRequestForm');
const TopicApproval = require('./models/TopicApproval');
const Speaker = require('./models/Speaker');
const Webinar = require('./models/Webinar');
const RegisterSchema = require('./models/Register');
const AlumniFeedback = require('./models/AlumniFeedback');
const WebinarPhase = require('./models/WebinarPhase');
const CoordinatorModel = require('./models/Coordinator');
const CompletedWebinarDetails = require('./models/CompletedWebinarDetails');
const CompletedWebinarDocuments = require('./models/CompletedWebinarDocuments');


// Import routes for webinar
const studentFeedbackRoutes = require('./routes/studentFeedback');
const studentRequestFormRoutes = require('./routes/studentRequestForm');
const topicApprovalRoutes = require('./routes/topicApproval');
const webinarSpeakerAssignmentRoutes = require('./routes/webinarSpeakerAssignment');
const registerRoutes = require('./routes/register');
const alumniFeedbackRoutes = require('./routes/alumniFeedback');
const adminFiltersRoutes = require('./routes/adminFilters');
const coordinatorsRoutes = require('./routes/coordinators');

// Import routes for placement
const connectDB = require('./config/db');
const requesterFeedbackRoutes = require('./routes/requesterFeedback');
const companyRoutes = require('./routes/companyRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const memberRoutes = require('./routes/memberRoutes');
const jobRequestRoutes = require('./routes/jobRequests');
const companyMappingRoutes = require('./routes/companyMapping');
const authPlacementRoutes = require('./routes/authPlacement');
const authRoutes = require('./routes/auth');
// ========== IMPORT ADMIN ROUTES ==========

const adminRoutes = require('./routes/admin'); // Assuming your admin routes file is in ./routes/admin.js


// Middleware 

//Cors For Producion
// app.use(cors({ origin: ["https://necalumni.nec.edu.in", "https://necalumni.nec.edu.in/alumnimain"], credentials: true }));
app.use(express.urlencoded({ extended: true, limit: "30mb" }));

// uploads folder
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB connection for 'test' database (used by both modules)
// Remove quotes from MONGO_URI if present
let mongoURI = process.env.MONGO_URI;
if (mongoURI && (mongoURI.startsWith("'") || mongoURI.startsWith('"'))) {
  mongoURI = mongoURI.slice(1, -1);
}

if (!mongoURI) {
  console.error('❌ MONGO_URI is not defined in .env file');
  process.exit(1);
}

// Connect to main database
mongoose.connect(mongoURI)
  .then(() => console.log('✅ MongoDB connected to test database'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// Second connection for 'webinar' database
const webinarMongoURI = mongoURI.replace('/test?', '/webinar?').replace('/test', '/webinar');
const webinarConnection = mongoose.createConnection(webinarMongoURI);
webinarConnection.on('connected', () => console.log('✅ Connected to webinar database'));
webinarConnection.on('error', (err) => console.error('❌ Webinar DB connection error:', err));

const WebinarCompletedWebinarDocuments = webinarConnection.model(
  'CompletedWebinarDocuments',
  CompletedWebinarDocuments.schema,
  'completedwebinardocuments'
);

// Create models for main connection (test database)
const Member = mongoose.model('Member', MemberSchema, 'members');

// Create models for webinar connection
const WebinarStudentFeedback = webinarConnection.model('StudentFeedback', StudentFeedback.schema, 'studentfeedback');
const WebinarStudentRequestForm = webinarConnection.model('StudentRequestForm', StudentRequestForm.schema, 'StudentRequestForm');
const WebinarTopicApproval = webinarConnection.model('TopicApproval', TopicApproval.schema, 'TopicApproval');
const WebinarSpeaker = webinarConnection.model('Speaker', Speaker.schema, 'speakers');
const WebinarWebinar = webinarConnection.model('Webinar', Webinar.schema, 'webinars');
const WebinarRegister = webinarConnection.model('Register', RegisterSchema, 'register');
const WebinarCoordinator = webinarConnection.model('Coordinator', CoordinatorModel.schema, 'coordinators');
const WebinarAlumniFeedback = webinarConnection.model('AlumniFeedback', AlumniFeedback.schema, 'AlumniFeedback');
const WebinarPhaseModel = webinarConnection.model('WebinarPhase', WebinarPhase.schema, 'webinarphase');

// Domain mappings for display
const domainMappings = {
  'FULL STACK DEVELOPMENT (IT)': 'Full Stack Development (IT department)',
  'ARTIFICIAL INTELLIGENCE & DATA SCIENCE (AI & DS)': 'Artificial Intelligence & Data Science (AI & DS department)',
  'CLOUD COMPUTING (CSE)': 'Cloud Computing (CSE department)',
  'ROBOTIC AND AUTOMATION (MECH)': 'Robotic and Automation (MECH department)',
  'ELECTRICAL POWER SYSTEM (EEE)': 'Electrical Power System (EEE department)',
  'EMBEDDED SYSTEMS (ECE)': 'Embedded Systems (ECE department)',
  'STRUCTURAL ENGINEERING (CIVIL)': 'Structural Engineering (CIVIL department)'
};

// Create reverse mapping for webinar domains
const reverseDomainMappings = Object.fromEntries(
  Object.entries(domainMappings).map(([key, value]) => [value, key])
);

// Function to normalize domain to short form
function getShortDomain(domain) {
  if (reverseDomainMappings[domain]) return reverseDomainMappings[domain];
  if (domainMappings[domain]) return domain;
  // Try to remove trailing (dept) code if present
  const match = domain.match(/^(.*)\s*\([^)]+\)$/);
  if (match) {
    const stripped = match[1].trim();
    if (reverseDomainMappings[stripped]) return reverseDomainMappings[stripped];
  }
  return domain; // unknown domain, return as is
}

// Function to get the first word of a domain for comparison (case insensitive)
function getFirstWord(domain) {
  if (!domain) return '';
  return domain.split(' ')[0].toLowerCase();
}

// Attach models to app locals for use in routes
app.locals.Member = Member;
app.locals.StudentFeedback = WebinarStudentFeedback;
app.locals.StudentRequestForm = WebinarStudentRequestForm;
app.locals.TopicApproval = WebinarTopicApproval;
app.locals.Speaker = WebinarSpeaker;
app.locals.Webinar = WebinarWebinar;
app.locals.Register = WebinarRegister;
app.locals.AlumniFeedback = WebinarAlumniFeedback;
app.locals.WebinarPhase = WebinarPhaseModel;
app.locals.Coordinator = WebinarCoordinator;
app.locals.CompletedWebinarDetails = CompletedWebinarDetails;

// ========== WEBINAR ROUTES ==========
app.use('/api', studentFeedbackRoutes);
app.use('/api', studentRequestFormRoutes);
app.use('/api', topicApprovalRoutes);
app.use('/api', webinarSpeakerAssignmentRoutes);
app.use('/api/webinar-admin', require('./routes/webinarAdminCrud'));
app.use('/api', registerRoutes);
app.use('/api', alumniFeedbackRoutes);
app.use('/api', adminFiltersRoutes);
app.use('/api/coordinators', coordinatorsRoutes);

// ========== PLACEMENT ROUTES ==========
app.use("/api/company", companyRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/members", memberRoutes);
app.use("/api/job-requests", jobRequestRoutes);
app.use("/api/placement-requests", jobRequestRoutes);
app.use("/api/company-mapping", companyMappingRoutes);
app.use("/api/requester-feedback", requesterFeedbackRoutes);
app.use('/api/auth/placement', authPlacementRoutes);
app.use('/api/auth', authRoutes);
// ========== ADMIN ROUTES ==========
// Mount admin routes under /api/admin prefix
app.use('/api/admin', adminRoutes);

// ========== WEBINAR ADMIN ROUTES (MAIN FIELD EDIT) ==========
app.use('/api', require('./routes/webinarAdmin'));

// ========== COMPLETED WEBINAR DETAILS ==========
app.use('/api', require('./routes/completedWebinarDetails'));
console.log('✅ completedWebinarDetails routes mounted at /api');

// ========== COMPLETED WEBINAR DOCUMENTS (ZIP DOWNLOAD) ==========
app.use('/api', require('./routes/completedWebinarDocuments'));
console.log('✅ completedWebinarDocuments routes mounted at /api');

// Provide documents model for routes
app.locals.CompletedWebinarDocuments = WebinarCompletedWebinarDocuments;

// ========== COMPLETED WEBINAR DOCUMENTS ADMIN ========== 
app.use('/api', require('./routes/completedWebinarDocumentsAdmin'));
app.locals.CompletedWebinarDetails = CompletedWebinarDetails;
app.locals.Register = WebinarRegister;




// ========== WEBINAR API ENDPOINTS ==========

app.use("/api/screens", require("./routes/screens"));


app.use("/api/user-access", require("./routes/screens")); // Mount screens.user-access

app.use("/api", require("./routes/api"));

// API endpoint to get email suggestions
app.get('/api/emails', async (req, res) => {
  try {
    const members = await Member.find({}, 'basic.email_id');
    const emails = members
      .map(member => member.basic?.email_id)
      .filter(email => email);
    res.json(emails);
    console.log(emails);
  } catch (error) {
    console.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/hello', (req, res) => {
  res.send('Hello World!');
});

// Get names with email
app.get('/api/names', async (req, res) => {
  try {
    const members = await Member.find({}, 'basic.name basic.email_id');
    const memberData = members.map(m => ({
      name: m.basic?.name,
      email: m.basic?.email_id
    })).filter(m => m.name && m.email);
    res.json(memberData);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get mobile number suggestions
app.get('/api/mobiles', async (req, res) => {
  try {
    const members = await Member.find({}, 'contact_details.mobile');
    const mobiles = members.map(m => m.contact_details?.mobile).filter(Boolean);
    res.json(mobiles);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get member details by email for auto-fill
app.get('/api/member-by-email', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    // Case-insensitive email search
    const member = await Member.findOne({ 
      'basic.email_id': { $regex: new RegExp(`^${email}$`, 'i') }
    });
    if (!member) {
      return res.json({ found: false });
    }
    // Extract department using the existing logic
    const department = getDepartmentFromMember(member);
    // Extract batch from member data
    const batch = member.basic?.batch || member.batch || '';
    // Extract contact number from multiple possible paths
    const contact_no = member.contact_details?.mobile ||
                      member.contact_details?.phone ||
                      member.mobile ||
                      member.phone ||


          
                      member.contact ||
                      '';
    res.json({
      found: true,
      name: getMemberName(member),
      contact_no: contact_no,
      department: department || '',
      batch: batch
    });
  } catch (error) {
    console.error('Error fetching member by email:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all webinars with populated speaker data and registration count
app.get('/api/webinars', async (req, res) => {
  try {
    const webinars = await WebinarWebinar.find()
      .populate('speaker', 'name designation department batch companyName speakerPhoto email')
      .sort({ webinarDate: 1 });
    const completedDetails = await CompletedWebinarDetails.find({
      webinarId: { $in: webinars.map((webinar) => webinar._id) },
    })
      .select('webinarId prizeWinnerEmail')
      .lean();
    const prizeWinnersByWebinarId = new Map(
      completedDetails.map((details) => [String(details.webinarId), details.prizeWinnerEmail])
    );
    // Add registration count for each webinar
    const webinarsWithCount = await Promise.all(
      webinars.map(async (webinar) => {
        const registrationCount = await WebinarRegister.countDocuments({ webinarId: webinar._id });
        const feedbackCount = await WebinarStudentFeedback.countDocuments({ webinar: webinar.topic });
        const completedDoc = await CompletedWebinarDocuments.findOne({ webinarId: webinar._id }).lean();
        const hasUploads = Boolean(
          (completedDoc?.attendanceSheet && String(completedDoc.attendanceSheet).length > 0) ||
          (completedDoc?.signedReport && String(completedDoc.signedReport).length > 0) ||
          (Array.isArray(completedDoc?.eventImages) && completedDoc.eventImages.length > 0)
        );
        // Attendance sheet and signed report are required to finish webinar
        // uploads. Event images are optional in the completion form.
        const uploadsComplete = Boolean(
          completedDoc?.attendanceSheet && String(completedDoc.attendanceSheet).length > 0 &&
          completedDoc?.signedReport && String(completedDoc.signedReport).length > 0
        );
        const webinarObj = webinar.toObject();
        const prizeWinnerEmail = String(
          webinarObj.prizeWinnerEmail || prizeWinnersByWebinarId.get(String(webinar._id)) || ''
        ).trim();
        // Map domain to full name for display
        webinarObj.domain = domainMappings[webinarObj.domain] || webinarObj.domain;
        return {
          ...webinarObj,
          registeredCount: registrationCount,
          feedbackCount,
          hasPrizeWinner: Boolean(prizeWinnerEmail),
          hasUploads,
          uploadsComplete
        };
      })
    );
    res.json(webinarsWithCount);
  } catch (error) {
    console.error('Error fetching webinars:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/webinar-speaker-details', async (req, res) => {
  try {
    const webinars = await WebinarWebinar.find()
      .select('phaseId domain topic speaker alumniCity')
      .populate('speaker', 'name designation department batch companyName email phoneNumber alumniPhoneNumber')
      .sort({ webinarDate: 1 })
      .lean();

    res.json(webinars.map(webinar => ({
      ...webinar,
      domain: domainMappings[webinar.domain] || webinar.domain
    })));
  } catch (error) {
    console.error('Error fetching webinar speaker details:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get a single webinar by ID
app.get('/api/webinars/:id', async (req, res) => {
  try {
    const webinar = await WebinarWebinar.findById(req.params.id)
      .populate('speaker', 'name designation department batch companyName speakerPhoto email');
    if (!webinar) {
      return res.status(404).json({ error: 'Webinar not found' });
    }
    res.json(webinar);
  } catch (error) {
    console.error('Error fetching webinar:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update webinar with completion details
app.put('/api/webinars/:id/complete', async (req, res) => {
  try {
    const { attendedCount, prizeWinnerEmail, attendanceData, eventImages } = req.body;

    // For this completion-details table (separate collection), we also accept:
    // - attendanceSheet (base64 string)
    // - signedReport (base64 string)
    // - prizeWinnerMobile
    // - eventImages (array)
    // Since current frontend sends only attendance count + prizeWinnerEmail + eventImages base64 previews,
    // we derive missing fields as empty for now.
    const attendanceSheet = req.body.attendanceSheet ?? '';
    const signedReport = req.body.signedReport ?? '';
    const signedReportName = req.body.signedReportName ?? '';
    const normalizedPrizeWinnerEmail = (prizeWinnerEmail ?? '').trim();
    let prizeWinnerName = req.body.prizeWinnerName ?? req.body.name ?? '';
    let prizeWinnerMobile = req.body.prizeWinnerMobile ?? req.body.prizeWinnerMobileNumber ?? req.body.contact ?? '';

    if (normalizedPrizeWinnerEmail) {
      const escapedEmail = normalizedPrizeWinnerEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const prizeWinnerMember = await Member.findOne({
        'basic.email_id': { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
      });

      if (!prizeWinnerMember) {
        return res.status(400).json({ error: 'Prize winner email was not found in members collection' });
      }

      prizeWinnerName = getMemberName(prizeWinnerMember) || prizeWinnerName || '';
      prizeWinnerMobile = prizeWinnerMember.contact_details?.mobile ||
        prizeWinnerMember.contact_details?.phone ||
        prizeWinnerMember.mobile ||
        prizeWinnerMember.phone ||
        prizeWinnerMember.contact ||
        prizeWinnerMobile ||
        '';
    }

    const webinar = await WebinarWebinar.findByIdAndUpdate(
      req.params.id,
      {
        attendedCount,
        prizeWinnerEmail: normalizedPrizeWinnerEmail,
        prizeWinnerName,
        prizeWinnerMobile,
      },
      { new: true }
    );

    // Store completed webinar details in separate table (legacy)
    const CompletedWebinarDetails = req.app.locals.CompletedWebinarDetails;
    await CompletedWebinarDetails.findOneAndUpdate(
      { webinarId: req.params.id },
      {
        attendanceSheet,
        signedReport,
        signedReportName,
        eventImages: Array.isArray(eventImages) ? eventImages : [],
        attendanceCount: attendedCount ?? 0,
        prizeWinnerEmail: normalizedPrizeWinnerEmail,
        prizeWinnerName: prizeWinnerName ?? '',
        prizeWinnerMobile: prizeWinnerMobile ?? '',
      },
      { new: true, upsert: true }
    );

// Store uploaded files in new collection CompletedWebinarDocuments (WEBINAR DB)
    const normalizedEventImages = Array.isArray(eventImages) ? eventImages : [];
    const CompletedWebinarDocumentsWebinar = req.app.locals.CompletedWebinarDocuments || WebinarCompletedWebinarDocuments;

    await CompletedWebinarDocumentsWebinar.findOneAndUpdate(
      { webinarId: req.params.id },
      {
        attendanceSheet: attendanceSheet ?? '',
        signedReport: signedReport ?? '',
        signedReportName: signedReportName ?? '',
        eventImages: normalizedEventImages,
        attendanceCount: attendedCount ?? 0,
      },
      { new: true, upsert: true }
    );

    // Update webinar status
    await WebinarWebinar.findByIdAndUpdate(req.params.id, { status: 'Completed' }, { new: true });

    if (!webinar) {
      return res.status(404).json({ error: 'Webinar not found' });
    }
    // Update attended status in register collection based on attendance data
    if (attendanceData && Array.isArray(attendanceData)) {
      for (const attendee of attendanceData) {
        let attendeeEmail = getAttendanceValue(attendee, [
          'email',
          'emailaddress',
          'emailid',
          'attendeeemail',
          'participantemail',
          'useremail',
        ]);
        const attendeeName = getAttendanceValue(attendee, [
          'name',
          'fullname',
          'participantname',
          'attendeename',
          'username',
          'studentname',
        ]);
        const duration = getAttendanceValue(attendee, [
          'duration',
          'durationminutes',
          'durationmin',
          'totalduration',
          'totaldurationminutes',
          'attendanceduration',
        ]);
        if (!String(attendeeEmail || '').trim() && attendeeName) {
          attendeeEmail = await findMemberEmailByName(Member, attendeeName);
        }

        const resolvedAttendeeEmail = String(attendeeEmail || '').trim();
        if (!resolvedAttendeeEmail || duration === undefined || duration === null || duration === '') {
          continue;
        }

        const escapedEmail = resolvedAttendeeEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        await WebinarRegister.updateMany(
          {
            email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
            webinarId: req.params.id,
          },
          { attendedStatus: parseAttendanceDurationMinutes(duration) > 30 ? 'yes' : 'no' }
        );
      }
    }
    res.json(webinar);
  } catch (error) {
    console.error('Error updating webinar:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check certificate eligibility
app.get('/api/check-certificate-eligibility', async (req, res) => {
  try {
    const { email, webinarId } = req.query;
    if (!email || !webinarId) {
      return res.status(400).json({ error: 'Email and webinarId are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Keep this check aligned with the certificate download endpoint.
    const registration = await WebinarRegister.findOne({
      email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
      webinarId: webinarId,
      attendedStatus: 'yes'
    });

    res.json({
      eligible: Boolean(registration),
      reason: registration ? undefined : 'attendance-not-found',
    });
  } catch (error) {
    console.error('Error checking certificate eligibility:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download certificate
app.post('/api/download-certificate', async (req, res) => {
  try {
    const { email, webinarId } = req.body;
    if (!email || !webinarId) {
      return res.status(400).json({ error: 'Email and webinarId are required' });
    }
    // Check if user is eligible for certificate
    const normalizedEmail = String(email).trim().toLowerCase();
    const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const registration = await WebinarRegister.findOne({
      email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
      webinarId: webinarId,
      attendedStatus: 'yes'
    });
    if (!registration) {
      return res.status(403).json({ error: 'You are not eligible for this certificate' });
    }
    // Get webinar details
    const webinar = await WebinarWebinar.findById(webinarId).populate('speaker', 'name designation');
    if (!webinar) {
      return res.status(404).json({ error: 'Webinar not found' });
    }
    // Get user name from Member collection
    const member = await app.locals.Member.findOne({
      'basic.email_id': { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
    });
    const userName = member?.basic?.name || email; // Fallback to email if name not found
    // Generate PDF certificate
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape'
    });
    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="certificate_${webinar.topic.replace(/\s+/g, '_')}.pdf"`);
    // Pipe the PDF to the response
    doc.pipe(res);
    // Add background image
    const backgroundPath = path.resolve(process.cwd(), 'assets/webinarcertificategreen.jpg');
    console.log('Background image path:', backgroundPath);
    try {
      doc.image(backgroundPath, 0, 0, {
        width: doc.page.width,
        height: doc.page.height
      });
      console.log('Background image added successfully');
    } catch (error) {
      console.warn('Background image not found, proceeding without background:', error.message);
    }
    // Certificate content
    doc.fontSize(30).text('Certificate of Participation', { align: 'center' });
    doc.moveDown();
    doc.fontSize(20).text('This is to certify that', { align: 'center' });
    doc.moveDown();
    doc.fontSize(24).text(userName, { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).text(`has successfully participated in the webinar "${webinar.topic}"`, { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).text(`conducted on ${new Date(webinar.webinarDate).toLocaleDateString()}`, { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).text(`Speaker: ${webinar.speaker?.name || 'TBD'}`, { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(14).text('NEC Alumni Network', { align: 'center' });
    // Add signatures
    const alumniPresidentSignaturePath = path.join(process.cwd(), 'assets/Alumni-President-removebg-preview.png');
    const principalSignaturePath = path.join(process.cwd(), 'assets/principal-removebg-preview.png');
    console.log('Alumni President signature path:', alumniPresidentSignaturePath);
    console.log('Principal signature path:', principalSignaturePath);
    // Alumni President signature (left side)
    try {
      doc.image(alumniPresidentSignaturePath, 150, doc.page.height - 150, {
        width: 100,
        height: 60
      });
      doc.fontSize(12).text('Alumni President', 150, doc.page.height - 80, { align: 'center', width: 100 });
      console.log('Alumni President signature added successfully');
    } catch (error) {
      console.warn('Alumni President signature image not found:', error.message);
      doc.fontSize(12).text('Alumni President', 150, doc.page.height - 80, { align: 'center', width: 100 });
    }
    // Principal signature (right side)
    try {
      doc.image(principalSignaturePath, doc.page.width - 250, doc.page.height - 150, {
        width: 100,
        height: 60
      });
      doc.fontSize(12).text('Principal', doc.page.width - 250, doc.page.height - 80, { align: 'center', width: 100 });
      console.log('Principal signature added successfully');
    } catch (error) {
      console.warn('Principal signature image not found:', error.message);
      doc.fontSize(12).text('Principal', doc.page.width - 250, doc.page.height - 80, { align: 'center', width: 100 });
    }
    // Finalize the PDF
    doc.end();
  } catch (error) {
    console.error('Error generating certificate:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all speakers
app.get('/api/speakers', async (req, res) => {
  try {
    const speakers = await WebinarSpeaker.find({ isDeleted: { $ne: true } })
      .select('name designation department batch companyName domain topic phaseId email')
      .sort({ name: 1 });
    res.json(speakers);
  } catch (error) {
    console.error('Error fetching speakers:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard stats for a specific phase
app.get('/api/dashboard-stats', async (req, res) => {
  try {
    const { phase } = req.query;
    if (!phase) {
      return res.status(400).json({ error: 'Phase parameter is required' });
    }

    // Extract phaseId from phase string (e.g., "Phase 6" -> 6)
    const phaseId = parseInt(phase.replace('Phase ', ''));
    if (isNaN(phaseId)) {
      return res.status(400).json({ error: 'Invalid phase format' });
    }

    // Get phase details from database
    const phaseData = await WebinarPhaseModel.findOne({ phaseId });
    if (!phaseData) {
      return res.status(404).json({ error: 'Phase not found' });
    }

    const phaseStart = new Date(phaseData.startingDate);
    const phaseEnd = new Date(phaseData.endingDate);

    const domains = phaseData.domains.map(d => getShortDomain(d.domain));

    // Get all webinars in the specified phase. From Phase 8 onward, planned
    // counts are event-based, so use the stored phaseId rather than date ranges.
    const webinars = phaseId >= 8
      ? await WebinarWebinar.find({ phaseId }).populate('speaker', 'name designation department batch companyName')
      : await WebinarWebinar.find({
          webinarDate: { $gte: phaseStart, $lte: phaseEnd }
        }).populate('speaker', 'name designation department batch companyName');

    // Get all speakers for the specified phase
    const allSpeakers = await WebinarSpeaker.find({ phaseId });

    // Get topic approval data for the specific phase
    let topicApprovals = await WebinarTopicApproval.find({ phaseId });

    // Fetch student requests for the specific phase
    const studentRequests = await WebinarStudentRequestForm.find({ phaseId });

    // If no topic approvals exist for this phase, generate them from student requests for this phase
    if (topicApprovals.length === 0) {
      console.log(`No topic approvals found for phase ${phaseId}, generating from student requests...`);

      if (studentRequests.length > 0) {
        // Group by domain
        const domainGroups = {};
        studentRequests.forEach(request => {
          if (!domainGroups[request.domain]) {
            domainGroups[request.domain] = [];
          }
          domainGroups[request.domain].push(request.topic);
        });

        // Process each domain
        const newTopicApprovals = [];
        for (const [domain, topics] of Object.entries(domainGroups)) {
          // Group similar topics
          const groupedTopics = groupTopics(topics);
          groupedTopics.forEach(group => {
            const totalRequested = group.length;
            const topic = group[0]; // Use the first topic as representative
            newTopicApprovals.push({
              phaseId,
              domain,
              topic,
              total_requested: totalRequested,
              approval: 'On Hold'
            });
          });
        }

        // Insert new topic approvals
        if (newTopicApprovals.length > 0) {
          await WebinarTopicApproval.insertMany(newTopicApprovals);
          topicApprovals = newTopicApprovals;
          console.log(`Generated ${newTopicApprovals.length} topic approvals for phase ${phaseId}`);
        }
      }
    } else {
      // Check for domains that have student requests but no topic approvals
      const existingApprovalDomains = new Set(topicApprovals.map(approval => approval.domain));
      const domainsToGenerate = [];
      studentRequests.forEach(request => {
        if (!existingApprovalDomains.has(request.domain)) {
          if (!domainsToGenerate.includes(request.domain)) {
            domainsToGenerate.push(request.domain);
          }
        }
      });

      if (domainsToGenerate.length > 0) {
        console.log(`Generating topic approvals for missing domains in phase ${phaseId}: ${domainsToGenerate.join(', ')}`);

        // Group by domain for these domains
        const domainGroups = {};
        studentRequests.forEach(request => {
          if (domainsToGenerate.includes(request.domain)) {
            if (!domainGroups[request.domain]) {
              domainGroups[request.domain] = [];
            }
            domainGroups[request.domain].push(request.topic);
          }
        });

        // Process each domain
        const newTopicApprovals = [];
        for (const [domain, topics] of Object.entries(domainGroups)) {
          // Group similar topics
          const groupedTopics = groupTopics(topics);
          groupedTopics.forEach(group => {
            const totalRequested = group.length;
            const topic = group[0]; // Use the first topic as representative
            newTopicApprovals.push({
              phaseId,
              domain,
              topic,
              total_requested: totalRequested,
              approval: 'On Hold'
            });
          });
        }

        // Insert new topic approvals
        if (newTopicApprovals.length > 0) {
          await WebinarTopicApproval.insertMany(newTopicApprovals);
          topicApprovals = [...topicApprovals, ...newTopicApprovals];
          console.log(`Generated ${newTopicApprovals.length} topic approvals for missing domains in phase ${phaseId}`);
        }
      }
    }

    // Initialize domain stats
    const domainStats = domains.map(domain => ({
      id: domain.toLowerCase().replace(/\s+/g, '-'),
      name: domain,
      planned: 0,
      conducted: 0,
      postponed: 0,
      totalSpeakers: 0,
      newSpeakers: 0,
      requestedTopics: 0,
      approvedTopics: 0
    }));

    domains.forEach((domain, index) => {
      if (phaseId >= 8) {
        domainStats[index].planned = webinars.filter(webinar =>
          (reverseDomainMappings[webinar.domain] || getShortDomain(webinar.domain)) === domain
        ).length;
      } else {
        domainStats[index].planned = 4;
      }
    });

    // Calculate requested and approved topics per domain for this phase
    domains.forEach((domain, index) => {
      const domainApprovals = topicApprovals.filter(approval => {
        // Use first word of domain for comparison, ignoring case
        const domainFirstWord = getFirstWord(domain);
        const approvalFirstWord = getFirstWord(approval.domain);
        return domainFirstWord === approvalFirstWord;
      });
      domainStats[index].requestedTopics = domainApprovals.length; // Count of times domain appears
      domainStats[index].approvedTopics = domainApprovals.filter(approval => approval.approval === 'Approved').reduce((sum, approval) => sum + approval.total_requested, 0);
    });

    // Calculate conducted and postponed
    const now = new Date();
    domains.forEach((domain, index) => {
      const matchingWebinars = webinars.filter(webinar => {
        const webinarShort = reverseDomainMappings[webinar.domain] || getShortDomain(webinar.domain);
        return webinarShort === domain;
      });
      domainStats[index].conducted = matchingWebinars.filter(w => w.attendedCount > 0).length;
      domainStats[index].postponed = matchingWebinars.filter(w => w.webinarDate <= now && (!w.attendedCount || w.attendedCount === 0)).length;
    });

    // Calculate speakers per domain. From Phase 8 onward, stored webinar events
    // are the source; counts start at zero and increase as events are stored.
    domains.forEach((domain, index) => {
      if (phaseId >= 8) {
        const matchingWebinars = webinars.filter(webinar =>
          (reverseDomainMappings[webinar.domain] || getShortDomain(webinar.domain)) === domain
        );
        domainStats[index].totalSpeakers = 0;
        domainStats[index].newSpeakers = matchingWebinars.length;
      } else {
        const domainSpeakers = allSpeakers.filter(speaker => getShortDomain(speaker.domain) === domain);
        const uniqueSpeakers = new Set(domainSpeakers.map(speaker => speaker._id.toString()));
        domainStats[index].totalSpeakers = 0;
        domainStats[index].newSpeakers = uniqueSpeakers.size;
      }
    });

    // Generate months array based on phase dates
    const months = [];
    const startDate = new Date(phaseStart);
    const endDate = new Date(phaseEnd);

    while (startDate <= endDate) {
      months.push(startDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
      startDate.setMonth(startDate.getMonth() + 1);
    }

    const result = {
      months,
      domains: domainStats,
      conductedWebinarCount: phaseData.conductedWebinarCount
    };

    res.json(result);
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get monthly webinar stats aggregated by month
app.get('/api/webinar-stats/monthly', async (req, res) => {
  try {
    const webinars = await WebinarWebinar.find()
      .populate('speaker', 'name designation department batch companyName')
      .sort({ webinarDate: 1 });

    // Group webinars by month-year
    const monthlyStats = {};
    const domains = ['FULL STACK DEVELOPMENT', 'ARTIFICIAL INTELLIGENCE & DATA SCIENCE', 'CLOUD COMPUTING', 'ROBOTIC AND AUTOMATION', 'ELECTRICAL POWER SYSTEM', 'EMBEDDED SYSTEMS', 'STRUCTURAL ENGINEERING'];

    webinars.forEach(webinar => {
      const date = new Date(webinar.webinarDate);
      const monthYear = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });

      if (!monthlyStats[monthYear]) {
        monthlyStats[monthYear] = {
          months: [monthYear],
          domains: domains.map(domain => ({
            id: domain.toLowerCase().replace(/\s+/g, '-'),
            name: domain,
            planned: 0,
            conducted: 0,
            postponed: 0,
            totalSpeakers: 0,
            newSpeakers: 0,
            requestedTopics: [],
            approvedTopics: [],
            completedTopics: []
          }))
        };
      }

      const domainIndex = domains.indexOf(webinar.domain);
      if (domainIndex !== -1) {
        monthlyStats[monthYear].domains[domainIndex].conducted += 1;
        // Track unique speakers per domain
        const speakerKey = webinar.speaker?._id?.toString();
        if (speakerKey && !monthlyStats[monthYear].domains[domainIndex].speakers?.includes(speakerKey)) {
          monthlyStats[monthYear].domains[domainIndex].speakers = monthlyStats[monthYear].domains[domainIndex].speakers || [];
          monthlyStats[monthYear].domains[domainIndex].speakers.push(speakerKey);
          monthlyStats[monthYear].domains[domainIndex].newSpeakers += 1;
        }
      }
    });

    // Convert to array and sort by date
    const result = Object.keys(monthlyStats)
      .sort((a, b) => new Date(a) - new Date(b))
      .map(month => ({
        month,
        ...monthlyStats[month]
      }));

    res.json(result);
  } catch (error) {
    console.error('Error fetching monthly webinar stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate overall report as DOCX from backend
app.get('/api/overall-report', async (req, res) => {
  try {
    const { phase } = req.query;
    if (!phase) {
      return res.status(400).json({ error: 'Phase parameter is required' });
    }

    const webinars = await WebinarWebinar.find()
      .populate('speaker', 'name designation department batch companyName')
      .sort({ webinarDate: 1 });

    // Filter webinars by phase (assuming phase corresponds to a date range)
    // For now, we'll use all webinars since phase logic needs to be defined
    const phaseWebinars = webinars;

    // Aggregate stats by domain
    const domainStats = {};
    const domains = ['FULL STACK DEVELOPMENT', 'ARTIFICIAL INTELLIGENCE & DATA SCIENCE', 'CLOUD COMPUTING', 'ROBOTIC AND AUTOMATION', 'ELECTRICAL POWER SYSTEM', 'EMBEDDED SYSTEMS', 'STRUCTURAL ENGINEERING'];
    const domainMappings = {
      'FULL STACK DEVELOPMENT': 'Full Stack Development (IT department)',
      'ARTIFICIAL INTELLIGENCE & DATA SCIENCE': 'Artificial Intelligence & Data Science (AI & DS department)',
      'CLOUD COMPUTING': 'Cloud Computing (CSE department)',
      'ROBOTIC AND AUTOMATION': 'Robotic and Automation (MECH department)',
      'ELECTRICAL POWER SYSTEM': 'Electrical Power System (EEE department)',
      'EMBEDDED SYSTEMS': 'Embedded Systems (ECE department)',
      'STRUCTURAL ENGINEERING': 'Structural Engineering (CIVIL department)'
    };

    // Create reverse mapping for webinar domains
    const reverseDomainMappings = Object.fromEntries(
      Object.entries(domainMappings).map(([key, value]) => [value, key])
    );

    domains.forEach(domain => {
      domainStats[domain] = {
        planned: 0,
        conducted: 0,
        postponed: 0,
        totalSpeakers: 0,
        newSpeakers: 0,
        speakers: new Set()
      };
    });

    phaseWebinars.forEach(webinar => {
      const domainName = reverseDomainMappings[webinar.domain];
      if (domainStats[domainName]) {
        domainStats[domainName].conducted += 1;
        if (webinar.speaker?._id) {
          if (!domainStats[domainName].speakers.has(webinar.speaker._id.toString())) {
            domainStats[domainName].speakers.add(webinar.speaker._id.toString());
            domainStats[domainName].newSpeakers += 1;
          }
        }
      }
    });

    // Calculate totals
    const totals = {
      planned: Object.values(domainStats).reduce((sum, d) => sum + d.planned, 0),
      conducted: Object.values(domainStats).reduce((sum, d) => sum + d.conducted, 0),
      postponed: Object.values(domainStats).reduce((sum, d) => sum + d.postponed, 0),
      totalSpeakers: Object.values(domainStats).reduce((sum, d) => sum + d.totalSpeakers, 0),
      newSpeakers: Object.values(domainStats).reduce((sum, d) => sum + d.newSpeakers, 0)
    };

    // Generate DOCX
    const { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, AlignmentType } = require('docx');

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: {
                width: 11906,
                height: 16838,
              },
              margin: {
                top: 720,
                bottom: 720,
                left: 720,
                right: 720,
              },
            },
          },
          children: [
            // Header
            new Paragraph({
              children: [new TextRun({ text: "NATIONAL ENGINEERING COLLEGE", bold: true, size: 34, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 100 },
            }),
            new Paragraph({
              children: [new TextRun({ text: "(An Autonomous Institution, Affiliated to Anna University–Chennai)", size: 24, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
            }),
            new Paragraph({
              children: [new TextRun({ text: "K.R. NAGAR, KOVILPATTI – 628 503", size: 24, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 150 },
            }),
            new Paragraph({
              children: [new TextRun({ text: "NEC ALUMNI ASSOCIATION", bold: true, size: 30, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 150 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Overall Webinar Report - ${phase}`, bold: true, size: 28, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Generated on: ${new Date().toLocaleDateString()}`, size: 24, font: 'Times New Roman' })],
              alignment: AlignmentType.RIGHT,
              spacing: { after: 300 },
            }),
            // Summary
            new Paragraph({
              children: [new TextRun({ text: "Summary Statistics", bold: true, size: 26, font: 'Times New Roman' })],
              spacing: { after: 200 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Total Planned Webinars: ${totals.planned}`, size: 24, font: 'Times New Roman' })],
              spacing: { after: 100 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Total Conducted Webinars: ${totals.conducted}`, size: 24, font: 'Times New Roman' })],
              spacing: { after: 100 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Total Postponed Webinars: ${totals.postponed}`, size: 24, font: 'Times New Roman' })],
              spacing: { after: 100 },
            }),
            new Paragraph({
              children: [new TextRun({ text: `Total Speakers: ${totals.totalSpeakers + totals.newSpeakers}`, size: 24, font: 'Times New Roman' })],
              spacing: { after: 400 },
            }),
            // Domain table
            new Paragraph({
              children: [new TextRun({ text: "Domain-wise Details", bold: true, size: 26, font: 'Times New Roman' })],
              spacing: { after: 200 },
            }),
            new Table({
              width: { size: 100, type: "pct" },
              alignment: AlignmentType.CENTER,
              borders: {
                top: { style: "single", size: 1 },
                bottom: { style: "single", size: 1 },
                left: { style: "single", size: 1 },
                right: { style: "single", size: 1 },
                insideVertical: { style: "single", size: 1 },
                insideHorizontal: { style: "single", size: 1 },
              },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    new TableCell({ width: { size: 20, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "Domain", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                    new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "Planned", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                    new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "Conducted", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                    new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "Postponed", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                    new TableCell({ width: { size: 10, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "Total Speakers", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                    new TableCell({ width: { size: 10, type: "pct" }, children: [new Paragraph({ children: [new TextRun({ text: "New Speakers", bold: true, font: 'Times New Roman' })], alignment: AlignmentType.CENTER })] }),
                  ],
                }),
                ...domains.map(domain =>
                  new TableRow({
                    children: [
                      new TableCell({ width: { size: 20, type: "pct" }, children: [new Paragraph({ text: domain, alignment: AlignmentType.LEFT })] }),
                      new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ text: domainStats[domain].planned.toString(), alignment: AlignmentType.CENTER })] }),
                      new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ text: domainStats[domain].conducted.toString(), alignment: AlignmentType.CENTER })] }),
                      new TableCell({ width: { size: 8, type: "pct" }, children: [new Paragraph({ text: domainStats[domain].postponed.toString(), alignment: AlignmentType.CENTER })] }),
                      new TableCell({ width: { size: 10, type: "pct" }, children: [new Paragraph({ text: (domainStats[domain].totalSpeakers + domainStats[domain].newSpeakers).toString(), alignment: AlignmentType.CENTER })] }),
                      new TableCell({ width: { size: 10, type: "pct" }, children: [new Paragraph({ text: domainStats[domain].newSpeakers.toString(), alignment: AlignmentType.CENTER })] }),
                    ],
                  })
                ),
              ],
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="Overall_Report_${phase.replace(' ', '_')}.docx"`);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating overall report:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API endpoint to get the current webinar phase based on current date
app.get('/api/current-phase', async (req, res) => {
  try {
    const phases = await WebinarPhaseModel.find({}).sort({ startingDate: 1, phaseId: 1 }).lean();
    const todayParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const todayValues = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
    const today = `${todayValues.year}-${todayValues.month}-${todayValues.day}`;
    const phaseDateKey = (value) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
    };
    const datedPhases = phases.map((phase) => ({
      phase,
      start: phaseDateKey(phase.startingDate),
      end: phaseDateKey(phase.endingDate)
    })).filter(({ start, end }) => start && end && start <= end);

    const activePhases = datedPhases
      .filter(({ start, end }) => start <= today && today <= end)
      .sort((left, right) => (
        right.start.localeCompare(left.start) || right.phase.phaseId - left.phase.phaseId
      ));
    const upcomingPhases = datedPhases
      .filter(({ start }) => start > today)
      .sort((left, right) => (
        left.start.localeCompare(right.start) || left.phase.phaseId - right.phase.phaseId
      ));
    const previousPhases = datedPhases
      .filter(({ end }) => end < today)
      .sort((left, right) => (
        right.end.localeCompare(left.end) || right.phase.phaseId - left.phase.phaseId
      ));

    const selection = activePhases[0]
      ? { phase: activePhases[0].phase, status: 'active' }
      : upcomingPhases[0]
        ? { phase: upcomingPhases[0].phase, status: 'upcoming' }
        : previousPhases[0]
          ? { phase: previousPhases[0].phase, status: 'previous' }
          : { phase: phases[phases.length - 1] || null, status: 'previous' };
    const phaseUsed = selection.phase;

    if (!phaseUsed) {
      return res.json({
        found: false,
        isActive: false,
        phaseStatus: null,
        message: 'No webinar phases are configured.'
      });
    }

    res.json({
      found: true,
      isActive: selection.status === 'active',
      phaseStatus: selection.status,
      fallback: selection.status !== 'active',
      message: selection.status === 'upcoming'
        ? 'No phase is active today; showing the next upcoming phase.'
        : selection.status === 'previous'
          ? 'No upcoming phase; showing the most recent phase.'
          : '',
      phaseId: phaseUsed.phaseId,
      startingDate: phaseUsed.startingDate,
      endingDate: phaseUsed.endingDate,
      domains: phaseUsed.domains,
      displayText: `Phase ${phaseUsed.phaseId} (${new Date(phaseUsed.startingDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} - ${new Date(phaseUsed.endingDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })})`
    });
  } catch (error) {
    console.error('Error fetching current phase:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// API endpoint to get all webinar phases
app.get('/api/phases', async (req, res) => {
  try {
    const phases = await WebinarPhaseModel.find({})
      .sort({ phaseId: 1 }); // Sort by phaseId ascending

    res.json({ success: true, phases });
  } catch (error) {
    console.error('Error fetching phases:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// API endpoint to create a new webinar phase
app.post('/api/webinar-phases', async (req, res) => {
  try {
    const { phaseId, startingDate, endingDate, domains } = req.body;

    if (!phaseId || !startingDate || !endingDate || !domains || !Array.isArray(domains) || domains.length === 0) {
      return res.status(400).json({ message: 'All fields are required: phaseId, startingDate, endingDate, and at least one domain' });
    }

    // Validate domains array
    for (const domain of domains) {
      if (!domain.department || !domain.domain) {
        return res.status(400).json({ message: 'Each domain must have both department and domain fields' });
      }
    }

    // Check if phaseId already exists
    const existingPhase = await WebinarPhaseModel.findOne({ phaseId });
    if (existingPhase) {
      return res.status(400).json({ message: 'Phase ID already exists' });
    }

    // Create new webinar phase
    const newPhase = new WebinarPhaseModel({
      phaseId,
      startingDate: new Date(startingDate),
      endingDate: new Date(endingDate),
      domains: domains
    });

    await newPhase.save();
    res.status(201).json({ message: 'Phase created successfully!', phase: newPhase });
  } catch (error) {
    console.error('Error creating webinar phase:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ------------------------------
// Department Extraction Logic
// ------------------------------
function extractDepartment(label) {
  if (!label) return "";
  const departments = ["CSE", "ECE", "MECH", "EEE", "CIVIL", "AIDS", "CE", "CS", "CS&E", "CSEH", "AEI", "IT"];
  const upperLabel = String(label).toUpperCase();
  const compactLabel = upperLabel.replace(/[^A-Z]/g, '');

  // Handle AI & DS variants such as "AI & DS", "AI&DS", "A.I & D.S", etc.
  if (upperLabel.includes('ARTIFICIAL INTELLIGENCE') && upperLabel.includes('DATA SCIENCE')) return 'AI & DS';
  if (compactLabel.includes('AIDS') || compactLabel.includes('AIDATASCIENCE')) return 'AI & DS';

  for (const dept of departments) {
    try {
      const re = new RegExp("\\b" + dept.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\b", 'i');
      if (re.test(upperLabel)) return dept;
    } catch (e) {
      if (upperLabel.includes(dept)) return dept;
    }
  }
  if (upperLabel.includes('COMPUTER') && upperLabel.includes('ENGINEER')) return 'CSE';
  if (upperLabel.includes('ELECTRON') && upperLabel.includes('COMM')) return 'ECE';
  if (upperLabel.includes('MECHAN') || upperLabel.includes('MECH')) return 'MECH';
  return "";
}

function getDepartmentFromMember(member) {
  if (!member) return "";
  const candidates = [
    member.basic?.department,
    member.basic?.dept,
    member.basic?.label,
    member.basic?.course,
    member.education_details?.[0]?.department,
    member.education_details?.[0]?.dept,
    member.education_details?.[0]?.course,
    member.education_details?.[0]?.branch,
    member.academic_details?.department,
    member.academic_details?.dept,
    member.department,
    member.dept,
    member.contact_details?.department,
    member.contact_details?.dept
  ];
  for (const c of candidates) {
    if (!c) continue;
    const dept = extractDepartment(c);
    if (dept) return dept;
    const str = String(c).trim();
    if (str.length > 0 && str.length <= 10) return str.toUpperCase();
  }
  try {
    const fullText = JSON.stringify(member).toUpperCase();
    const fullTextDept = extractDepartment(fullText);
    if (fullTextDept) return fullTextDept;
    const fallbackOrder = ["CSE", "ECE", "MECH", "EEE", "CIVIL", "AIDS", "CE", "CS", "IT"];
    for (const dept of fallbackOrder) {
      const re = new RegExp("\\b" + dept.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\b", 'i');
      if (re.test(fullText)) return dept;
    }
    if (/COMPUTER/.test(fullText) && /ENGINEER/.test(fullText)) return 'CSE';
    if (/ELECTRON/.test(fullText) && /COMM/.test(fullText)) return 'ECE';
    if (/MECHAN|MECH/.test(fullText)) return 'MECH';
  } catch (e) {}
  return "";
}

function getMemberName(member) {
  if (!member) return "";
  const candidates = [
    member.basic?.name,
    member.basic?.full_name,
    member.basic?.fullName,
    member.name,
    member.full_name,
    member.fullName,
    member.personal?.name,
    member.personal_details?.name,
    member.profile?.name,
  ];

  for (const candidate of candidates) {
    const value = (candidate || '').toString().trim();
    if (value) return value;
  }

  const firstName = member.basic?.first_name || member.basic?.firstName || member.first_name || member.firstName || '';
  const lastName = member.basic?.last_name || member.basic?.lastName || member.last_name || member.lastName || '';
  return `${firstName} ${lastName}`.trim();
}

// Test endpoint
app.get("/api", (req, res) => {
  res.json({ message: "Backend running 🚀 - Webinar & Placement modules integrated" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("🔥 Error:", err.message);
  res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
});

// Run Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`✅ Webinar & Placement &MentorShip & Admin modules integrated`);
});

// Delete a webinar by ID
app.delete('/api/webinars/:id', async (req, res) => {
  try {
    const webinar = await WebinarWebinar.findByIdAndDelete(req.params.id);
    if (!webinar) {
      return res.status(404).json({ error: 'Webinar not found' });
    }
    res.json({ message: 'Webinar deleted successfully' });
  } catch (error) {
    console.error('Error deleting webinar:', error);
    res.status(500).json({ error: 'Internal server error' });
  }

});
