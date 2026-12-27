// The contact part works without the 3D desk, so it has its own small file.
(() => {
  const mail = document.getElementById('mail'), copy = document.getElementById('copy'), said = document.getElementById('said');
  const topics = document.querySelector('.topics'), envelope = document.querySelector('.envelope');
  const letter = envelope.querySelector('.letter'), words = letter.querySelector('b');
  const address = mail.textContent.trim();
  topics.hidden = copy.hidden = false;

  // A topic becomes the subject of the mail. Tapping it again takes it off.
  topics.addEventListener('click', e => {
    const picked = e.target.closest('button');
    if (!picked) return;
    const on = picked.getAttribute('aria-pressed') !== 'true';
    topics.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', on && b === picked));
    mail.href = envelope.href = 'mailto:' + address + (on ? '?subject=' + encodeURIComponent(picked.textContent) : '');
    words.textContent = on ? picked.textContent : 'Hello';
    letter.classList.toggle('up', on);
  });

  // Many people have no mail app set up, so the address can also be copied.
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(address); said.textContent = 'Copied. Paste it in your mail app.'; }
    catch (e) { getSelection().selectAllChildren(mail); said.textContent = 'The address is selected. Copy it from here.'; }
  });
})();
