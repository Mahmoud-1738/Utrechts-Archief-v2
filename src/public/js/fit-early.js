/* Kiest de opmaak (groot scherm of compact) al vóór de pagina getekend wordt, zodat er niets verspringt.
   Dezelfde regel als fit() in app.js. Klein en zonder afhankelijkheden: het mag de pagina even ophouden. */
(function () {
  var w = window.innerWidth;
  var h = window.innerHeight || 1;
  document.documentElement.classList.toggle('compact', w / h < 1.25 || w < 1280);
})();
