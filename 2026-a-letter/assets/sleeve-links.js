for (const sheet of document.querySelectorAll('.song-sheet')) {
  const copyButton = sheet.querySelector('.copy-track');
  const urlField = sheet.querySelector('input');
  const status = sheet.querySelector('[role="status"]');
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(urlField.value);
      status.textContent = 'Link copied.';
    } catch {
      urlField.focus();
      urlField.select();
      urlField.setSelectionRange(0, urlField.value.length);
      status.textContent = 'Use Copy on the selected link.';
    }
  });
}
