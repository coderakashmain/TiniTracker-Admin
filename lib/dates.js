/** Today in India, or the day `days` from now, as YYYY-MM-DD. Plans and payments use Indian dates. */
export function indiaDate(days = 0) {
  return new Date(Date.now() + days * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/** The Indian date of a saved moment, or '' when there is none. */
export function indiaDayOf(value) {
  return value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
}
