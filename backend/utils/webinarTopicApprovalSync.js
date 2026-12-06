const stringSimilarity = require('string-similarity');

function groupTopics(topics) {
  const groups = [];

  for (const topic of topics) {
    const group = groups.find((candidate) => (
      stringSimilarity.compareTwoStrings(topic, candidate[0]) > 0.6
    ));

    if (group) {
      group.push(topic);
    } else {
      groups.push([topic]);
    }
  }

  return groups;
}

async function syncTopicApprovals(StudentRequestForm, TopicApproval, domain, phaseId) {
  const [requests, existingApprovals] = await Promise.all([
    StudentRequestForm.find({ domain, phaseId }),
    TopicApproval.find({ domain, phaseId })
  ]);
  const groups = groupTopics(requests.map((request) => request.topic));
  const retainedApprovalIds = new Set();

  for (const group of groups) {
    const matchingApproval = existingApprovals.find((approval) => (
      stringSimilarity.compareTwoStrings(approval.topic, group[0]) > 0.6
    ));

    if (matchingApproval) {
      matchingApproval.topic = group[0];
      matchingApproval.total_requested = group.length;
      matchingApproval.isDeleted = false;
      await matchingApproval.save();
      retainedApprovalIds.add(String(matchingApproval._id));
      continue;
    }

    const approval = await TopicApproval.create({
      phaseId,
      domain,
      topic: group[0],
      total_requested: group.length,
      approval: 'On Hold'
    });
    retainedApprovalIds.add(String(approval._id));
  }

  await TopicApproval.updateMany(
    {
      domain,
      phaseId,
      _id: { $nin: [...retainedApprovalIds] }
    },
    { $set: { isDeleted: true } }
  );
}

module.exports = { groupTopics, syncTopicApprovals };
