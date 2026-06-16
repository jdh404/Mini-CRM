document.addEventListener('DOMContentLoaded', () => {
  const message = document.getElementById('message');

  function showMessage(text, type = 'success') {
    if (!message) return;
    message.textContent = text;
    message.className = type;
  }

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Błąd HTTP ${response.status}`);
    }

    return data;
  }

  window.appHelpers = { showMessage, apiRequest };
});
