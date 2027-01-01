// The page that tells how to play, for whoever wants it. Nothing opens it by itself.
(() => {
  const panel = document.getElementById('help');

  function fill() {
    document.getElementById('help-note').textContent = Pet.say(HELP_NOTE);
    document.getElementById('help-items').replaceChildren(...HELP.map(({ title, items }) => {
      const part = document.createElement('section');
      const head = document.createElement('h3');
      const list = document.createElement('ul');
      head.textContent = title;
      list.append(...items.map(([icon, text]) => {
        const item = document.createElement('li');
        const picture = document.createElement('span');
        picture.textContent = icon;
        item.append(picture, Pet.say(text));
        return item;
      }));
      part.append(head, list);
      return part;
    }));
  }

  document.getElementById('open-help').addEventListener('click', () => {
    fill();
    panel.showModal();
  });
  // A click outside the page closes it
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
})();
