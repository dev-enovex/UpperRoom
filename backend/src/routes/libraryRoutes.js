import {Router} from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {listBooks,createBook,deleteBook,downloadBook} from '../controllers/libraryController.js';
import {protect,adminOnly} from '../middleware/auth.js';
const r=Router();
const here=path.dirname(fileURLToPath(import.meta.url));
const uploadDir=process.env.BOOK_UPLOAD_DIR||path.resolve(here,'../../uploads/books');
fs.mkdirSync(uploadDir,{recursive:true});
const upload=multer({
 storage:multer.diskStorage({
  destination:(req,file,cb)=>cb(null,uploadDir),
  filename:(req,file,cb)=>cb(null,`${Date.now()}-${randomUUID()}.pdf`)
 }),
 limits:{fileSize:60*1024*1024,files:1},
 fileFilter:(req,file,cb)=>{
  const isPdf=file.mimetype==='application/pdf'&&path.extname(file.originalname).toLowerCase()==='.pdf';
  cb(isPdf?null:new Error('Only PDF files are accepted.'),isPdf);
 }
});
r.get('/books',listBooks);
r.get('/books/:id/download',downloadBook);
r.post('/books',protect,adminOnly,upload.single('bookFile'),createBook);
r.delete('/books/:id',protect,adminOnly,deleteBook);
export default r;
