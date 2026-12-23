function postaviMjerac(el, spremi) {
  var plan = null;
  var pocetak = null;
  var proteklo = 0;
  var zaSlanje = 0;
  var interval;

  function ukupno() { return proteklo + (pocetak ? Date.now() - pocetak : 0); }

  function prikazi() {
    var preostalo = plan ? Math.max(0, plan.minute * 60 - Math.floor(ukupno() / 1000)) : 0;
    el.vrijeme.textContent = String(Math.floor(preostalo / 60)).padStart(2, '0') + ':' + String(preostalo % 60).padStart(2, '0');
    el.gumb.textContent = pocetak ? 'Pauziraj' : proteklo ? 'Nastavi' : 'Pokreni mjerač';
    el.gumb.disabled = !plan || preostalo === 0;
    return preostalo;
  }

  function predaj() {
    var sekunde = Math.floor(ukupno() / 1000) - zaSlanje;
    if (!plan || sekunde < 1) return;
    zaSlanje += sekunde;
    spremi(plan, sekunde);
  }

  function zaustavi() {
    if (pocetak) proteklo = ukupno();
    pocetak = null;
    clearInterval(interval);
    predaj();
    prikazi();
  }

  el.gumb.addEventListener('click', function () {
    if (pocetak) return zaustavi();
    pocetak = Date.now();
    var brojac = 0;
    interval = setInterval(function () {
      if (prikazi() === 0) return zaustavi();
      if (++brojac % 30 === 0) predaj();
    }, 1000);
    prikazi();
  });
  window.addEventListener('pagehide', zaustavi);

  return {
    zaustavi: zaustavi,
    postavi: function (noviPlan) {
      zaustavi();
      plan = noviPlan;
      proteklo = 0;
      zaSlanje = 0;
      prikazi();
    },
    osvjezi: function (noviPlan) { plan = noviPlan; }
  };
}

export { postaviMjerac };
