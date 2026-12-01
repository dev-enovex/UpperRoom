import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

const email=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
const password=String(process.env.ADMIN_PASSWORD||'');
const firstName=String(process.env.ADMIN_FIRST_NAME||'Site').trim();
const lastName=String(process.env.ADMIN_LAST_NAME||'Administrator').trim();
if(!email||!password){
 console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before running this script.');
 process.exit(1);
}
if(password.length<12){
 console.error('ADMIN_PASSWORD must be at least 12 characters long.');
 process.exit(1);
}
try{
 await connectDB();
 const hash=await bcrypt.hash(password,12);
 const user=await User.findOneAndUpdate({email},{$set:{firstName,lastName,password:hash,role:'admin'}},{new:true,upsert:true,setDefaultsOnInsert:true});
 console.log(`Administrator account ready for ${user.email}. Sign in through the website.`);
} catch(error){
 console.error('Unable to prepare administrator account:',error.message);
 process.exitCode=1;
} finally {
 await mongoose.disconnect();
}
