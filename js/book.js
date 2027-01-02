// The book of presents found on walks: a picture for each one found, a shadow for the rest.
(() => {
  const panel = document.getElementById('book');
  const list = document.getElementById('book-items');

  function fill() {
    const all = Object.keys(PRESENTS), count = Care.found.length;
    document.getElementById('book-count').textContent = `${count}/${all.length}`;
    document.getElementById('book-note').textContent = tr(count === all.length
      ? 'Đã đủ bộ. Từ giờ cứ thong thả đi dạo.'
      : 'Mỗi lần đi dạo về là có thêm một món mới.');
    if (count) document.getElementById('book-note').textContent += ` ${tr('Bấm một món để bày lên kệ trong nhà, kệ để được 6 món.')}`;
    list.replaceChildren(...all.map(key => {
      const found = Care.found.includes(key);
      const item = document.createElement('li');
      const icon = document.createElement('span');
      icon.textContent = PRESENTS[key].icon;
      icon.setAttribute('aria-hidden', 'true');
      item.classList.toggle('missing', !found);
      if (found) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.key = key;
        button.setAttribute('aria-pressed', String(Care.shelf().includes(key)));
        button.append(icon, PRESENTS[key].label);
        item.append(button);
      } else {
        item.append(icon, '?');
        item.setAttribute('aria-label', tr('Chưa tìm thấy'));
      }
      return item;
    }));
  }

  list.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    Care.shelve(button.dataset.key);
    Care.save();
    for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', String(Care.shelf().includes(b.dataset.key)));
    document.dispatchEvent(new Event('roomchange'));
  });

  document.getElementById('open-book').addEventListener('click', () => {
    fill();
    panel.showModal();
  });
  // A click outside the book closes it
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
})();
