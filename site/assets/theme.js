/* theme.js — After Hours or light, chosen with the header toggle and remembered in this browser only (localStorage,
   nothing sent anywhere). Loaded in <head>, before the page paints, so a light page never flashes black. The study apps
   read the same key, so a choice made on the site carries into them. */
(function () {
  try { if (localStorage.getItem("atetudes-theme") === "light") document.documentElement.setAttribute("data-theme", "light"); } catch (e) {}
})();
