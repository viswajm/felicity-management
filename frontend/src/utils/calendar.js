/**
 * Calendar integration utilities
 * Generates ICS files, Google Calendar links and Outlook links for events.
 */

function formatICSDate(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  // Format: YYYYMMDDTHHMMSSZ
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeICS(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function foldICSLine(line) {
  // RFC 5545: fold lines longer than 75 octets
  const maxLen = 75;
  if (line.length <= maxLen) return line;
  let folded = '';
  while (line.length > maxLen) {
    folded += line.slice(0, maxLen) + '\r\n ';
    line = line.slice(maxLen);
  }
  folded += line;
  return folded;
}

/**
 * Generate a .ics file content string for an event.
 * @param {object} event  - Event object from API
 * @param {object} registration - Registration object (optional)
 * @returns {string} ICS file content
 */
export function generateICS(event, registration = null) {
  const uid = `${event._id || Date.now()}@felicity`;
  const now = formatICSDate(new Date());
  const start = formatICSDate(event.startDate);
  const end = formatICSDate(event.endDate);

  const organizerName =
    event.organizer?.organizerProfile?.organizationName ||
    event.organizer?.email ||
    'Felicity';

  const descriptionParts = [
    event.description || '',
    registration ? `Ticket ID: ${registration.ticketId || registration._id}` : '',
    event.eligibility ? `Eligibility: ${event.eligibility}` : '',
    event.registrationFee ? `Fee: ₹${event.registrationFee}` : '',
    event.tags?.length ? `Tags: ${event.tags.join(', ')}` : '',
    `Organizer: ${organizerName}`,
  ].filter(Boolean).join('\\n\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Felicity Event Management//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    foldICSLine(`UID:${uid}`),
    foldICSLine(`DTSTAMP:${now}`),
    foldICSLine(`DTSTART:${start}`),
    foldICSLine(`DTEND:${end}`),
    foldICSLine(`SUMMARY:${escapeICS(event.title)}`),
    foldICSLine(`DESCRIPTION:${descriptionParts}`),
    `ORGANIZER;CN=${escapeICS(organizerName)}:MAILTO:noreply@felicity.com`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

/**
 * Trigger a browser download of an ICS file.
 */
export function downloadICS(event, registration = null) {
  const icsContent = generateICS(event, registration);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(event.title || 'event').replace(/\s+/g, '_')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate a Google Calendar event URL.
 */
export function googleCalendarUrl(event) {
  const fmt = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || '',
    dates: `${fmt(event.startDate)}/${fmt(event.endDate)}`,
    details: [
      event.description || '',
      event.eligibility ? `Eligibility: ${event.eligibility}` : '',
      event.registrationFee ? `Fee: ₹${event.registrationFee}` : '',
    ].filter(Boolean).join('\n\n'),
    location: '',
    sf: 'true',
    output: 'xml',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function outlookCalendarUrl(event) {
  // Format date as UTC ISO string without milliseconds
  const fmt = (d) => new Date(d).toISOString().replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    startdt: fmt(event.startDate),
    enddt: fmt(event.endDate),
    subject: event.title || '',
    body: [
      event.description || '',
      event.eligibility ? `Eligibility: ${event.eligibility}` : '',
      event.registrationFee ? `Fee: ₹${event.registrationFee}` : '',
    ].filter(Boolean).join('\n\n'),
    location: '',
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
