const express = require('express');
const { verifyFirebaseToken, authenticate, optionalAuthenticate, authenticateAdmin, allowRoles } = require('../Middleware/auth');
const { authLimiter } = require('../Middleware/rateLimit');
const auth = require('../controller/authController');
const user = require('../controller/userController');
const discovery = require('../controller/discoveryController');
const admin = require('../controller/adminController');
const adminAuth = require('../controller/adminAuthController');
const media = require('../controller/mediaController');
const premium = require('../controller/premiumController');
const banners = require('../controller/bannerController');
const { send } = require('../utils/http');
const mongoose = require('mongoose');

const router = express.Router();
const adminRole = allowRoles('admin', 'super_admin');
const superAdminRole = allowRoles('super_admin');

router.get('/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return send(res, { status: connected ? 'ok' : 'unavailable', database: connected ? 'connected' : 'disconnected', time: new Date().toISOString() }, { status: connected ? 200 : 503 });
});
router.post('/auth/sync', authLimiter, verifyFirebaseToken, auth.syncProfile);
router.post('/admin/auth/login', authLimiter, adminAuth.login);
router.get('/users/me', authenticate, user.me);
router.get('/premium/offer', premium.getPublicOffer);
router.get('/premium/me', authenticate, premium.getMyEntitlement);
router.post('/premium/orders', authenticate, premium.createOrder);
router.post('/premium/verify', authenticate, premium.verifyPayment);
router.post('/webhooks/razorpay', premium.webhook);
router.patch('/users/me', authenticate, user.updateMe);
router.delete('/users/me', authenticate, user.deleteMe);
router.get('/users/me/saved-jobs', authenticate, user.savedJobs);
router.put('/users/me/saved-jobs/:jobId', authenticate, user.saveJob);
router.delete('/users/me/saved-jobs/:jobId', authenticate, user.unsaveJob);

router.get('/home', optionalAuthenticate, discovery.home);
router.get('/jobs', discovery.listJobs);
router.get('/jobs/:id', discovery.getJob);
router.get('/companies', authenticate, premium.requirePremium, discovery.listCompanies);
router.get('/companies/:id', authenticate, premium.requirePremium, discovery.getCompany);
router.get('/categories', discovery.listCategories);
router.get('/banners', banners.listPublic);

router.post('/admin/jobs', authenticateAdmin, adminRole, admin.createJob);
router.get('/admin/jobs', authenticateAdmin, adminRole, admin.listAdminJobs);
router.patch('/admin/jobs/:id', authenticateAdmin, adminRole, admin.updateJob);
router.patch('/admin/jobs/:id/status', authenticateAdmin, adminRole, admin.jobStatus);
router.delete('/admin/jobs/:id', authenticateAdmin, adminRole, admin.deleteJob);
router.post('/admin/companies', authenticateAdmin, adminRole, admin.createCompany);
router.get('/admin/companies', authenticateAdmin, adminRole, admin.listAdminCompanies);
router.patch('/admin/companies/:id', authenticateAdmin, adminRole, admin.updateCompany);
router.patch('/admin/companies/:id/status', authenticateAdmin, adminRole, admin.companyStatus);
router.delete('/admin/companies/:id', authenticateAdmin, adminRole, admin.deleteCompany);
router.post('/admin/categories', authenticateAdmin, adminRole, admin.createCategory);
router.get('/admin/categories', authenticateAdmin, adminRole, admin.listAdminCategories);
router.patch('/admin/categories/:id', authenticateAdmin, adminRole, admin.updateCategory);
router.delete('/admin/categories/:id', authenticateAdmin, adminRole, admin.deleteCategory);
router.post('/admin/banners', authenticateAdmin, adminRole, banners.create);
router.get('/admin/banners', authenticateAdmin, adminRole, banners.listAdmin);
router.patch('/admin/banners/:id', authenticateAdmin, adminRole, banners.update);
router.patch('/admin/banners/:id/status', authenticateAdmin, adminRole, banners.setStatus);
router.delete('/admin/banners/:id', authenticateAdmin, adminRole, banners.remove);
router.get('/admin/dashboard', authenticateAdmin, adminRole, admin.dashboard);
router.get('/admin/premium/offer', authenticateAdmin, adminRole, premium.getAdminOffer);
router.patch('/admin/premium/offer', authenticateAdmin, superAdminRole, premium.updateOffer);
router.get('/admin/payments', authenticateAdmin, adminRole, premium.listPayments);
router.get('/admin/me', authenticateAdmin, adminRole, adminAuth.me);
router.patch('/admin/me/password', authenticateAdmin, adminRole, adminAuth.changePassword);
router.post('/admin/media/signature', authenticateAdmin, adminRole, media.signUpload);
router.get('/admin/admins', authenticateAdmin, superAdminRole, adminAuth.list);
router.post('/admin/admins', authenticateAdmin, superAdminRole, adminAuth.create);
router.patch('/admin/admins/:id', authenticateAdmin, superAdminRole, adminAuth.update);
router.get('/admin/users', authenticateAdmin, adminRole, admin.listAdminUsers);
router.patch('/admin/users/:id/status', authenticateAdmin, adminRole, admin.setUserStatus);
router.get('/admin/audit-logs', authenticateAdmin, superAdminRole, admin.auditLogs);

module.exports = router;

