// The panel that changes the colours of the room. It sits low and the room stays in view behind it.
const Decor = (() => {
  const panel = document.getElementById('decor');

  function build() {
    for (const part in ROOM_STYLES) {
      const row = document.getElementById(`${part}-choices`);
      for (const [id, style] of Object.entries(ROOM_STYLES[part])) {
        const label = document.createElement('label');
        const radio = document.createElement('input');
        const swatch = document.createElement('span');
        radio.type = 'radio';
        radio.name = part;
        radio.value = id;
        radio.addEventListener('change', () => {
          Care.room[part] = id;
          Care.save();
          document.dispatchEvent(new Event('roomchange'));
        });
        swatch.style.background = (style[part] || ROOM_COLORS.day[part]);
        label.append(radio, swatch, style.label);
        row.append(label);
      }
    }
    panel.addEventListener('click', e => { if (e.target === panel) panel.close(); }); // a click outside
  }
  build();

  return {
    open() {
      for (const radio of panel.querySelectorAll('[type=radio]')) radio.checked = radio.value === (Care.room[radio.name] || Object.keys(ROOM_STYLES[radio.name])[0]);
      panel.showModal();
    }
  };
})();
