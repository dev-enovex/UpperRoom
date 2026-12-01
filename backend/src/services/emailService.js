
import nodemailer from 'nodemailer';

const port = Number(process.env.SMTP_PORT || 587);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port,
  secure: port === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail({
  to,
  subject,
  html,
  attachments = []
}) {
  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS ||
    !process.env.EMAIL_FROM
  ) {
    throw new Error('Email service is not fully configured.');
  }

  if (!to) {
    throw new Error('Recipient email address is required.');
  }

  return transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    replyTo: process.env.ADMIN_EMAIL,
    subject,
    html,
    attachments,
  });
}

export async function verifyEmailConnection() {
  return transporter.verify();
}
