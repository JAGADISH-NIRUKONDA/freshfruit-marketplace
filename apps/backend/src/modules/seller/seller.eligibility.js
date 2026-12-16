import { FarmerProfile } from '../admin/models/farmerprofile.model.js';
import { User } from '../auth/user.model.js';
import { SellerDocument } from './seller.documents.js';
import { AppError } from '../../utils/response.js';

const states = new Map([
  ['PENDING', 'pending'],
  ['ACTIVE', 'approved'],
  ['REJECTED', 'rejected'],
  ['SUSPENDED', 'suspended'],
]);

export function verificationState(status) {
  const value = states.get(status) || status;
  if (![...states.values(), 'under_review'].includes(value)) {
    throw new AppError('Invalid seller status', 400);
  }
  return value;
}

const labels = {
  'identity-proof': 'identity proof',
  'business-registration': 'business registration',
  'food-safety-licence': 'food safety licence',
};

export function evaluateAccount(profile, documents) {
  const status =
    profile?.isActive === false
      ? 'SUSPENDED'
      : [...states].find(([, value]) => value === profile?.verificationStatus)?.[0] || 'PENDING';
  const actions = [];
  if (status === 'PENDING') actions.push('Administrator approval is pending.');
  if (status === 'SUSPENDED' || status === 'REJECTED') {
    actions.push(
      [profile.rejectionReason, 'Contact support for an account review.'].filter(Boolean).join(' ')
    );
  }
  if (!profile?.onboarding?.submittedAt) actions.push('Complete and submit onboarding.');
  for (const [kind, label] of Object.entries(labels)) {
    const doc = documents.find((item) => item.kind === kind);
    if (!doc && kind === 'food-safety-licence') continue;
    if (!doc) actions.push(`Upload your ${label}.`);
    else if (doc.status === 'REJECTED') actions.push(`Resubmit your ${label} in Documents.`);
    else if (doc.status !== 'VERIFIED') actions.push(`Your ${label} is awaiting verification.`);
  }
  return { status, eligible: actions.length === 0, actions };
}

async function accounts(ids) {
  const [profiles, documents] = await Promise.all([
    FarmerProfile.find({ userId: { $in: ids } })
      .select('userId verificationStatus isActive rejectionReason +onboarding')
      .lean(),
    SellerDocument.find({ sellerId: { $in: ids } })
      .select('sellerId kind status')
      .lean(),
  ]);
  const byUser = new Map(profiles.map(profile => [String(profile.userId), profile]));
  const bySeller = new Map();
  for (const doc of documents) {
    const key = String(doc.sellerId);
    if (!bySeller.has(key)) bySeller.set(key, []);
    bySeller.get(key).push(doc);
  }
  return ids.map(id => evaluateAccount(byUser.get(String(id)), bySeller.get(String(id)) || []));
}

// Public queries must apply eligibility before sorting, pagination and counts.
export async function marketplaceFilter(sellerId) {
  const users = { role: 'seller', isActive: true };
  if (sellerId !== undefined) users._id = sellerId;
  const ids = await User.distinct('_id', users);
  const results = await accounts(ids);
  return {
    status: 'active',
    archivedAt: null,
    sellerId: { $in: ids.filter((id, index) => results[index].eligible) },
  };
}

export async function getAccount(id) {
  const [account] = await accounts([id]);
  return account;
}

export async function requirePublishing(id) {
  if (!id || !(await getAccount(id)).eligible) {
    throw new AppError('Publishing restricted. Check seller account requirements.', 403);
  }
}

export async function requireOrderEligibility(items) {
  const ids = [...new Set(items.map((item) => String(item.sellerId)))];
  if (
    !ids.length ||
    items.some((item) => !item.sellerId) ||
    (await accounts(ids)).some((account) => !account.eligible)
  ) {
    throw new AppError('A seller is currently unable to accept new orders.', 403);
  }
}

export async function checkNewOrder(order) {
  if (!['accepted', 'dispatched', 'in_transit', 'delivered'].includes(order.status)) {
    await requireOrderEligibility(order.items);
  }
}
