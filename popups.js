// Popups. No sign-up service is live yet, so sending opens a
// ready-written email to Ed; change send() when there is one.
(() => {
  const EMAIL = 'edwardhallam07@gmail.com';
  const send = (subject, lines) => {
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
  };
  let list = '';

  document.querySelectorAll('.pop').forEach((pop) => {
    pop.querySelector('[data-close]').addEventListener('click', () => pop.close());
    // A click on the dimmed background closes; clicks inside do not.
    pop.addEventListener('click', (event) => {
      const box = pop.getBoundingClientRect();
      if (event.target === pop && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) pop.close();
    });
    pop.querySelector('.pop-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const subject = pop.id === 'notify-pop' ? `${list} mailing list` : form.dataset.subject;
      send(subject, [...new FormData(form)].map(([key, value]) => `${key[0].toUpperCase()}${key.slice(1)}: ${value}`));
      pop.querySelector('.pop-done').hidden = false;
    });
  });

  document.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault();
    const pop = document.getElementById(button.dataset.open);
    pop.querySelector('.pop-done').hidden = true;
    if (button.dataset.list) {
      list = button.dataset.list;
      pop.querySelector('form').reset();
      document.getElementById('notify-intro').textContent = `Leave your email and I’ll let you know when ${list} launches.`;
    }
    pop.showModal();
  }));

  document.querySelector('[data-copy]').addEventListener('click', async (event) => {
    const status = document.querySelector('#contact-pop .pop-done');
    try {
      await navigator.clipboard.writeText(event.currentTarget.dataset.copy);
      status.textContent = 'Copied. Paste it into your email.';
    } catch {
      status.textContent = 'Couldn’t copy. Press and hold the address above to copy it.';
    }
    status.hidden = false;
  });
})();
