function formatMoney(value) {
  return new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(Number(value || 0));
}

function showMessage(target, message, type='error') {
  const element = document.querySelector(target);
  if (!element) return;
  element.textContent = message;
  element.className = `alert ${type}`;
  element.hidden = !message;
}

function setLoading(button, loading) {
  if (!button) return;
  button.disabled = loading;
  button.textContent = loading ? 'Processing...' : (button.dataset.label || button.textContent);
}

async function requireSession() {
  try { const data = await BankApi.me(); return data.user; }
  catch (_) { location.href = '../pages/login.html'; return null; }
}

window.BankUi={formatMoney,showMessage,setLoading,requireSession};
