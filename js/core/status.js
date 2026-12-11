// ============================================================
// core/status.js — स्क्रीन पर स्टेटस / एरर का बॉक्स
// ============================================================
    // ---------- स्टेटस / एरर ----------
    const statusBox = document.getElementById('statusBox');
    let statusTimer = null;
    function showStatus(msg, type, ms) {
      statusBox.className = type; statusBox.textContent = msg; statusBox.style.display = 'block';
      clearTimeout(statusTimer); statusTimer = setTimeout(() => { statusBox.style.display = 'none'; }, ms || 12000);
    }
    function showError(msg) { showStatus('Error: ' + msg, 'err', 25000); }
    window.addEventListener('error', e => showError(e.message || 'Unknown error'));
    window.addEventListener('unhandledrejection', e => showError((e.reason && e.reason.message) || e.reason));
    if (typeof THREE === 'undefined') showError('three.js load nahi hua. Internet check karo.');
