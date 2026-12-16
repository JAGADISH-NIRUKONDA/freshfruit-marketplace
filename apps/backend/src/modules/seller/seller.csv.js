import { Router, text } from 'express';
import { parse } from 'csv-parse/sync';
import { authorize } from '../../middleware/auth.middleware.js';
import { AppError, successResponse } from '../../utils/response.js';
import { Product } from '../admin/models/product.model.js';
import { Category } from '../admin/models/category.model.js';
import { requirePublishing } from './seller.eligibility.js';
import { pendingProduct } from './seller.service.js';

const router = Router();
const headers = ['Product Name', 'Category', 'Description', 'Price', 'Stock Quantity', 'Unit'];
const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
const numeric = value => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN;

function readCsv(body) {
  if (typeof body !== 'string') throw new AppError('Upload a CSV file', 415);
  let records;
  try {
    records = parse(body, {
      bom: true, skip_empty_lines: true, trim: true, relax_column_count: true, to: 502,
    });
  } catch (error) {
    throw new AppError('Malformed CSV near line ' + error.lines, 400);
  }
  const columns = (records.shift() || []).map(value => {
    const key = normalize(value.replace(/[_-]/g, ' '));
    return ({ name: 'product name', stock: 'stock quantity', quantity: 'stock quantity' })[key] || key;
  });
  const positions = headers.map(label => columns.indexOf(normalize(label)));
  if (positions.includes(-1) || columns.length !== headers.length) {
    throw new AppError('Expected CSV headers: ' + headers.join(', '), 400);
  }
  if (!records.length || records.length > 500) throw new AppError('Upload 1 to 500 product rows', 400);
  return records.map(row => row.length === headers.length ? positions.map(i => row[i].trim()) : null);
}

async function importRows(sellerId, rows) {
  const [categories, existing] = await Promise.all([
    Category.find({ parentId: null, isActive: { $ne: false } }).select('slug name').lean(),
    Product.find({ sellerId }).select('name').lean(),
  ]);
  const names = new Set(existing.map(item => normalize(item.name)));
  const errors = [];
  const documents = [];
  const rowNumbers = [];
  rows.forEach((row, index) => {
    try {
      if (!row || row.some(value => !value)) throw new AppError('All six fields are required', 400);
      const [name, category, description, price, stock, unit] = row;
      const key = normalize(name);
      if (names.has(key)) throw new AppError('Duplicate product name', 400);
      const match = categories.find(cat => normalize(cat.name) === normalize(category)) ||
        categories.find(cat => cat.slug === normalize(category));
      if (!match) throw new AppError('Unknown or inactive category', 400);
      if (!(numeric(price) > 0)) throw new AppError('Price must be positive', 400);
      if (!(numeric(stock) >= 0)) throw new AppError('Stock must be non-negative', 400);
      const product = pendingProduct(sellerId, {
        name: name.replace(/\s+/g, ' '), categoryId: String(match._id), description,
        price: numeric(price), availableQuantity: numeric(stock), unit: unit.toLowerCase(),
      }, true);
      names.add(key);
      documents.push(product);
      rowNumbers.push(index + 2);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      errors.push({ row: index + 2, message: error.message });
    }
  });
  if (documents.length) {
    try {
      await Product.insertMany(documents, { ordered: false });
    } catch (error) {
      if (!error.writeErrors?.length) throw error;
      for (const failure of error.writeErrors) {
        errors.push({ row: rowNumbers[failure.index], message: failure.code === 11000
          ? 'Duplicate product name' : 'Could not save product' });
      }
    }
  }
  errors.sort((a, b) => a.row - b.row);
  return { successCount: rows.length - errors.length, failedCount: errors.length, errors };
}

function csvLine(values) {
  return values.map(value => {
    const cell = String(value ?? '');
    const prefix = /^[\s\p{Cf}]*[=+\-@＝＋－＠\t\r\n]/u.test(cell) ? "'" : '';
    return '"' + prefix + cell.replaceAll('"', '""') + '"';
  }).join(',') + '\r\n';
}

const sellerOnly = authorize('seller');
const eligible = async (req, res, next) => {
  try {
    await requirePublishing(req.user._id);
    next();
  } catch (error) { next(error); }
};

router.get('/template', sellerOnly, (req, res) => {
  res.attachment('product-template.csv').send(csvLine(headers));
});

router.post('/import', sellerOnly, eligible, text({ type: 'text/csv', limit: '2mb', inflate: false }),
  async (req, res, next) => {
    try {
      const data = await importRows(req.user._id, readCsv(req.body));
      return successResponse(res, { data });
    } catch (error) { next(error); }
  },
  (error, req, res, next) => next(error.type === 'entity.too.large'
    ? new AppError('CSV files must be 2 MB or smaller', 413) : error)
);

router.get('/export', sellerOnly, eligible, async (req, res, next) => {
  try {
    const products = await Product.find({ sellerId: req.user._id })
      .select('name categoryId description price availableQuantity unit')
      .populate('categoryId', 'name').lean();
    const lines = products.map(p => csvLine([
      p.name, p.categoryId?.name, p.description, p.price, p.availableQuantity, p.unit,
    ]));
    res.set('Cache-Control', 'private, no-store');
    res.attachment('products.csv').send('\uFEFF' + csvLine(headers) + lines.join(''));
  } catch (error) { next(error); }
});

export default router;
