// Vue 404 personnalisée
export function renderError404() {
  const app = document.getElementById("app");
  if (!app) return;
  app.innerHTML = `
    <div class="notfound-container glass text-center" style="padding: 4em 2em; margin: 4em auto; max-width: 600px;">
      <img src="/public/Titrex.png" alt="404" style="width: 180px; margin-bottom: 2em;" />
      <h1 class="twitch-font" style="font-size: 3em; color: #65fdfe;">Erreur 404</h1>
      <p class="mb-4" style="font-size: 1.3em; color: #fff;">La page demandée n'existe pas.<br>Vérifiez l'URL ou revenez à l'accueil.</p>
      <button id="back-home-btn" class="btn btn-cosmique">Retour à l'accueil</button>
    </div>
  `;
  const btn = document.getElementById("back-home-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      window.history.pushState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  }
}
