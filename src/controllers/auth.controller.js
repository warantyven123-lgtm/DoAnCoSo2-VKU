import bcrypt from 'bcryptjs';
import { UserModel } from '../models/user.model.js';
import { signToken } from '../middlewares/auth.middleware.js';

export function register(req, res) {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const phone = String(req.body.phone || '').trim() || null;
  const role = req.body.role === 'volunteer' ? 'volunteer' : 'user';

  if (name.length < 2) return res.status(400).json({ error: 'Tên tối thiểu 2 ký tự' });
  if (!email.includes('@')) return res.status(400).json({ error: 'Email không hợp lệ' });
  if (password.length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });

  if (UserModel.findByEmail(email)) {
    return res.status(409).json({ error: 'Email này đã được đăng ký' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const user = UserModel.create({ name, email, passwordHash, phone, role });
  res.status(201).json({ token: signToken(user), user });
}

export function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const user = UserModel.findByEmail(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
  }
  if (user.is_locked) {
    return res.status(403).json({ error: 'Tài khoản đã bị khóa bởi quản trị viên' });
  }

  const { password_hash: _hidden, ...safeUser } = user;
  res.json({ token: signToken(safeUser), user: safeUser });
}

export function getMe(req, res) {
  res.json({ user: req.user });
}
