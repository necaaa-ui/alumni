const express = require('express');
const mongoose = require('mongoose');
const { syncTopicApprovals } = require('../utils/webinarTopicApprovalSync');

const router = express.Router();

const requireAdmin = async (req, res, next) => {
  const email = String(req.get('x-admin-email') || '').trim().toLowerCase();
  if (!email) return res.status(401).json({ error: 'Admin coordinator email is required' });

  try {
    const coordinator = await req.app.locals.Coordinator.findOne({
      email,
      role: 'admin'
    }).select('_id');

    if (!coordinator) {
      return res.status(403).json({ error: 'Admin coordinator access is required' });
    }

    req.webinarAdminEmail = email;
    return next();
  } catch (error) {
    console.error('Error verifying webinar admin coordinator:', error);
    return res.status(500).json({ error: 'Unable to verify admin coordinator access' });
  }
};

router.use(requireAdmin);

const parsePhaseId = (value) => {
  const phaseId = Number(value);
  return Number.isInteger(phaseId) && phaseId > 0 ? phaseId : null;
};

const validatePhasePayload = (body) => {
  const phaseId = parsePhaseId(body.phaseId);
  const startingDate = new Date(body.startingDate);
  const endingDate = new Date(body.endingDate);
  const conductedWebinarCount = (
    body.conductedWebinarCount === '' ||
    body.conductedWebinarCount === null ||
    body.conductedWebinarCount === undefined
  ) ? null : Number(body.conductedWebinarCount);
  if (
    phaseId === null ||
    !body.startingDate ||
    !body.endingDate ||
    Number.isNaN(startingDate.getTime()) ||
    Number.isNaN(endingDate.getTime()) ||
    endingDate < startingDate ||
    (conductedWebinarCount !== null && (!Number.isInteger(conductedWebinarCount) || conductedWebinarCount < 0)) ||
    !Array.isArray(body.domains) ||
    body.domains.length === 0
  ) {
    return { error: 'Provide a valid phase ID, date range, and at least one domain.' };
  }

  const domains = [];
  for (const item of body.domains) {
    const department = String(item?.department || '').trim();
    const domain = String(item?.domain || '').trim();
    const plannedWebinarCount = Number(item?.plannedWebinarCount);
    if (!department || !domain || !Number.isInteger(plannedWebinarCount) || plannedWebinarCount < 1) {
      return { error: 'Each domain needs a department, domain name, and whole-number webinar count of at least 1.' };
    }
    domains.push({ department, domain, plannedWebinarCount });
  }

  return {
    value: {
      phaseId,
      startingDate,
      endingDate,
      conductedWebinarCount,
      domains
    }
  };
};

router.get('/phases', async (req, res) => {
  try {
    const phases = await req.app.locals.WebinarPhase.find({}).sort({ phaseId: 1 }).lean();
    const phaseIds = phases.map((phase) => phase.phaseId);
    const webinars = phaseIds.length
      ? await req.app.locals.Webinar.find({ phaseId: { $in: phaseIds } })
        .select('phaseId domain webinarDate attendedCount status')
        .populate('speaker', 'department')
        .lean()
      : [];
    const now = new Date();
    const normalizeDepartment = (value) => String(value || '')
      .toLowerCase()
      .replace(/department/g, '')
      .replace(/[^a-z0-9]/g, '');
    const matchesDepartment = (left, right) => {
      const normalizedLeft = normalizeDepartment(left);
      const normalizedRight = normalizeDepartment(right);
      return normalizedLeft && normalizedRight && (
        normalizedLeft === normalizedRight ||
        normalizedLeft.startsWith(normalizedRight) ||
        normalizedRight.startsWith(normalizedLeft)
      );
    };

    const phasesWithCounts = phases.map((phase) => {
      const phaseWebinars = webinars.filter((webinar) => webinar.phaseId === phase.phaseId);
      const domains = (phase.domains || []).map((domain) => {
        const domainWebinars = phaseWebinars.filter((webinar) => {
          if (phase.phaseId >= 8) {
            return matchesDepartment(webinar.speaker?.department, domain.department) ||
              matchesDepartment(webinar.domain, domain.department) ||
              matchesDepartment(webinar.domain, domain.domain);
          }
          return matchesDepartment(webinar.speaker?.department, domain.department);
        });
        return {
          ...domain,
          plannedWebinarCount: phase.phaseId >= 8 ? domainWebinars.length : Number(domain.plannedWebinarCount || 0),
          conductedWebinarCount: domainWebinars.filter((webinar) => Number(webinar.attendedCount) > 0).length,
          postponedWebinarCount: domainWebinars.filter((webinar) => (
            String(webinar.status || '').toLowerCase() === 'postponed' ||
            (new Date(webinar.webinarDate) <= now && Number(webinar.attendedCount) === 0)
          )).length
        };
      });

      const plannedWebinarCount = phase.phaseId >= 8
        ? phaseWebinars.length
        : domains.reduce((total, domain) => total + Number(domain.plannedWebinarCount || 0), 0);
      const calculatedConductedWebinarCount = phaseWebinars.filter(
        (webinar) => Number(webinar.attendedCount) > 0
      ).length;
      const postponedWebinarCount = phaseWebinars.filter((webinar) => (
        String(webinar.status || '').toLowerCase() === 'postponed' ||
        (new Date(webinar.webinarDate) <= now && Number(webinar.attendedCount) === 0)
      )).length;
      const departmentConductedCounts = {};
      for (const department of new Set(domains.map((domain) => domain.department))) {
        const departmentKey = normalizeDepartment(department);
        departmentConductedCounts[departmentKey] = phaseWebinars.filter((webinar) => {
          const belongsToDepartment = matchesDepartment(webinar.speaker?.department, department) ||
            (phase.phaseId >= 8 && (
              matchesDepartment(webinar.domain, department) ||
              matchesDepartment(webinar.domain, domains.find((domain) => domain.department === department)?.domain)
            ));
          return belongsToDepartment && Number(webinar.attendedCount) > 0;
        }).length;
      }

      return {
        ...phase,
        plannedWebinarCount,
        calculatedConductedWebinarCount,
        displayedConductedWebinarCount: phase.phaseId >= 8
          ? calculatedConductedWebinarCount
          : (phase.conductedWebinarCount ?? calculatedConductedWebinarCount),
        postponedWebinarCount,
        summarySource: 'calculated',
        departmentConductedCounts,
        domains
      };
    });
    return res.json({ phases: phasesWithCounts });
  } catch (error) {
    console.error('Error loading webinar admin phases:', error);
    return res.status(500).json({ error: 'Unable to load phases' });
  }
});

router.post('/phases', async (req, res) => {
  const parsed = validatePhasePayload(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    const phase = await req.app.locals.WebinarPhase.create(parsed.value);
    return res.status(201).json({ phase });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That phase ID already exists' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    console.error('Error creating webinar admin phase:', error);
    return res.status(500).json({ error: 'Unable to create phase' });
  }
});

router.put('/phases/:phaseId', async (req, res) => {
  const phaseId = parsePhaseId(req.params.phaseId);
  if (phaseId === null) return res.status(400).json({ error: 'A valid phase ID is required' });

  const parsed = validatePhasePayload({ ...req.body, phaseId });
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    const phase = await req.app.locals.WebinarPhase.findOneAndUpdate(
      { phaseId },
      {
        startingDate: parsed.value.startingDate,
        endingDate: parsed.value.endingDate,
        conductedWebinarCount: parsed.value.conductedWebinarCount,
        domains: parsed.value.domains
      },
      { new: true, runValidators: true }
    );
    if (!phase) return res.status(404).json({ error: 'Phase not found' });
    return res.json({ phase });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    console.error('Error updating webinar admin phase:', error);
    return res.status(500).json({ error: 'Unable to update phase' });
  }
});

router.delete('/phases/:phaseId', async (req, res) => {
  const phaseId = parsePhaseId(req.params.phaseId);
  if (phaseId === null) return res.status(400).json({ error: 'A valid phase ID is required' });

  try {
    const { StudentRequestForm, Speaker, Webinar, TopicApproval, WebinarPhase } = req.app.locals;
    const [requests, speakers, webinars, approvals] = await Promise.all([
      StudentRequestForm.countDocuments({ phaseId }),
      Speaker.countDocuments({ phaseId }),
      Webinar.countDocuments({ phaseId }),
      TopicApproval.countDocuments({ phaseId })
    ]);

    if (requests + speakers + webinars + approvals > 0) {
      return res.status(409).json({
        error: 'This phase still has related requests, speaker assignments, webinars, or topic approvals. Remove or reassign those records first.',
        relatedRecords: { requests, speakers, webinars, approvals }
      });
    }

    const phase = await WebinarPhase.findOneAndDelete({ phaseId });
    if (!phase) return res.status(404).json({ error: 'Phase not found' });
    return res.json({ message: 'Phase deleted' });
  } catch (error) {
    console.error('Error deleting webinar admin phase:', error);
    return res.status(500).json({ error: 'Unable to delete phase' });
  }
});

router.get('/student-requests', async (req, res) => {
  const query = {};
  if (req.query.phaseId !== undefined) {
    const phaseId = parsePhaseId(req.query.phaseId);
    if (phaseId === null) return res.status(400).json({ error: 'A valid phase ID is required' });
    query.phaseId = phaseId;
  }

  try {
    const requests = await req.app.locals.StudentRequestForm.find(query)
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ requests });
  } catch (error) {
    console.error('Error loading webinar student requests:', error);
    return res.status(500).json({ error: 'Unable to load student requests' });
  }
});

const validateStudentRequest = (body) => {
  const email = String(body.email || '').trim().toLowerCase();
  const domain = String(body.domain || '').trim();
  const topic = String(body.topic || '').trim();
  const reason = String(body.reason || '').trim();
  const phaseId = parsePhaseId(body.phaseId);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !domain || !topic || !reason || phaseId === null) {
    return { error: 'Provide a valid email, domain, topic, reason, and phase.' };
  }
  return { value: { email, domain, topic, reason, phaseId } };
};

router.post('/student-requests', async (req, res) => {
  const { StudentRequestForm, TopicApproval, WebinarPhase } = req.app.locals;
  const parsed = validateStudentRequest(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }
    const request = await StudentRequestForm.create(parsed.value);
    await syncTopicApprovals(StudentRequestForm, TopicApproval, request.domain, request.phaseId);
    return res.status(201).json({ request });
  } catch (error) {
    console.error('Error creating webinar student request:', error);
    return res.status(500).json({ error: 'Unable to create student request' });
  }
});

router.put('/student-requests/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid request ID' });
  const { StudentRequestForm, TopicApproval, WebinarPhase } = req.app.locals;
  const parsed = validateStudentRequest(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }
    const request = await StudentRequestForm.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Student request not found' });
    const previousDomain = request.domain;
    const previousPhaseId = request.phaseId;
    Object.assign(request, parsed.value);
    await request.save();
    await syncTopicApprovals(StudentRequestForm, TopicApproval, previousDomain, previousPhaseId);
    if (previousDomain !== request.domain || previousPhaseId !== request.phaseId) {
      await syncTopicApprovals(StudentRequestForm, TopicApproval, request.domain, request.phaseId);
    }
    return res.json({ request });
  } catch (error) {
    console.error('Error updating webinar student request:', error);
    return res.status(500).json({ error: 'Unable to update student request' });
  }
});

router.delete('/student-requests/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid request ID' });

  try {
    const { StudentRequestForm, TopicApproval } = req.app.locals;
    const request = await StudentRequestForm.findByIdAndDelete(req.params.id);
    if (!request) return res.status(404).json({ error: 'Student request not found' });
    await syncTopicApprovals(StudentRequestForm, TopicApproval, request.domain, request.phaseId);
    return res.json({ message: 'Student request deleted' });
  } catch (error) {
    console.error('Error deleting webinar student request:', error);
    return res.status(500).json({ error: 'Unable to delete student request' });
  }
});

const validateTopicApproval = (body) => {
  const phaseId = parsePhaseId(body.phaseId);
  const domain = String(body.domain || '').trim();
  const topic = String(body.topic || '').trim();
  const total_requested = Number(body.total_requested);
  const approval = String(body.approval || 'On Hold');

  if (
    phaseId === null ||
    !domain ||
    !topic ||
    !Number.isInteger(total_requested) ||
    total_requested < 0 ||
    !['Approved', 'On Hold', 'Rejected'].includes(approval)
  ) {
    return { error: 'Provide a valid phase, domain, topic, request count, and approval status.' };
  }
  return { value: { phaseId, domain, topic, total_requested, approval } };
};

router.get('/topic-approvals', async (req, res) => {
  const query = { isDeleted: { $ne: true } };
  if (req.query.phaseId !== undefined) {
    const phaseId = parsePhaseId(req.query.phaseId);
    if (phaseId === null) return res.status(400).json({ error: 'A valid phase ID is required' });
    query.phaseId = phaseId;
  }

  try {
    const approvals = await req.app.locals.TopicApproval.find(query).sort({ phaseId: 1, domain: 1, topic: 1 }).lean();
    return res.json({ approvals });
  } catch (error) {
    console.error('Error loading webinar topic approvals:', error);
    return res.status(500).json({ error: 'Unable to load topic approvals' });
  }
});

router.post('/topic-approvals', async (req, res) => {
  const { TopicApproval, WebinarPhase } = req.app.locals;
  const parsed = validateTopicApproval(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }
    const approval = await TopicApproval.findOneAndUpdate(
      { phaseId: parsed.value.phaseId, domain: parsed.value.domain, topic: parsed.value.topic },
      { $set: { ...parsed.value, isDeleted: false } },
      { upsert: true, new: true, runValidators: true }
    );
    return res.status(201).json({ approval });
  } catch (error) {
    console.error('Error creating webinar topic approval:', error);
    return res.status(500).json({ error: 'Unable to create topic approval' });
  }
});

router.put('/topic-approvals/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid topic approval ID' });
  const { TopicApproval, WebinarPhase } = req.app.locals;
  const parsed = validateTopicApproval(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }
    const approval = await TopicApproval.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.value, isDeleted: false } },
      { new: true, runValidators: true }
    );
    if (!approval) return res.status(404).json({ error: 'Topic approval not found' });
    return res.json({ approval });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'A topic approval already exists for that phase, domain, and topic' });
    console.error('Error updating webinar topic approval:', error);
    return res.status(500).json({ error: 'Unable to update topic approval' });
  }
});

router.delete('/topic-approvals/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid topic approval ID' });

  try {
    const approval = await req.app.locals.TopicApproval.findByIdAndUpdate(
      req.params.id,
      { $set: { isDeleted: true } },
      { new: true }
    );
    if (!approval) return res.status(404).json({ error: 'Topic approval not found' });
    return res.json({ message: 'Topic approval deleted' });
  } catch (error) {
    console.error('Error deleting webinar topic approval:', error);
    return res.status(500).json({ error: 'Unable to delete topic approval' });
  }
});

const normalizeSpeakerPayload = (body, existingPhoto) => {
  const strings = [
    'email', 'name', 'designation', 'companyName', 'phoneNumber',
    'domain', 'topic', 'webinarVenue', 'alumniCity', 'meetingLink'
  ];
  const data = Object.fromEntries(strings.map((key) => [key, String(body[key] || '').trim()]));
  data.department = String(body.department || '').trim();
  data.batch = String(body.batch || '').trim();
  data.speakerPhoto = String(body.speakerPhoto || existingPhoto || '').trim();
  data.phaseId = parsePhaseId(body.phaseId);

  if (strings.some((key) => !data[key]) || data.phaseId === null || !Array.isArray(body.slots) || body.slots.length === 0) {
    return { error: 'Complete all required speaker fields, add at least one schedule slot, and choose a phase.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { error: 'Provide a valid speaker email address.' };
  if (!data.speakerPhoto) return { error: 'Upload a speaker image.' };
  if (data.speakerPhoto.startsWith('data:image/')) {
    const imageMatch = data.speakerPhoto.match(/^data:image\/(?:jpeg|png|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!imageMatch || Math.floor(imageMatch[1].length * 3 / 4) > 50 * 1024) {
      return { error: 'Speaker image must be a valid image of 50 KB or smaller.' };
    }
  } else if (!existingPhoto) {
    return { error: 'Upload a speaker image.' };
  }

  const slots = [];
  for (const slot of body.slots) {
    const webinarDate = new Date(slot?.webinarDate);
    const deadline = new Date(slot?.deadline);
    const time = String(slot?.time || '').trim();
    if (
      Number.isNaN(webinarDate.getTime()) ||
      Number.isNaN(deadline.getTime()) ||
      !time ||
      deadline >= webinarDate
    ) {
      return { error: 'Each schedule slot needs a valid webinar date, an earlier deadline, and a time.' };
    }
    slots.push({ webinarDate, deadline, time });
  }

  return { value: { ...data, slots } };
};

router.get('/speakers', async (req, res) => {
  try {
    const speakers = await req.app.locals.Speaker.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ speakers });
  } catch (error) {
    console.error('Error loading webinar speaker assignments:', error);
    return res.status(500).json({ error: 'Unable to load speaker assignments' });
  }
});

router.post('/speakers', async (req, res) => {
  const { Speaker, Webinar, WebinarPhase } = req.app.locals;
  const parsed = normalizeSpeakerPayload(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }
    const speaker = await Speaker.create(parsed.value);
    try {
      await Webinar.insertMany(parsed.value.slots.map((slot) => ({
        webinarDate: slot.webinarDate,
        deadline: slot.deadline,
        time: slot.time,
        speaker: speaker._id,
        topic: speaker.topic,
        domain: speaker.domain,
        venue: speaker.webinarVenue,
        meetingLink: speaker.meetingLink,
        alumniCity: speaker.alumniCity,
        phaseId: speaker.phaseId
      })));
    } catch (error) {
      await Speaker.findByIdAndDelete(speaker._id);
      throw error;
    }
    return res.status(201).json({ speaker });
  } catch (error) {
    console.error('Error creating webinar speaker assignment:', error);
    return res.status(500).json({ error: 'Unable to create speaker assignment' });
  }
});

router.put('/speakers/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid speaker ID' });
  const { Speaker, Webinar, WebinarPhase } = req.app.locals;

  try {
    const speaker = await Speaker.findById(req.params.id);
    if (!speaker || speaker.isDeleted) return res.status(404).json({ error: 'Speaker assignment not found' });

    const parsed = normalizeSpeakerPayload(req.body || {}, speaker.speakerPhoto);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    if (!(await WebinarPhase.exists({ phaseId: parsed.value.phaseId }))) {
      return res.status(400).json({ error: 'Selected phase does not exist' });
    }

    const existingWebinars = await Webinar.find({ speaker: speaker._id }).sort({ createdAt: 1 });
    if (parsed.value.slots.length < existingWebinars.length) {
      return res.status(409).json({ error: 'Existing schedule slots cannot be removed because they may have linked registrations or feedback.' });
    }

    Object.assign(speaker, parsed.value);
    await speaker.save();

    const webinarFields = (slot) => ({
      webinarDate: slot.webinarDate,
      deadline: slot.deadline,
      time: slot.time,
      topic: speaker.topic,
      domain: speaker.domain,
      venue: speaker.webinarVenue,
      meetingLink: speaker.meetingLink,
      alumniCity: speaker.alumniCity,
      phaseId: speaker.phaseId
    });

    for (let index = 0; index < parsed.value.slots.length; index += 1) {
      const fields = webinarFields(parsed.value.slots[index]);
      if (existingWebinars[index]) {
        await Webinar.updateOne({ _id: existingWebinars[index]._id }, { $set: fields });
      } else {
        await Webinar.create({ ...fields, speaker: speaker._id });
      }
    }

    return res.json({ speaker });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    console.error('Error updating webinar speaker assignment:', error);
    return res.status(500).json({ error: 'Unable to update speaker assignment' });
  }
});

router.delete('/speakers/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid speaker ID' });

  try {
    const speaker = await req.app.locals.Speaker.findByIdAndUpdate(
      req.params.id,
      { $set: { isDeleted: true } },
      { new: true }
    );
    if (!speaker) return res.status(404).json({ error: 'Speaker assignment not found' });
    return res.json({ message: 'Speaker assignment deleted' });
  } catch (error) {
    console.error('Error deleting webinar speaker assignment:', error);
    return res.status(500).json({ error: 'Unable to delete speaker assignment' });
  }
});

module.exports = router;
