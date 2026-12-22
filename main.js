(() => {
  const nav = document.querySelector('nav');
  const menu = document.querySelector('.nav-switch');
  const links = [...nav.querySelectorAll('a')];
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  }
  menu.onclick = () => setMenu(!nav.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target) && nav.classList.contains('open')) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  function sectionChange() {
    const current = links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top <= innerHeight * .36).pop();
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    links.forEach(a => {
      if (a === current && !bottom) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', sectionChange, {passive: true});
  window.addEventListener('resize', sectionChange);
  sectionChange();
  document.querySelectorAll('[data-dialog]').forEach(button => {
    const dialog = document.getElementById(button.dataset.dialog);
    button.onclick = () => { dialog.showModal(); dialog.scrollTop = 0; };
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
    });
  });
  const events = [
    ['First failure · Event 4625', 'The file server recorded a failed network login. The event indicated an incorrect password.'],
    ['Second failure · Event 4625', 'The same account tried again from the same source address five seconds later.'],
    ['Third failure · Event 4625', 'Three attempts in ten seconds were still below the four-event threshold.'],
    ['Alert triggered · Event 4625', 'The fourth failure in 15 seconds triggered Wazuh rule 100412.'],
    ['Successful login · Event 4624', 'Eight seconds later the same account opened a session. That session became the starting point for the investigation.']
  ];
  const choices = document.querySelectorAll('.events button');
  choices.forEach((button, i) => {
    button.onclick = () => {
      choices.forEach(b => b.setAttribute('aria-pressed', b === button));
      document.getElementById('event-name').textContent = events[i][0];
      document.getElementById('event-info').textContent = events[i][1];
    };
  });
})();
