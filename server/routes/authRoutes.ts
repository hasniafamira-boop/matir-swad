import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { mutateDb, readDb } from '../db/repository.ts';
import { authenticate, signAuthToken, toSafeUser, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidEmail, isValidPhoneBD, sanitizeString } from '../utils/validators.ts';

const router = Router();

function generateReferralCode(name: string): string {
  const prefix = name
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'M');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

router.get('/admin-status', async (_req, res) => {
  const db = await readDb();
  const hasAdmin = db.users.some((u) => u.role === 'admin');
  const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({ hasAdmin, envPasscodeConfigured });
});

router.post('/claim-admin', async (req, res) => {
  const name = sanitizeString(req.body?.name, 80);
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

  if (!name || !isValidEmail(email) || password.length < 8) {
    return res.status(400).json({ error: 'সঠিক নাম, ইমেইল এবং অন্তত ৮ অক্ষরের পাসওয়ার্ড দিন।' });
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && passcode !== envPasscode) {
    return res.status(403).json({ error: 'অ্যাডমিন পাসকোডটি সঠিক নয়।' });
  }

  try {
    const result = await mutateDb(async (db) => {
      const existingAdmin = db.users.some((u) => u.role === 'admin');
      if (existingAdmin && !envPasscode) {
        throw new Error('ADMIN_ALREADY_CLAIMED');
      }
      const existingUser = db.users.find((u) => u.email === email);
      if (existingUser) {
        throw new Error('EMAIL_EXISTS');
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const now = new Date().toISOString();
      const adminUser = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        phone: sanitizeString(req.body?.phone, 20),
        passwordHash,
        role: 'admin' as const,
        isBlocked: false,
        loyaltyPoints: 0,
        referralCode: generateReferralCode(name),
        addresses: [],
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(adminUser);
      return adminUser;
    });

    const token = signAuthToken(result);
    res.status(201).json({ token, user: toSafeUser(result) });
  } catch (err) {
    if (err instanceof Error && err.message === 'ADMIN_ALREADY_CLAIMED') {
      return res.status(403).json({ error: 'অ্যাডমিন অ্যাকাউন্ট আগেই তৈরি করা আছে। অনুগ্রহ করে লগইন করুন।' });
    }
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      return res.status(409).json({ error: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট তৈরি করা আছে।' });
    }
    res.status(500).json({ error: 'অ্যাডমিন অ্যাকাউন্ট তৈরি করা সম্ভব হয়নি।' });
  }
});

router.post('/register', async (req, res) => {
  const name = sanitizeString(req.body?.name, 80);
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 20);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const referralCodeInput = sanitizeString(req.body?.referralCode, 20).toUpperCase();

  if (!name || !isValidEmail(email)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে আপনার পুরো নাম ও সঠিক ইমেইল ঠিকানা লিখুন।' });
  }
  if (!isValidPhoneBD(phone)) {
    return res.status(400).json({ error: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }

  try {
    const newUser = await mutateDb(async (db) => {
      if (db.users.some((u) => u.email === email)) {
        throw new Error('EMAIL_EXISTS');
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const now = new Date().toISOString();
      let starterPoints = 50;
      let referredBy: string | undefined;

      if (referralCodeInput) {
        const referrer = db.users.find((u) => u.referralCode === referralCodeInput && !u.isBlocked);
        if (referrer) {
          referredBy = referrer.id;
          starterPoints += 50;
          referrer.loyaltyPoints += 100;
          db.notifications.unshift({
            id: `notif-${crypto.randomUUID()}`,
            userId: referrer.id,
            title: 'রেফারেল বোনাস যোগ হয়েছে',
            message: `${name} আপনার রেফারেল কোড ব্যবহার করে মাটির স্বাদ-এ যুক্ত হয়েছেন। আপনি ১০০ লয়্যালটি পয়েন্ট পেয়েছেন।`,
            type: 'loyalty',
            isRead: false,
            link: '/dashboard',
            createdAt: now,
          });
        }
      }

      const user = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        phone,
        passwordHash,
        role: 'customer' as const,
        isBlocked: false,
        loyaltyPoints: starterPoints,
        referralCode: generateReferralCode(name),
        referredBy,
        addresses: [],
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID()}`,
        userId: user.id,
        title: 'মাটির স্বাদ-এ স্বাগতম',
        message: `আপনার প্রথম অর্ডারের জন্য স্বাগতম বোনাস হিসেবে ${starterPoints} লয়্যালটি পয়েন্ট যোগ করা হয়েছে।`,
        type: 'loyalty',
        isRead: false,
        link: '/shop',
        createdAt: now,
      });
      return user;
    });

    const token = signAuthToken(newUser);
    res.status(201).json({ token, user: toSafeUser(newUser) });
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      return res.status(409).json({ error: 'এই ইমেইল দিয়ে আগেই একটি অ্যাকাউন্ট খোলা আছে।' });
    }
    res.status(500).json({ error: 'এই মুহূর্তে অ্যাকাউন্ট তৈরি করা যাচ্ছে না।' });
  }
});

router.post('/login', async (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ error: 'ইমেইল এবং পাসওয়ার্ড দেওয়া আবশ্যক।' });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ error: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' });
  }
  if (user.isBlocked) {
    return res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে। সহায়তার জন্য যোগাযোগ করুন।' });
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  let isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch && user.role === 'admin' && envPasscode && password === envPasscode) {
    isMatch = true;
  }

  if (!isMatch) {
    return res.status(401).json({ error: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' });
  }

  const token = signAuthToken(user);
  res.json({ token, user: toSafeUser(user) });
});

router.post('/forgot-password', async (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 20);
  if (!isValidEmail(email) || !phone) {
    return res.status(400).json({ error: 'নিবন্ধিত ইমেইল ও মোবাইল নম্বর উভয়ই দিন।' });
  }

  try {
    const verificationPassed = await mutateDb(async (db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user) return false;
      const cleanStored = user.phone.replace(/\D/g, '');
      const cleanInput = phone.replace(/\D/g, '');
      if (!cleanStored || cleanStored.slice(-8) !== cleanInput.slice(-8)) {
        return false;
      }
      const rawCode = crypto.randomInt(100000, 999999).toString();
      user.resetTokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
      user.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      user.updatedAt = new Date().toISOString();
      return rawCode;
    });

    if (!verificationPassed) {
      return res.status(400).json({
        error: 'এই ইমেইল ও মোবাইল নম্বরের সাথে মিল রয়েছে এমন কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
      });
    }

    res.json({
      message: 'যাচাই সম্পন্ন হয়েছে। নিচের ৬ সংখ্যার রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড সেট করুন।',
      recoveryCodePreview: verificationPassed,
    });
  } catch {
    res.status(500).json({ error: 'পাসওয়ার্ড রিসেট অনুরোধ প্রক্রিয়াকরণ করা যায়নি।' });
  }
});

router.post('/reset-password', async (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const code = sanitizeString(req.body?.code, 12);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!isValidEmail(email) || !code || newPassword.length < 6) {
    return res.status(400).json({ error: 'সঠিক ইমেইল, রিকভারি কোড এবং কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।' });
  }

  try {
    const updated = await mutateDb(async (db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) return false;
      if (new Date(user.resetTokenExpiresAt).getTime() < Date.now()) return false;
      const incomingHash = crypto.createHash('sha256').update(code).digest('hex');
      if (incomingHash !== user.resetTokenHash) return false;
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      user.resetTokenHash = undefined;
      user.resetTokenExpiresAt = undefined;
      user.updatedAt = new Date().toISOString();
      return true;
    });

    if (!updated) {
      return res.status(400).json({ error: 'রিকভারি কোডটি ভুল অথবা মেয়াদ উত্তীর্ণ হয়েছে।' });
    }
    res.json({ message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। এখন লগইন করতে পারবেন।' });
  } catch {
    res.status(500).json({ error: 'পাসওয়ার্ড রিসেট করা সম্ভব হয়নি।' });
  }
});

router.get('/me', authenticate, (req: AuthenticatedRequest, res) => {
  res.json({ user: toSafeUser(req.authUser!) });
});

router.put('/profile', authenticate, async (req: AuthenticatedRequest, res) => {
  const name = sanitizeString(req.body?.name, 80);
  const phone = sanitizeString(req.body?.phone, 20);
  if (!name || !isValidPhoneBD(phone)) {
    return res.status(400).json({ error: 'সঠিক নাম ও মোবাইল নম্বর দিন।' });
  }

  const user = await mutateDb((db) => {
    const target = db.users.find((u) => u.id === req.authUser!.id);
    if (!target) throw new Error('NOT_FOUND');
    target.name = name;
    target.phone = phone;
    target.updatedAt = new Date().toISOString();
    return target;
  });

  res.json({ user: toSafeUser(user) });
});

router.put('/password', authenticate, async (req: AuthenticatedRequest, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }

  const isMatch = await bcrypt.compare(currentPassword, req.authUser!.passwordHash);
  if (!isMatch) {
    return res.status(400).json({ error: 'বর্তমান পাসওয়ার্ডটি সঠিক নয়।' });
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await mutateDb((db) => {
    const target = db.users.find((u) => u.id === req.authUser!.id);
    if (target) {
      target.passwordHash = newHash;
      target.updatedAt = new Date().toISOString();
    }
  });

  res.json({ message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' });
});

router.post('/addresses', authenticate, async (req: AuthenticatedRequest, res) => {
  const label = sanitizeString(req.body?.label, 30) || 'বাসা';
  const recipientName = sanitizeString(req.body?.recipientName, 80);
  const phone = sanitizeString(req.body?.phone, 20);
  const street = sanitizeString(req.body?.street, 200);
  const area = sanitizeString(req.body?.area, 80);
  const city = sanitizeString(req.body?.city, 60);
  const district = sanitizeString(req.body?.district, 60);
  const postalCode = sanitizeString(req.body?.postalCode, 15);
  const isDefault = Boolean(req.body?.isDefault);

  if (!recipientName || !isValidPhoneBD(phone) || !street || !city || !district) {
    return res.status(400).json({ error: 'প্রাপকের নাম, মোবাইল নম্বর, ঠিকানা, বিভাগ ও জেলা দেওয়া আবশ্যক।' });
  }

  const user = await mutateDb((db) => {
    const target = db.users.find((u) => u.id === req.authUser!.id);
    if (!target) throw new Error('NOT_FOUND');
    if (isDefault || target.addresses.length === 0) {
      target.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    target.addresses.push({
      id: `addr-${crypto.randomUUID()}`,
      label,
      recipientName,
      phone,
      street,
      area: area || city,
      city,
      district,
      postalCode: postalCode || '1000',
      isDefault: isDefault || target.addresses.length === 0,
    });
    target.updatedAt = new Date().toISOString();
    return target;
  });

  res.status(201).json({ user: toSafeUser(user) });
});

router.delete('/addresses/:id', authenticate, async (req: AuthenticatedRequest, res) => {
  const addrId = sanitizeString(req.params.id, 60);
  const user = await mutateDb((db) => {
    const target = db.users.find((u) => u.id === req.authUser!.id);
    if (!target) throw new Error('NOT_FOUND');
    target.addresses = target.addresses.filter((a) => a.id !== addrId);
    if (target.addresses.length > 0 && !target.addresses.some((a) => a.isDefault)) {
      target.addresses[0].isDefault = true;
    }
    target.updatedAt = new Date().toISOString();
    return target;
  });

  res.json({ user: toSafeUser(user) });
});

export default router;
