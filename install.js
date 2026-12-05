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
    document.querySelectorAll('#pilotBookInstall, #pilotBookInstallHeader').forEach(button => { button.hidden = false; });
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
  function addInstallButton(target, id, label) {
    if (!target || document.getElementById(id)) return;
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.className = 'btn secondary';
    button.textContent = label;
    button.setAttribute('aria-label', 'Install Pilot Book on this device');
    button.hidden = isInstalled() || (!isIOS() && !installPrompt);
    button.addEventListener('click', async () => {
      if (isInstalled()) return;
      if (installPrompt) {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        installPrompt = null;
        document.querySelectorAll('#pilotBookInstall, #pilotBookInstallHeader').forEach(el => { el.hidden = true; });
        if (choice?.outcome === 'accepted') showMessage('Pilot Book installation started.');
      } else showMessage(messageForPlatform());
    });
    target.appendChild(button);
  }
  function mountInstallButtons() {
    addInstallButton(document.querySelector('.authbox'), 'pilotBookInstall', 'Install Pilot Book');
    addInstallButton(document.querySelector('.topright'), 'pilotBookInstallHeader', 'Install');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountInstallButtons, { once: true });
  else mountInstallButtons();
  window.addEventListener('appinstalled', () => {
    document.querySelectorAll('#pilotBookInstall, #pilotBookInstallHeader').forEach(button => { button.hidden = true; });
    showMessage('Pilot Book is installed on this device.');
  });
})();
