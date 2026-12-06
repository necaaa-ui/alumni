const express = require('express');
const router = express.Router();

const { syncTopicApprovals } = require('../utils/webinarTopicApprovalSync');

// POST route to submit student request form
router.post('/submit-student-request', async (req, res) => {
  try {
    const { email, domain, topic, reason, phaseId } = req.body;

    // Validate required fields
    if (!email || !domain || !topic || !reason || !Number.isInteger(Number(phaseId))) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Create new student request form entry
    const newRequest = new req.app.locals.StudentRequestForm({
      email,
      domain,
      topic,
      reason,
      phaseId
    });

    // Save to database
    await newRequest.save();

    await syncTopicApprovals(
      req.app.locals.StudentRequestForm,
      req.app.locals.TopicApproval,
      domain,
      Number(phaseId)
    );

    res.status(201).json({ message: 'Student request submitted successfully' });
  } catch (error) {
    console.error('Error submitting student request:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
