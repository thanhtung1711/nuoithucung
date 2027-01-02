// The door between the yard and the room: it closes over the view, and opens on the other side.
const Door = (() => {
  const door = document.getElementById('door');
  let moving = false;

  // change = swaps the scene, while nobody can see it
  function pass(change) {
    if (moving) return;
    moving = true;
    door.classList.add('shut');
    setTimeout(() => Sound.play('thud'), DOOR.close);
    setTimeout(change, DOOR.close + DOOR.wait / 2); // not sooner: a slow picture may leave a gap until then
    setTimeout(() => {
      Sound.play('click');
      door.classList.remove('shut');
    }, DOOR.close + DOOR.wait);
    setTimeout(() => { moving = false; }, DOOR.close + DOOR.wait + DOOR.open);
  }

  door.style.setProperty('--close', `${DOOR.close}ms`);
  door.style.setProperty('--open', `${DOOR.open}ms`);
  return { pass, get moving() { return moving; } };
})();
