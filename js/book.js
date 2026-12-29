// The book of presents found on walks: a picture for each one found, a shadow for the rest.
(() => {
  const panel = document.getElementById('book');
  const list = document.getElementById('book-items');

  function fill() {
    const all = Object.keys(PRESENTS), count = Care.found.length;
    document.getElementById('book-count').textContent = `${count}/${all.length}`;
    document.getElementById('book-note').textContent = count === all.length
      ? 'Đã đủ bộ. Từ giờ cứ thong thả đi dạo.'
      : 'Mỗi lần đi dạo về là có thêm một món mới.';
    list.replaceChildren(...all.map(key => {
      const found = Care.found.includes(key);
      const item = document.createElement('li');
      const icon = document.createElement('span');
      icon.textContent = PRESENTS[key].icon;
      icon.setAttribute('aria-hidden', 'true');
      item.classList.toggle('missing', !found);
      item.append(icon, found ? PRESENTS[key].label : '?');
      if (!found) item.setAttribute('aria-label', 'Chưa tìm thấy');
      return item;
    }));
  }

  document.getElementById('open-book').addEventListener('click', () => {
    fill();
    panel.showModal();
  });
  // A click outside the book closes it
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
})();
