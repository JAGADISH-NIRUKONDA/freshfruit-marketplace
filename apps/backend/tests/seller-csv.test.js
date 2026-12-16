import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { parse } from 'csv-parse/sync';
import routes from '../src/modules/seller/seller.routes.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/admin/models/product.model.js';
import { Category } from '../src/modules/admin/models/category.model.js';
import { FarmerProfile } from '../src/modules/admin/models/farmerprofile.model.js';
import { SellerDocument } from '../src/modules/seller/seller.documents.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

test('seller CSV template, partial import, duplicate protection and safe export', async t => {
  const id = () => new mongoose.Types.ObjectId();
  const dbName = 'seller_csv_test_' + id();
  await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, {autoIndex:false, serverSelectionTimeoutMS:3000});
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Product.createIndexes();
  const seller = id(), other = id(), customer = id();
  await User.collection.insertMany([seller,other,customer].map(_id => ({
    _id, role: _id === customer ? 'customer' : 'seller', isActive:true,
  })));
  await FarmerProfile.collection.insertOne({userId:seller, verificationStatus:'approved', onboarding:{submittedAt:new Date()}});
  await SellerDocument.collection.insertMany(['identity-proof','business-registration'].map(kind => ({kind,sellerId:seller,revision:id(),status:'VERIFIED'})));
  const category = await Category.create({ name:'Fruits', slug:'fruits' });
  await Category.create({name:'Hidden',slug:'hidden',isActive:false});
  await Product.create({name:'Private',categoryId:category.id,sellerId:other,price:10});
  await Product.create({name:'Existing',categoryId:category.id,sellerId:seller,price:12});
  const app = express();
  app.use(express.json(),routes,errorHandler);
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  t.after(() => server.close());
  const request = (action,body,user=seller) => {
    const headers = {'Content-Type':'text/csv'};
    if(user) headers.Authorization = 'Bearer ' + jwt.sign({id:user},process.env.JWT_SECRET || 'fallback-secret-for-dev');
    return fetch('http://127.0.0.1:' + server.address().port + '/products/' + action, {
      method:body ? 'POST':'GET',headers,body,
    });
  };
  const template = await (await request('template')).text();
  assert.equal(parse(template)[0].length,6);
  assert.equal((await request('export',null,null)).status,401);
  assert.equal((await request('export',null,customer)).status,403);
  assert.equal((await request('import',template,other)).status,403);
  assert.equal((await request('export',null,other)).status,403);
  assert.equal((await request('import',template.replace('Price','sellerId'))).status,400);
  const body = template + [
    'Pears,Fruits,"Green, ""ripe""",20.5,0,kg',
    ' pears ,Fruits,test,20,2,kg',
    'Existing,Fruits,test,2,1,kg',
    'Apple,Fruits,test,0,1,kg',
    'Berry,Fruits,test,9,-1,kg',
    'Limes,Hidden,test,9,2,dozen',
    'Kiwi,Fruits,,9,2,piece',
    'Melon,Fruits,test,9,2,crate',
    '=1+1,Fruits,"  @formula",1,2,piece',
  ].join('\r\n');
  const result = await (await request('import',body)).json();
  assert.equal(result.data.successCount,2);
  assert.equal(result.data.failedCount,7);
  assert.deepEqual(result.data.errors.map(e=>e.row),[3,4,5,6,7,8,9]);
  assert.equal((await (await request('import',body)).json()).data.successCount,0);
  const saved = await Product.findOne({name:'Pears'});
  assert.ok(saved.sellerId.equals(seller));
  assert.equal(saved.status,'pending_approval');
  assert.equal(saved.availableQuantity,0);
  assert.equal(saved.harvestDate,null);
  assert.ok(saved.submittedAt);
  const rows = parse(await (await request('export')).text(),{bom:true});
  assert.equal(rows.length,4);
  assert.equal(rows.some(row=>row[0]==='Private'),false);
  assert.equal(rows.find(row=>row[0]==='Pears')[2],'Green, "ripe"');
  assert.equal(rows.find(row=>row[0]==="'=1+1")[2],"'@formula");
  const retry = template + 'Peach,Fruits,test,10,3,kg';
  const simultaneous = await Promise.all([request('import',retry),request('import',retry)]);
  const counts = await Promise.all(simultaneous.map(async res=>(await res.json()).data.successCount));
  assert.deepEqual(counts.sort(),[0,1]);
});
