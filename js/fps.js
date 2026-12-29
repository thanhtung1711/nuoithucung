// Shows how smoothly the page runs, only when it is opened with ?fps
if (new URLSearchParams(location.search).has('fps')) {
  const box = document.createElement('output');
  box.id = 'fps';
  document.body.append(box);
  let from = performance.now(), last = from, frames = 0, worst = 0;
  requestAnimationFrame(function count(now) {
    frames++;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - from >= 1000) {
      const stage = document.getElementById('stage');
      box.textContent = `${Math.round(frames * 1000 / (now - from))} hình/giây · chậm nhất ${Math.round(worst)} ms · thú ${Dog.size} · nền ${stage.width}×${stage.height}`;
      from = now;
      frames = worst = 0;
    }
    requestAnimationFrame(count);
  });
}
