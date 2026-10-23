// Sends the bill to the customer's WhatsApp.
// provider "cloud" -> Meta WhatsApp Cloud API (free tier). Anything else -> just returns a wa.me link.
const money = (n) => `Rs. ${Number(n).toLocaleString('en-LK')}`;

function normalizePhone(phone) {
  let d = String(phone).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = (process.env.DEFAULT_COUNTRY_CODE || '94') + d.slice(1);
  return d;
}

function buildBillText(order) {
  const name = process.env.RESTAURANT_NAME || 'Our Restaurant';
  const lines = order.items.map((i) => `${i.qty} x ${i.name} - ${money(i.price * i.qty)}`);
  const where = order.orderType === 'dine-in' && order.tableNumber ? `Table ${order.tableNumber}` : order.orderType;
  return [
    `*${name}* - Bill`,
    `Order #${order.ref} (${where})`,
    new Date().toLocaleString('en-GB', { timeZone: 'Asia/Colombo' }),
    '',
    ...lines,
    '',
    `*Total: ${money(order.total)}*`,
    '',
    'Thank you! Please visit us again.',
  ].join('\n');
}

async function sendBill(order) {
  const to = normalizePhone(order.phone);
  const text = buildBillText(order);
  const link = `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
  const { WHATSAPP_PROVIDER, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE_NAME } = process.env;

  if (WHATSAPP_PROVIDER !== 'cloud' || !WHATSAPP_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    return { sent: false, link, error: 'Automatic WhatsApp is not configured - use the link' };
  }

  // Business-initiated messages need an approved template; free text only works inside a 24h customer window.
  const message = WHATSAPP_TEMPLATE_NAME
    ? {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: WHATSAPP_TEMPLATE_NAME,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                order.customerName,
                `#${order.ref}`,
                money(order.total),
                order.items.map((i) => `${i.qty} x ${i.name}`).join(', '),
              ].map((t) => ({ type: 'text', text: String(t).replace(/\s+/g, ' ') })),
            },
          ],
        },
      }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } };

  try {
    const r = await fetch(`https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
    const data = await r.json();
    if (!r.ok) return { sent: false, link, error: data?.error?.message || 'WhatsApp API error' };
    return { sent: true, link };
  } catch (e) {
    return { sent: false, link, error: e.message };
  }
}

module.exports = { sendBill, normalizePhone, buildBillText };
