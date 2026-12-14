import { db } from '../config/db.js';

export const CategoryModel = {
  findAll() {
    return db.prepare('SELECT * FROM categories ORDER BY id ASC').all();
  },

  exists(id) {
    return Boolean(db.prepare('SELECT id FROM categories WHERE id = ?').get(id));
  },
};
