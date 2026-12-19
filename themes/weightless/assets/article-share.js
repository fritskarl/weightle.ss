const copyLink = document.querySelector('[data-copy-url]');
const feedback = copyLink.nextElementSibling;
let clearFeedback;
copyLink.hidden = false;
copyLink.addEventListener('click', async () => {
  const url = copyLink.dataset.copyUrl;
  clearTimeout(clearFeedback);
  try {
    await navigator.clipboard.writeText(url);
    feedback.textContent = 'Link copied';
    clearFeedback = setTimeout(() => { feedback.textContent = ''; }, 2200);
  } catch {
    const field = document.createElement('input');
    field.readOnly = true;
    field.value = url;
    field.setAttribute('aria-label', 'Article link');
    feedback.replaceChildren('Copy this link: ', field);
    field.select();
    field.addEventListener('blur', () => feedback.replaceChildren(), { once: true });
  }
});
