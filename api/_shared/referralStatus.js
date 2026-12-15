const TRANSITIONS = {
  under_review: { from: ['pending'], update: { status: 'pending', pipeline_stage: 'under_review', progress: 35 }, notificationType: 'referral_under_review' },
  accepted: { from: ['pending'], update: { status: 'accepted', pipeline_stage: 'accepted', progress: 75 }, notificationType: 'referral_accepted' },
  rejected: { from: ['pending'], update: { status: 'rejected', pipeline_stage: 'closed', progress: 0 }, notificationType: 'referral_declined' },
  referral_submitted: { from: ['accepted'], update: { status: 'referral_submitted', pipeline_stage: 'referral_submitted', progress: 85 }, notificationType: 'referral_submitted' },
};

export const REFERRAL_STATUS_VALUES = Object.keys(TRANSITIONS);

export function referralStatusUpdate(target, currentStatus) {
  const rule = TRANSITIONS[target];
  if (!rule || !rule.from.includes(currentStatus)) return { ok: false };
  return { ok: true, update: { ...rule.update }, notificationType: rule.notificationType };
}
