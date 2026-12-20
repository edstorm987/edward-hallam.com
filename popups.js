// Popups and forms. Forms post to /api/enquiry, which emails Ed through Resend.
(() => {
  const EMAIL = 'edwardhallam07@gmail.com';
  let list = '';

  // If sending fails, offer a ready-written email so nothing typed is lost.
  const failed = (done, subject, data) => {
    const link = document.createElement('a');
    const lines = Object.entries(data).filter(([key, value]) => !['kind', 'consent', 'website'].includes(key) && value).map(([key, value]) => `${key}: ${value}`);
    link.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    link.textContent = 'email it to me instead';
    done.replaceChildren('Sorry, that didn’t send. Try again, or ', link, ` (${EMAIL}).`);
  };

  document.querySelectorAll('.pop').forEach((pop) => {
    pop.querySelector('[data-close]').addEventListener('click', () => pop.close());
    // A click on the dimmed background closes; clicks inside do not.
    pop.addEventListener('click', (event) => {
      const box = pop.getBoundingClientRect();
      if (event.target === pop && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) pop.close();
    });
    pop.querySelector('.pop-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      if (button.disabled) return;
      const done = pop.querySelector('.pop-done');
      const isList = pop.id === 'notify-pop';
      const data = { ...Object.fromEntries(new FormData(form)), kind: isList ? 'list' : 'enquiry', consent: form.querySelector('[type="checkbox"]').checked };
      if (isList) data.list = list;
      const label = button.textContent;
      button.disabled = true;
      button.textContent = 'Sending…';
      done.hidden = true;
      try {
        const response = await fetch('/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!response.ok) throw new Error('send failed');
        form.reset();
        done.textContent = isList ? 'Thanks, you’re on the list.' : 'Thanks, that’s sent. I’ll get back to you.';
      } catch {
        failed(done, isList ? `${list} mailing list` : 'Website enquiry', data);
      }
      button.disabled = false;
      button.textContent = label;
      done.hidden = false;
      done.scrollIntoView({ block: 'nearest' });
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
})();
