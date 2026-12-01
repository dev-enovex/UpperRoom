import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Book from '../models/Book.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const backendRoot=path.resolve(here,'../..');
const manifest=JSON.parse(await fs.readFile(path.join(backendRoot,'src/data/library-seed.json'),'utf8'));
const uploadDir=process.env.BOOK_UPLOAD_DIR||path.join(backendRoot,'uploads/books');
let inserted=0,existing=0;
try{
 await connectDB();
 for(const item of manifest){
  const filePath=path.join(uploadDir,item.fileName);
  await fs.access(filePath);
  const result=await Book.updateOne({filePath},{$setOnInsert:{
   title:item.title,author:item.author,category:item.category,subcategory:item.subcategory,
   description:item.description||'',fileUrl:'',filePath,originalFileName:item.sourceFile||item.fileName,published:true
  }},{upsert:true});
  if(result.upsertedCount)inserted++;else existing++;
 }
 console.log(`Library import complete. Added ${inserted}; already present ${existing}; total in manifest ${manifest.length}.`);
} catch(error){
 console.error('Library import failed:',error.message);
 process.exitCode=1;
} finally {
 await mongoose.disconnect();
}
