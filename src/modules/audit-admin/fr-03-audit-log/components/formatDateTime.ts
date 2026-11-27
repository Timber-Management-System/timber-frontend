const formatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: process.env.NEXT_PUBLIC_TIMEZONE ?? 'Asia/Colombo', 
});

export const formatDateTime = (iso: string) => formatter.format(new Date(iso));