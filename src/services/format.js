export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
export const todayStr = () => new Date().toLocaleDateString('en-CA');
export const plural = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;
