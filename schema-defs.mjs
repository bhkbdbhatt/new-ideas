// Field specifications for the validation workbench. Every write is whitelisted.
export const SPECS = {
  sources: {
    table: 'sources',
    columns: {
      id: 'id', issuingBody: 'issuing_body', issuedOn: 'issued_on', url: 'url', page: 'page',
      applicability: 'applicability', outcomeQuote: 'outcome_quote', searches: 'searches',
      verifiedBy: 'verified_by', verifiedAt: 'verified_at'
    },
    fields: {
      id: { type: 'id', required: true },
      issuingBody: { type: 'text', required: true, max: 120 },
      issuedOn: { type: 'date' },
      url: { type: 'text', max: 500 },
      page: { type: 'text', max: 60 },
      applicability: { type: 'text', max: 500 },
      outcomeQuote: { type: 'text', max: 1000 },
      searches: { type: 'text', max: 1000 },
      verifiedBy: { type: 'text', max: 100 },
      verifiedAt: { type: 'date' }
    }
  },
  buyers: {
    table: 'buyers',
    columns: {
      id: 'id', institutionRef: 'institution_ref', level1Teaching: 'level1_teaching',
      gujaratiCohort: 'gujarati_cohort', authority25000: 'authority_25000', status: 'status',
      introRoute: 'intro_route', nextContact: 'next_contact', evidenceDate: 'evidence_date'
    },
    fields: {
      id: { type: 'id', required: true },
      institutionRef: { type: 'text', required: true, max: 120 },
      level1Teaching: { type: 'bool', required: true },
      gujaratiCohort: { type: 'bool', required: true },
      authority25000: { type: 'bool', required: true },
      status: { type: 'enum', required: true, values: ['confirmed', 'unverified', 'disqualified'] },
      introRoute: { type: 'text', max: 300 },
      nextContact: { type: 'text', max: 300 },
      evidenceDate: { type: 'date' }
    }
  },
  interviews: {
    table: 'interviews',
    columns: {
      id: 'id', college: 'college', interviewDate: 'interview_date', lecturerRole: 'lecturer_role',
      currentMaterials: 'current_materials', prepMinutes: 'prep_minutes',
      studentDifficulty: 'student_difficulty', workaround: 'workaround', worksWell: 'works_well',
      gapLinked: 'gap_linked', confirmedWithLecturer: 'confirmed_with_lecturer'
    },
    fields: {
      id: { type: 'id', required: true },
      college: { type: 'id', required: true },
      interviewDate: { type: 'date', required: true },
      lecturerRole: { type: 'text', max: 100 },
      currentMaterials: { type: 'text', max: 1000 },
      prepMinutes: { type: 'int', max: 600 },
      studentDifficulty: { type: 'text', max: 1000 },
      workaround: { type: 'text', max: 1000 },
      worksWell: { type: 'text', max: 1000 },
      gapLinked: { type: 'bool', required: true },
      confirmedWithLecturer: { type: 'bool', required: true }
    }
  },
  'offer-versions': {
    table: 'offer_versions',
    idColumn: 'version',
    columns: {
      version: 'version', lessonReady: 'lesson_ready', offlineReady: 'offline_ready',
      rehearsalMinutes: 'rehearsal_minutes', passTargetPct: 'pass_target_pct',
      terms: 'terms', approvedAt: 'approved_at', approvedBy: 'approved_by'
    },
    fields: {
      version: { type: 'id', required: true },
      lessonReady: { type: 'bool', required: true },
      offlineReady: { type: 'bool', required: true },
      rehearsalMinutes: { type: 'int', min: 1, max: 30 },
      passTargetPct: { type: 'int', min: 80, max: 80, required: true },
      terms: { type: 'text', max: 2000 },
      approvedAt: { type: 'date' },
      approvedBy: { type: 'text', max: 100 }
    }
  },
  offers: {
    table: 'offers',
    columns: {
      id: 'id', college: 'college', version: 'version', presented: 'presented',
      approverRole: 'approver_role', meetingEvidenceRef: 'meeting_evidence_ref',
      writtenTermsSent: 'written_terms_sent', verified: 'verified', response: 'response',
      objection: 'objection', expectedDecisionDate: 'expected_decision_date', followUp: 'follow_up'
    },
    fields: {
      id: { type: 'id', required: true },
      college: { type: 'id', required: true },
      version: { type: 'id', required: true },
      presented: { type: 'date', required: true },
      approverRole: { type: 'text', max: 100 },
      meetingEvidenceRef: { type: 'text', max: 100 },
      writtenTermsSent: { type: 'bool', required: true },
      verified: { type: 'bool', required: true },
      response: { type: 'text', max: 500 },
      objection: { type: 'text', max: 500 },
      expectedDecisionDate: { type: 'date' },
      followUp: { type: 'text', max: 500 }
    }
  },
  payments: {
    table: 'payments',
    columns: {
      id: 'id', college: 'college', offerId: 'offer_id', receipt: 'receipt',
      cleared: 'cleared', rupees: 'rupees', refunded: 'refunded'
    },
    fields: {
      id: { type: 'id', required: true },
      college: { type: 'id', required: true },
      offerId: { type: 'id', required: true },
      receipt: { type: 'id', required: true },
      cleared: { type: 'date', required: true },
      rupees: { type: 'int', min: 2500, max: 2500, required: true },
      refunded: { type: 'date' }
    }
  },
  classes: {
    table: 'classes',
    columns: {
      id: 'id', college: 'college', heldOn: 'held_on', attendance: 'attendance',
      correct: 'correct', incorrect: 'incorrect', assisted: 'assisted', incomplete: 'incomplete',
      lecturerPrepMinutes: 'lecturer_prep_minutes', deliveryCostRupees: 'delivery_cost_rupees',
      notes: 'notes', confirmedWithLecturer: 'confirmed_with_lecturer'
    },
    fields: {
      id: { type: 'id', required: true },
      college: { type: 'id', required: true },
      heldOn: { type: 'date', required: true },
      attendance: { type: 'int', required: true, max: 10000 },
      correct: { type: 'int', required: true, max: 10000 },
      incorrect: { type: 'int', required: true, max: 10000 },
      assisted: { type: 'int', required: true, max: 10000 },
      incomplete: { type: 'int', required: true, max: 10000 },
      lecturerPrepMinutes: { type: 'int', max: 600 },
      deliveryCostRupees: { type: 'int', max: 1000000 },
      notes: { type: 'text', max: 1000 },
      confirmedWithLecturer: { type: 'bool', required: true }
    }
  },
  orders: {
    table: 'orders',
    columns: {
      id: 'id', college: 'college', signed: 'signed', rupees: 'rupees',
      signatoryRole: 'signatory_role', conditions: 'conditions'
    },
    fields: {
      id: { type: 'id', required: true },
      college: { type: 'id', required: true },
      signed: { type: 'date', required: true },
      rupees: { type: 'int', min: 25000, max: 25000, required: true },
      signatoryRole: { type: 'text', max: 100 },
      conditions: { type: 'text', max: 1000 }
    }
  },
  costs: {
    table: 'cost_entries',
    columns: {
      id: 'id', entryDate: 'entry_date', category: 'category', description: 'description',
      rupees: 'rupees', college: 'college', recordedBy: 'recorded_by'
    },
    fields: {
      id: { type: 'id', required: true },
      entryDate: { type: 'date', required: true },
      category: { type: 'enum', required: true, values: ['outreach', 'delivery', 'onboarding', 'hosting', 'support', 'founder_time', 'production'] },
      description: { type: 'text', required: true, max: 300 },
      rupees: { type: 'int', required: true, max: 10000000 },
      college: { type: 'id' }
    }
  }
};

export const COLLECTION_NAMES = Object.keys(SPECS);
