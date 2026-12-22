const yesNo = v => v === true ? 'Yes' : v === false ? 'No' : '—';
const dash = v => v === null || v === undefined || v === '' ? '—' : String(v);
const rupees = v => v === null || v === undefined ? '—' : `₹${Number(v).toLocaleString('en-IN')}`;
const F = (key, label, type, extra = {}) => ({ key, label, type, ...extra });

export const SECTIONS = [
  {
    id: 'overview', label: 'Overview', collection: null,
    help: 'Decision, verified progress and production gate read from the database.'
  },
  {
    id: 'sources', label: 'Syllabus sources', collection: 'sources',
    help: 'Official outcome, issuing body, date and documented searches (task 1).',
    fields: [
      F('id', 'Source ID', 'text', { required: true }),
      F('issuingBody', 'Issuing body', 'text', { required: true, max: 120 }),
      F('issuedOn', 'Issued on', 'date'),
      F('url', 'Source URL', 'text', { max: 500, hint: 'http:// or https://' }),
      F('page', 'Page / section', 'text', { max: 60 }),
      F('applicability', 'Applicability', 'text', { max: 500 }),
      F('outcomeQuote', 'Quoted learning outcome', 'text', { max: 1000 }),
      F('searches', 'Searches made', 'text', { max: 1000 }),
      F('verifiedBy', 'Verified by', 'text', { max: 100 }),
      F('verifiedAt', 'Verified on', 'date')
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'Issuing body', value: r => dash(r.issuingBody) },
      { label: 'Issued', value: r => dash(r.issuedOn) },
      { label: 'Verified on', value: r => dash(r.verifiedAt) }
    ]
  },
  {
    id: 'buyers', label: 'Qualified buyers', collection: 'buyers',
    help: 'One row per institution. Confirmed requires dated evidence of all three criteria (task 2).',
    fields: [
      F('id', 'College ID', 'text', { required: true, hint: 'Short opaque ID, e.g. C1' }),
      F('institutionRef', 'Institution reference', 'text', { required: true, max: 120 }),
      F('status', 'Status', 'enum', { required: true, values: ['unverified', 'confirmed', 'disqualified'] }),
      F('level1Teaching', 'Teaches Level-1 AI', 'bool'),
      F('gujaratiCohort', 'Gujarati-medium cohort', 'bool'),
      F('authority25000', '₹25,000 approval authority', 'bool'),
      F('evidenceDate', 'Evidence date', 'date'),
      F('introRoute', 'Introduction route', 'text', { max: 300 }),
      F('nextContact', 'Next contact', 'text', { max: 300 })
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'Institution', value: r => dash(r.institutionRef) },
      { label: 'Status', value: r => dash(r.status) },
      { label: 'Evidence', value: r => dash(r.evidenceDate) }
    ]
  },
  {
    id: 'interviews', label: 'Teaching practice', collection: 'interviews',
    help: 'Lecturer walkthrough before pitching, including what already works well (task 3).',
    fields: [
      F('id', 'Interview ID', 'text', { required: true }),
      F('college', 'College ID', 'text', { required: true }),
      F('interviewDate', 'Interview date', 'date', { required: true }),
      F('lecturerRole', 'Lecturer role', 'text', { max: 100 }),
      F('currentMaterials', 'Current materials', 'text', { max: 1000 }),
      F('prepMinutes', 'Preparation minutes', 'int'),
      F('studentDifficulty', 'Student difficulty', 'text', { max: 1000 }),
      F('workaround', 'Current workaround', 'text', { max: 1000 }),
      F('worksWell', 'What works well', 'text', { max: 1000 }),
      F('gapLinked', 'Gap linked to syllabus', 'bool'),
      F('confirmedWithLecturer', 'Read back and confirmed', 'bool')
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'College', value: r => dash(r.college) },
      { label: 'Date', value: r => dash(r.interviewDate) },
      { label: 'Gap linked', value: r => yesNo(r.gapLinked) }
    ]
  },
  {
    id: 'offer-versions', label: 'Lesson & offer', collection: 'offer-versions', idKey: 'version',
    help: 'Checkpoint B: 20-minute lesson, offline equivalent, pass target and written terms. Founder approves one version.',
    fields: [
      F('version', 'Version', 'text', { required: true }),
      F('lessonReady', '20-minute lesson ready', 'bool'),
      F('offlineReady', 'Offline equivalent ready', 'bool'),
      F('rehearsalMinutes', 'Rehearsal minutes (1–30)', 'int'),
      F('passTargetPct', 'Pass target %', 'int', { required: true, hint: 'Fixed at 80' }),
      F('terms', 'Written terms', 'text', { max: 2000 }),
      F('approvedAt', 'Founder approval date', 'date', { founderOnly: true }),
      F('approvedBy', 'Approved by', 'text', { max: 100, founderOnly: true })
    ],
    columns: [
      { label: 'Version', value: r => dash(r.version) },
      { label: 'Lesson', value: r => yesNo(r.lessonReady) },
      { label: 'Offline', value: r => yesNo(r.offlineReady) },
      { label: 'Approved', value: r => dash(r.approvedAt) }
    ]
  },
  {
    id: 'offers', label: 'Presentations', collection: 'offers',
    help: 'Five distinct qualified presentations with dated meeting evidence and identical written terms (task 6).',
    fields: [
      F('id', 'Offer ID', 'text', { required: true }),
      F('college', 'College ID', 'text', { required: true }),
      F('version', 'Offer version', 'text', { required: true }),
      F('presented', 'Presentation date', 'date', { required: true }),
      F('approverRole', 'Approver role', 'text', { max: 100 }),
      F('meetingEvidenceRef', 'Meeting evidence reference', 'text', { max: 100 }),
      F('writtenTermsSent', 'Written terms sent', 'bool'),
      F('verified', 'Verified presentation', 'bool'),
      F('response', 'Response', 'text', { max: 500 }),
      F('objection', 'Objection', 'text', { max: 500 }),
      F('expectedDecisionDate', 'Expected decision date', 'date'),
      F('followUp', 'Follow-up action', 'text', { max: 500 })
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'College', value: r => dash(r.college) },
      { label: 'Version', value: r => dash(r.version) },
      { label: 'Presented', value: r => dash(r.presented) },
      { label: 'Verified', value: r => yesNo(r.verified) },
      { label: 'Response', value: r => dash(r.response) }
    ]
  },
  {
    id: 'payments', label: 'Paid pilots', collection: 'payments', deletable: false,
    help: 'Cleared ₹2,500 institutional transfers matched to verified offers. Unique private receipt IDs; record a refund date instead of deleting.',
    fields: [
      F('id', 'Payment ID', 'text', { required: true }),
      F('college', 'College ID', 'text', { required: true }),
      F('offerId', 'Offer ID', 'text', { required: true }),
      F('receipt', 'Private receipt ID', 'text', { required: true }),
      F('cleared', 'Cleared date', 'date', { required: true }),
      F('rupees', 'Rupees', 'int', { required: true, hint: 'Fixed at 2500' }),
      F('refunded', 'Refunded date', 'date')
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'College', value: r => dash(r.college) },
      { label: 'Receipt', value: r => dash(r.receipt) },
      { label: 'Cleared', value: r => dash(r.cleared) },
      { label: 'Amount', value: r => rupees(r.rupees) },
      { label: 'Refunded', value: r => dash(r.refunded) }
    ]
  },
  {
    id: 'classes', label: 'Class results', collection: 'classes', deletable: false,
    help: 'Aggregate counts only. Independent correct, incorrect, assisted and incomplete must sum to attendance (task 8).',
    fields: [
      F('id', 'Class ID', 'text', { required: true }),
      F('college', 'College ID', 'text', { required: true }),
      F('heldOn', 'Class date', 'date', { required: true }),
      F('attendance', 'Attendance', 'int', { required: true }),
      F('correct', 'Independent correct', 'int', { required: true }),
      F('incorrect', 'Independent incorrect', 'int', { required: true }),
      F('assisted', 'Assisted completions', 'int', { required: true }),
      F('incomplete', 'Incomplete tasks', 'int', { required: true }),
      F('lecturerPrepMinutes', 'Lecturer prep minutes', 'int'),
      F('deliveryCostRupees', 'Delivery cost (₹)', 'int'),
      F('notes', 'Notes', 'text', { max: 1000 }),
      F('confirmedWithLecturer', 'Confirmed with lecturer', 'bool')
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'College', value: r => dash(r.college) },
      { label: 'Date', value: r => dash(r.heldOn) },
      { label: 'Attendance', value: r => dash(r.attendance) },
      { label: 'Independent correct', value: r => dash(r.correct) }
    ]
  },
  {
    id: 'orders', label: 'Annual orders', collection: 'orders', deletable: false,
    help: 'Written ₹25,000 commitments from paid pilot colleges. Pilot credit counts once (task 9).',
    fields: [
      F('id', 'Order ID', 'text', { required: true }),
      F('college', 'College ID', 'text', { required: true }),
      F('signed', 'Signed date', 'date', { required: true }),
      F('rupees', 'Annual fee (₹)', 'int', { required: true, hint: 'Fixed at 25000' }),
      F('signatoryRole', 'Authorised signatory role', 'text', { max: 100 }),
      F('conditions', 'Conditions', 'text', { max: 1000 })
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'College', value: r => dash(r.college) },
      { label: 'Signed', value: r => dash(r.signed) },
      { label: 'Amount', value: r => rupees(r.rupees) }
    ]
  },
  {
    id: 'costs', label: 'Cost log', collection: 'costs',
    help: 'Record all outreach, delivery, hosting, support and founder hours including unsuccessful sales (task 9).',
    fields: [
      F('id', 'Entry ID', 'text', { required: true }),
      F('entryDate', 'Date', 'date', { required: true }),
      F('category', 'Category', 'enum', { required: true,
        values: ['outreach', 'delivery', 'onboarding', 'hosting', 'support', 'founder_time', 'production'] }),
      F('description', 'Description', 'text', { required: true, max: 300 }),
      F('rupees', 'Amount (₹)', 'int', { required: true }),
      F('college', 'College ID (optional)', 'text', { max: 64 })
    ],
    columns: [
      { label: 'ID', value: r => dash(r.id) },
      { label: 'Date', value: r => dash(r.entryDate) },
      { label: 'Category', value: r => dash(r.category) },
      { label: 'Description', value: r => dash(r.description) },
      { label: 'Amount', value: r => rupees(r.rupees) }
    ]
  },
  { id: 'users', label: 'Access', collection: null, help: 'Founder-only role management.' },
  { id: 'audit', label: 'Audit log', collection: null, help: 'Founder-only record of changes (latest 100).' }
];

export const SECTION_BY_ID = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
