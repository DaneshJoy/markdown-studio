(function () {
  try {
    var stored = localStorage.getItem("markdown-studio.theme");
    var builtin = ["github-light", "github-dark", "night", "newsprint", "academic"];
    if (stored && (builtin.indexOf(stored) !== -1 || /^custom:[A-Za-z0-9._ -]{1,120}$/.test(stored))) {
      document.documentElement.dataset.theme = stored;
    } else {
      document.documentElement.dataset.theme = "github-light";
    }
  } catch (error) {
    document.documentElement.dataset.theme = "github-light";
  }
})();
