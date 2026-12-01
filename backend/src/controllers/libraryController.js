import fs from 'node:fs/promises';
import path from 'node:path';
import Book from '../models/Book.js';

export async function listBooks(req,res){
 const filter={published:true};
 if(req.query.category) filter.category=req.query.category;
 if(req.query.subcategory) filter.subcategory=req.query.subcategory;
 const books=await Book.find(filter).sort({category:1,title:1}).lean();
 res.json({books:books.map(book=>{const {filePath,...safeBook}=book;return {...safeBook,downloadUrl:filePath?`/api/library/books/${book._id}/download`:book.fileUrl};})});
}

export async function createBook(req,res){
 const {title,author,category,subcategory,description,coverImage,fileUrl}=req.body;
 if(!title||!category||!subcategory||(!req.file&&!fileUrl)){
  if(req.file) await fs.unlink(req.file.path).catch(()=>{});
  return res.status(400).json({message:'Title, category, topic and a PDF upload or reading URL are required.'});
 }
 const book=await Book.create({
  title,author,category,subcategory,description,coverImage,
  fileUrl:req.file?'':(fileUrl||''),
  filePath:req.file?req.file.path:'',
  originalFileName:req.file?req.file.originalname:'' ,
  createdBy:req.user._id
 });
 const safeBook=book.toObject();delete safeBook.filePath;
 res.status(201).json({book:{...safeBook,downloadUrl:req.file?`/api/library/books/${book._id}/download`:book.fileUrl}});
}

export async function downloadBook(req,res){
 const book=await Book.findById(req.params.id);
 if(!book||!book.published) return res.status(404).json({message:'Book not found.'});
 if(!book.filePath){
  if(book.fileUrl) return res.redirect(book.fileUrl);
  return res.status(404).json({message:'The book file is unavailable.'});
 }
 try {
  await fs.access(book.filePath);
  const filename=path.basename(book.originalFileName||`${book.title}.pdf`).replace(/[\\/\r\n]/g,'_');
  return res.download(book.filePath,filename);
 } catch {
  return res.status(404).json({message:'The book file is missing from server storage.'});
 }
}

export async function deleteBook(req,res){
 const book=await Book.findById(req.params.id);
 if(!book) return res.status(404).json({message:'Book not found.'});
 if(book.filePath) await fs.unlink(book.filePath).catch(error=>{if(error.code!=='ENOENT') throw error;});
 await book.deleteOne();
 res.json({success:true});
}
