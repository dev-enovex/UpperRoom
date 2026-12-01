
import crypto from 'crypto';
import Event from '../models/Event.js';
import Order from '../models/Order.js';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';

import {
  initializePayment,
  verifyProviderPayment
} from '../services/paymentService.js';

import { sendEmail } from '../services/emailService.js';
import { generateTicketPdfBuffer } from './ticketController.js';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

async function sendOrderConfirmation(order) {
  // Claim the email delivery so repeated callbacks don't send duplicates.
  const claimedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      confirmationEmailStatus: { $in: ['pending', 'failed'] }
    },
    {
      $set: {
        confirmationEmailStatus: 'sending',
        confirmationEmailError: ''
      }
    },
    { new: true }
  );

  if (!claimedOrder) return;

  try {
    const user = await User.findById(claimedOrder.user);
    const event = await Event.findById(claimedOrder.event);

    if (!user?.email) {
      throw new Error('Attendee email address was not found.');
    }

    const tickets = await Ticket.find({ order: claimedOrder._id })
      .populate('event');

    if (!tickets.length) {
      throw new Error('No tickets were available for the confirmation email.');
    }

    const attachments = [];

    for (const ticket of tickets) {
      const pdfBuffer = await generateTicketPdfBuffer(ticket, user);

      attachments.push({
        filename: `${ticket.ticketCode}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      });
    }

    const name = `${user.firstName} ${user.lastName}`;
    const eventTitle = event?.title || 'UpperRoom SOAR Summit';
    const amount = Number(claimedOrder.amount).toLocaleString('en-NG', {
      style: 'currency',
      currency: claimedOrder.currency || 'NGN'
    });

    const ticketList = tickets.map(ticket => `
      <li>
        <strong>${escapeHtml(ticket.ticketCode)}</strong>
        — ${escapeHtml(ticket.ticketType)}
      </li>
    `).join('');

    await sendEmail({
      to: user.email,
      subject: `Your ${eventTitle} tickets and payment receipt`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#263044;line-height:1.6">
          <div style="background:#10182d;padding:28px;text-align:center">
            <h1 style="color:#d8b85c;margin:0">UPPERROOM SOAR SUMMIT</h1>
          </div>

          <div style="padding:28px">
            <h2>Payment successful!</h2>

            <p>Hello ${escapeHtml(name)},</p>

            <p>
              Thank you for registering for
              <strong>${escapeHtml(eventTitle)}</strong>.
              Your payment has been confirmed.
            </p>

            <h3>Payment receipt</h3>

            <p><strong>Event:</strong> ${escapeHtml(eventTitle)}</p>
            <p><strong>Amount paid:</strong> ${escapeHtml(amount)}</p>
            <p><strong>Payment reference:</strong> ${escapeHtml(claimedOrder.reference)}</p>
            <p><strong>Payment provider:</strong> ${escapeHtml(claimedOrder.provider)}</p>
            <p><strong>Ticket quantity:</strong> ${claimedOrder.quantity}</p>

            <h3>Your tickets</h3>
            <ul>${ticketList}</ul>

            <p>
              Your official PDF tickets are attached to this email.
              Each ticket contains its own QR code. Please present
              the appropriate ticket at the event entrance.
            </p>

            <p>We look forward to welcoming you!</p>

            <p>
              <strong>UpperRoom SOAR Summit Team</strong>
            </p>
          </div>
        </div>
      `,
      attachments
    });

    await Order.findByIdAndUpdate(claimedOrder._id, {
      $set: {
        confirmationEmailStatus: 'sent',
        confirmationEmailSentAt: new Date(),
        confirmationEmailError: ''
      }
    });

  } catch (error) {
    console.error('Confirmation email failed:', error.message);

    await Order.findByIdAndUpdate(claimedOrder._id, {
      $set: {
        confirmationEmailStatus: 'failed',
        confirmationEmailError: error.message
      }
    });
  }
}

async function completeOrder(order, verified) {
  if (
    !verified.paid ||
    verified.reference !== order.reference ||
    Math.round(verified.amount * 100) !== Math.round(order.amount * 100)
  ) {
    throw new Error('Payment verification did not match the order.');
  }

  if (order.status !== 'paid') {
    order.status = 'paid';
    order.providerTransactionId = verified.transactionId;
    await order.save();
  }

  const existing = await Ticket.countDocuments({ order: order._id });

  if (!existing) {
    const event = await Event.findById(order.event);

    if (event) {
      const category = event.ticketTypes.id(order.ticketTypeId);

      if (category) {
        category.sold += order.quantity;
        await event.save();
      }
    }

    const newTickets = [];

    for (let i = 0; i < order.quantity; i++) {
      const code = `URS-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

      newTickets.push({
        user: order.user,
        event: order.event,
        order: order._id,
        ticketCode: code,
        ticketType: order.ticketType,
        qrPayload: code
      });
    }

    await Ticket.insertMany(newTickets);
  }

  // Email failure must not undo a verified payment or ticket purchase.
  await sendOrderConfirmation(order);
}

export async function initialize(req, res) {
  try {
    const {
      eventId,
      ticketTypeId,
      quantity = 1,
      provider
    } = req.body;

    const event = await Event.findById(eventId);

    if (!event || event.status !== 'published') {
      return res.status(404).json({ message: 'Event unavailable.' });
    }

    const type = event.ticketTypes.id(ticketTypeId);

    if (!type) {
      return res.status(404).json({ message: 'Ticket type unavailable.' });
    }

    const qty = Math.max(1, Math.min(10, Number(quantity) || 1));

    if (type.capacity - type.sold < qty) {
      return res.status(409).json({ message: 'Not enough tickets remaining.' });
    }

    if (type.salesEnd && new Date() > type.salesEnd) {
      return res.status(409).json({ message: 'Ticket sales have closed.' });
    }

    if (!['paystack', 'flutterwave'].includes(provider)) {
      return res.status(400).json({ message: 'Choose Paystack or Flutterwave.' });
    }

    if (type.price <= 0) {
      return res.status(400).json({
        message: 'Free ticket registration is not enabled in this checkout.'
      });
    }

    const reference = `URS_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const order = await Order.create({
      user: req.user._id,
      event: event._id,
      ticketTypeId: type._id,
      ticketType: type.name,
      quantity: qty,
      amount: type.price * qty,
      provider,
      reference
    });

    const callbackUrl =
      `${process.env.CLIENT_URL}/dashboard?payment_reference=${reference}`;

    const payment = await initializePayment({
      provider,
      email: req.user.email,
      amount: order.amount,
      reference,
      callbackUrl
    });

    res.status(201).json({
      orderId: order._id,
      reference,
      checkoutUrl: payment.url
    });

  } catch (error) {
    res.status(400).json({
      message: error.message || 'Unable to initialize payment.'
    });
  }
}

export async function verify(req, res) {
  try {
    const reference = String(
      req.body.reference || req.query.reference || ''
    );

    const order = await Order.findOne({
      reference,
      user: req.user._id
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const verified = await verifyProviderPayment(
      order.provider,
      reference,
      req.body.transactionId || req.query.transaction_id
    );

    await completeOrder(order, verified);

    res.json({
      success: true,
      status: order.status,
      message: 'Payment verified. Your ticket is available in your dashboard.'
    });

  } catch (error) {
    res.status(400).json({
      message: error.message || 'Payment verification failed.'
    });
  }
}

export async function myPayments(req, res) {
  const payments = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .select('-__v');

  res.json({ payments });
}

export async function paystackWebhook(req, res) {
  try {
    const signature = req.headers['x-paystack-signature'];

    const hash = crypto
      .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
      .update(req.rawBody)
      .digest('hex');

    if (hash !== signature) return res.sendStatus(401);

    if (req.body.event === 'charge.success') {
      const order = await Order.findOne({
        reference: req.body.data.reference
      });

      if (order) {
        const verified = await verifyProviderPayment(
          'paystack',
          order.reference
        );

        await completeOrder(order, verified);
      }
    }

    res.sendStatus(200);

  } catch (error) {
    console.error('Paystack webhook error:', error.message);
    res.sendStatus(400);
  }
}

export async function flutterwaveWebhook(req, res) {
  try {
    if (req.headers['verif-hash'] !== process.env.FLUTTERWAVE_SECRET_HASH) {
      return res.sendStatus(401);
    }

    const reference = req.body?.data?.tx_ref;

    if (reference) {
      const order = await Order.findOne({ reference });

      if (order) {
        const verified = await verifyProviderPayment(
          'flutterwave',
          reference,
          String(req.body.data.id)
        );

        await completeOrder(order, verified);
      }
    }

    res.sendStatus(200);

  } catch (error) {
    console.error('Flutterwave webhook error:', error.message);
    res.sendStatus(400);
  }
}
