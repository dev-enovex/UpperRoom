
import Ticket from '../models/Ticket.js';
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

// Generate a ticket PDF as a buffer.
// This allows the same PDF to be downloaded or attached to an email.
export async function generateTicketPdfBuffer(ticket, user) {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A5', margin: 40 });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.rect(0, 0, 420, 595).fill('#10182d');

      doc.fillColor('#d8b85c')
        .fontSize(12)
        .text('UPPERROOM SOAR SUMMIT', { align: 'center' });

      doc.moveDown(2);

      doc.fillColor('#ffffff')
        .fontSize(26)
        .text(ticket.event?.title || 'Event Admission', { align: 'center' });

      doc.moveDown();

      doc.fillColor('#cdd3df')
        .fontSize(11)
        .text('OFFICIAL ATTENDEE PASS', { align: 'center' });

      doc.moveDown(2);

      doc.fillColor('#d8b85c')
        .fontSize(12)
        .text(`Ticket: ${ticket.ticketCode}`);

      doc.fillColor('#ffffff')
        .fontSize(11)
        .text(`Name: ${user.firstName} ${user.lastName}`);

      doc.text(`Ticket type: ${ticket.ticketType}`);
      doc.text(`Venue: ${ticket.event?.venue || 'To be announced'}`);

      doc.text(
        `Date: ${
          ticket.event?.date
            ? new Date(ticket.event.date).toLocaleDateString()
            : 'To be announced'
        }`
      );

      doc.moveDown(2);

      const qr = await QRCode.toBuffer(ticket.qrPayload);
      doc.image(qr, { fit: [115, 115], align: 'center' });

      doc.moveDown();

      doc.fillColor('#cdd3df')
        .fontSize(8)
        .text(
          'Present this ticket at the entrance. Each ticket is valid for one attendee.',
          { align: 'center' }
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export async function mine(req, res) {
  const tickets = await Ticket.find({ user: req.user._id })
    .populate('event', 'title date venue')
    .sort({ createdAt: -1 });

  res.json({ tickets });
}

export async function qr(req, res) {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    user: req.user._id
  });

  if (!ticket) {
    return res.status(404).json({ message: 'Ticket not found.' });
  }

  res.type('png').send(await QRCode.toBuffer(ticket.qrPayload));
}

export async function pdf(req, res) {
  const ticket = await Ticket.findOne({
    _id: req.params.id,
    user: req.user._id
  }).populate('event');

  if (!ticket) {
    return res.status(404).json({ message: 'Ticket not found.' });
  }

  const pdfBuffer = await generateTicketPdfBuffer(ticket, req.user);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${ticket.ticketCode}.pdf"`
  );

  res.send(pdfBuffer);
}
