for (const button of document.querySelectorAll('.video-full')) {
  const screen = document.getElementById(button.getAttribute('aria-controls'));
  const close = screen.querySelector('.video-exit');

  function update() {
    const expanded = document.fullscreenElement === screen || screen.classList.contains('is-expanded');
    if (expanded) {
      close.hidden = false;
      close.focus();
    } else if (!close.hidden) {
      close.hidden = true;
      button.focus();
    }
  }

  function exitExpanded() {
    screen.classList.remove('is-expanded');
    document.body.classList.remove('video-expanded');
    update();
  }

  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await screen.requestFullscreen();
    } catch {
      screen.classList.add('is-expanded');
      document.body.classList.add('video-expanded');
      update();
    }
  });
  document.addEventListener('fullscreenchange', update);
  close.addEventListener('click', () => {
    if (document.fullscreenElement === screen) document.exitFullscreen();
    else exitExpanded();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && screen.classList.contains('is-expanded')) exitExpanded();
  });
}
