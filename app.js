const yearEl = document.getElementById('year');
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

const consentStorageKey = 'aqua-cookie-preferences';
const consentCookieKey = 'aqua_cookie_preferences';
const consentVersion = 1;
const cookieBanner = document.querySelector('[data-cookie-banner]');
const cookieDialog = document.querySelector('[data-cookie-dialog]');

function readCookieChoice() {
  try {
    const value = JSON.parse(localStorage.getItem(consentStorageKey) || 'null');
    return value && value.version === consentVersion && value.necessary === true ? value : null;
  } catch {
    return null;
  }
}

function storeCookieChoice(values, source) {
  const value = {
    version: consentVersion,
    necessary: true,
    preferences: Boolean(values.preferences),
    analytics: Boolean(values.analytics),
    marketing: Boolean(values.marketing),
    updatedAt: new Date().toISOString(),
    source,
  };
  localStorage.setItem(consentStorageKey, JSON.stringify(value));
  document.cookie = `${consentCookieKey}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  window.dispatchEvent(new CustomEvent('aqua:consent-updated', { detail: value }));
  cookieBanner.hidden = true;
  cookieDialog.close();
}

function showCookieSettings() {
  const value = readCookieChoice() || {};
  document.querySelector('[data-cookie-preferences]').checked = Boolean(value.preferences);
  document.querySelector('[data-cookie-analytics]').checked = Boolean(value.analytics);
  document.querySelector('[data-cookie-marketing]').checked = Boolean(value.marketing);
  cookieDialog.showModal();
}

document.querySelector('[data-cookie-reject]')?.addEventListener('click', () => storeCookieChoice({}, 'banner-reject'));
document.querySelector('[data-cookie-accept]')?.addEventListener('click', () => storeCookieChoice({ preferences: true, analytics: true, marketing: true }, 'banner-accept'));
document.querySelectorAll('[data-cookie-manage], [data-cookie-reopen]').forEach((button) => button.addEventListener('click', showCookieSettings));
document.querySelector('[data-cookie-close]')?.addEventListener('click', () => { cookieDialog.close(); });
document.querySelector('[data-cookie-save]')?.addEventListener('click', () => storeCookieChoice({
  preferences: document.querySelector('[data-cookie-preferences]').checked,
  analytics: document.querySelector('[data-cookie-analytics]').checked,
  marketing: document.querySelector('[data-cookie-marketing]').checked,
}, 'settings-save'));
document.querySelector('[data-cookie-dialog-accept]')?.addEventListener('click', () => storeCookieChoice({ preferences: true, analytics: true, marketing: true }, 'settings-accept'));
cookieDialog?.addEventListener('click', (event) => { if (event.target === cookieDialog) cookieDialog.close(); });
cookieBanner.hidden = Boolean(readCookieChoice());
