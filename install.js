'use strict';
(() => {
  let installPrompt = null;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    const button = document.getElementById('pilotBookInstall');
    if (button) button.hidden = false;
  });
  function messageForPlatform() {
    const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    if (isIOS()) {
      if (lang === 'pt') return 'Para instalar: toca em Partilhar no Safari e escolhe “Adicionar ao ecrã principal”.';
      if (lang === 'es') return 'Para instalar: toca en Compartir en Safari y elige “Añadir a pantalla de inicio”.';
      return 'To install: tap Share in Safari, then choose “Add to Home Screen”.';
    }
    if (lang === 'pt') return 'Para instalar, abre o menu do navegador e escolhe “Instalar aplicação” ou “Adicionar ao ecrã principal”.';
    if (lang === 'es') return 'Para instalar, abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.';
    return 'To install, open your browser menu and choose “Install app” or “Add to Home Screen”.';
  }
  function showMessage(text) {
    const toast = document.getElementById('toast');
    if (toast) {
      toast.textContent = text;
      toast.classList.add('show');
      window.setTimeout(() => toast.classList.remove('show'), 6500);
    } else window.alert(text);
  }
  function addInstallButton() {
    const target = document.querySelector('.topright');
    if (!target || document.getElementById('pilotBookInstall')) return;
    const button = document.createElement('button');
    button.id = 'pilotBookInstall';
    button.type = 'button';
    button.className = 'btn secondary';
    button.textContent = 'Install app';
    button.setAttribute('aria-label', 'Install Pilot Book on this device');
    button.hidden = isInstalled() || (!isIOS() && !installPrompt);
    button.addEventListener('click', async () => {
      if (isInstalled()) return;
      if (installPrompt) {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        installPrompt = null;
        button.hidden = true;
        if (choice?.outcome === 'accepted') showMessage('Pilot Book installation started.');
      } else showMessage(messageForPlatform());
    });
    target.insertBefore(button, target.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addInstallButton, { once: true });
  else addInstallButton();
  window.addEventListener('appinstalled', () => {
    const button = document.getElementById('pilotBookInstall');
    if (button) button.hidden = true;
    showMessage('Pilot Book is installed on this device.');
  });
})();
