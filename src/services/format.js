export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
export const todayStr = () => new Date().toLocaleDateString('en-CA');
export const plural = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;
// Value for <input type="datetime-local"> in local time.
export const nowLocalInput = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
export const isoToLocalInput = (iso) => {
  const d = new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
// Query parameters live inside the hash, e.g. #/bins?bin=AUB-003
export const hashParam = (name) => new URLSearchParams((window.location.hash.split('?')[1]) || '').get(name);
