for (const preview of document.querySelectorAll('.video-preview[data-player]')) {
  preview.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    const player = document.createElement('iframe');
    player.title = document.getElementById(preview.getAttribute('aria-labelledby')).textContent;
    player.src = preview.dataset.player;
    player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    player.allowFullscreen = true;
    preview.replaceWith(player);
    player.focus();
  });
}
