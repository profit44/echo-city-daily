// Local stand-in for '@devvit/web/client' so the game runs in a normal browser.
const params = new URLSearchParams(location.search);
export const context = { username: params.get('anon') ? undefined : (params.get('user') ?? 'demo_planner'), postId: 't3_demo', subredditName: 'echocity_demo' };
export function showToast(t: string | { text: string }) {
  console.log('[toast]', typeof t === 'string' ? t : t.text);
}
export function navigateTo(url: string) {
  window.open(url, '_blank');
}
export function showLoginPrompt() {
  alert('On Reddit this opens the login prompt.');
}
export function requestExpandedMode(_e: MouseEvent, entry: string) {
  location.href = `./${entry}.html${location.search}`;
}
