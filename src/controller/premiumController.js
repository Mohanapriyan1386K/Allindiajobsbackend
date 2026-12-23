const crypto = require('crypto');
const axios = require('axios');
const PremiumOffer = require('../models/PremiumOffer');
const Payment = require('../models/Payment');
const Entitlement = require('../models/Entitlement');
const User = require('../models/User');
const { env } = require('../config/env');
const { send, parsePagination, paginationMeta, httpError, escapeRegex } = require('../utils/http');
const { recordAudit } = require('../service/audit');

const PRODUCT = 'premium-company-directory';
function razorpay() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) throw httpError(503, 'Razorpay is not configured');
  return axios.create({ baseURL: 'https://api.razorpay.com/v1', auth: { username: env.razorpayKeyId, password: env.razorpayKeySecret }, timeout: 15000 });
}
async function offer() {
  let item = await PremiumOffer.findOne({ code: PRODUCT });
  if (!item) item = await PremiumOffer.create({ code: PRODUCT });
  return item;
}
const publicOffer = (item) => ({ code: item.code, title: item.title, amountPaise: item.amountPaise, amount: item.amountPaise / 100, currency: item.currency, active: item.active, purchaseType: 'one_time', accessDuration: 'lifetime' });
async function activeEntitlement(userId) { return Entitlement.findOne({ userId, productCode: PRODUCT, status: 'active', $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }); }
async function grant(payment) {
  if (!payment || payment.status === 'refunded') return;
  if (payment.status !== 'paid') { payment.status = 'paid'; payment.paidAt ||= new Date(); await payment.save(); }
  await Entitlement.updateOne({ userId: payment.userId, productCode: PRODUCT }, { $setOnInsert: { status: 'active', paymentId: payment._id, grantedAt: payment.paidAt || new Date(), expiresAt: null } }, { upsert: true });
}
async function getPublicOffer(req, res) { return send(res, publicOffer(await offer())); }
async function getMyEntitlement(req, res) { const item = await activeEntitlement(req.user._id); return send(res, { hasAccess: Boolean(item), entitlement: item }); }
async function requirePremium(req, res, next) {
  try {
    if (req.adminAccount || await activeEntitlement(req.user._id)) return next();
    throw httpError(403, 'Premium company directory access is required', [{ code: 'PREMIUM_REQUIRED', offerPath: '/premium/offer' }]);
  } catch (error) { return next(error); }
}
async function createOrder(req, res) {
  if (req.adminAccount) throw httpError(403, 'A mobile user account is required');
  if (await activeEntitlement(req.user._id)) throw httpError(409, 'Premium company directory access is already active');
  const item = await offer();
  if (!item.active) throw httpError(403, 'Premium purchase is currently unavailable');
  const { data } = await razorpay().post('/orders', { amount: item.amountPaise, currency: item.currency, receipt: `pcd_${req.user._id}_${Date.now()}`.slice(0, 40), notes: { userId: String(req.user._id), offerCode: PRODUCT } });
  const payment = await Payment.create({ userId: req.user._id, offerCode: PRODUCT, amountPaise: item.amountPaise, currency: item.currency, razorpayOrderId: data.id });
  return send(res, { paymentId: payment._id, keyId: env.razorpayKeyId, orderId: data.id, amount: data.amount, currency: data.currency, title: item.title }, { status: 201 });
}
async function verifyPayment(req, res) {
  if (req.adminAccount) throw httpError(403, 'A mobile user account is required');
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v.length < 300)) throw httpError(400, 'Razorpay order, payment and signature are required');
  const payment = await Payment.findOne({ razorpayOrderId: orderId, userId: req.user._id });
  if (!payment) throw httpError(404, 'Payment order was not found for this user');
  const expected = crypto.createHmac('sha256', env.razorpayKeySecret || '').update(`${orderId}|${paymentId}`).digest();
  let provided; try { provided = Buffer.from(signature, 'hex'); } catch { provided = Buffer.alloc(0); }
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) throw httpError(400, 'Payment signature is invalid');
  const { data: remote } = await razorpay().get(`/payments/${encodeURIComponent(paymentId)}`);
  if (remote.order_id !== orderId || remote.amount !== payment.amountPaise || remote.currency !== payment.currency) throw httpError(400, 'Payment details do not match the order');
  if (remote.status !== 'captured') throw httpError(409, 'Payment has not been captured');
  payment.razorpayPaymentId = paymentId; payment.method = remote.method || ''; await payment.save(); await grant(payment);
  return send(res, { verified: true, hasAccess: true });
}
async function webhook(req, res) {
  if (!env.razorpayWebhookSecret || !req.rawBody) throw httpError(503, 'Razorpay webhook is not configured');
  const signature = req.get('x-razorpay-signature') || '';
  const expected = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(req.rawBody).digest();
  let provided; try { provided = Buffer.from(signature, 'hex'); } catch { provided = Buffer.alloc(0); }
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) throw httpError(400, 'Invalid webhook signature');
  const entity = req.body?.payload?.payment?.entity;
  if (entity?.order_id) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && req.body?.event === 'payment.failed') {
      if (payment.status !== 'paid') { payment.status = 'failed'; payment.failureReason = String(entity.error_description || entity.error_reason || 'Payment failed').slice(0, 500); await payment.save(); }
    } else if (payment && req.body?.event === 'payment.captured' && entity.amount === payment.amountPaise && entity.currency === payment.currency) {
      payment.razorpayPaymentId = entity.id; payment.method = entity.method || payment.method; await payment.save(); await grant(payment);
    }
  }
  return res.status(200).json({ received: true });
}
async function getAdminOffer(req, res) { return send(res, publicOffer(await offer())); }
async function updateOffer(req, res) {
  const body = req.body || {};
  if (Object.keys(body).some((key) => !['title', 'amount', 'active'].includes(key))) throw httpError(400, 'Only title, amount and active may be updated');
  const item = await offer(); const before = item.toObject();
  if (body.title !== undefined) { if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 120) throw httpError(400, 'Title must be between 1 and 120 characters'); item.title = body.title.trim(); }
  if (body.amount !== undefined) { const paise = Math.round(Number(body.amount) * 100); if (!Number.isFinite(paise) || paise < 100 || paise > 100000000) throw httpError(400, 'Amount must be between ₹1 and ₹1,000,000'); item.amountPaise = paise; }
  if (body.active !== undefined) { if (typeof body.active !== 'boolean') throw httpError(400, 'active must be true or false'); item.active = body.active; }
  await item.save(); await recordAudit(req, 'premium.offer.update', 'premium_offer', item._id, before, item);
  return send(res, publicOffer(item), { message: 'Premium offer updated' });
}
async function listPayments(req, res) {
  const { page, limit, skip } = parsePagination(req.query); const filter = {};
  if (req.query.status) { if (!['created', 'paid', 'failed', 'refunded'].includes(req.query.status)) throw httpError(400, 'Invalid payment status'); filter.status = req.query.status; }
  if (req.query.q) {
    const q = String(req.query.q).trim().slice(0, 120); const regex = { $regex: escapeRegex(q), $options: 'i' };
    const users = await User.find({ $or: [{ email: regex }, { name: regex }] }).distinct('_id');
    filter.$or = [{ userId: { $in: users } }, { razorpayOrderId: q }, { razorpayPaymentId: q }];
  }
  const [items, total, revenue] = await Promise.all([Payment.find(filter).populate('userId', 'name email').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit), Payment.countDocuments(filter), Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amountPaise' } } }])]);
  return send(res, { items, revenuePaise: revenue[0]?.total || 0 }, { pagination: paginationMeta(page, limit, total) });
}
module.exports = { getPublicOffer, getMyEntitlement, requirePremium, createOrder, verifyPayment, webhook, getAdminOffer, updateOffer, listPayments };
