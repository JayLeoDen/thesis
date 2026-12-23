function naRedu(plan, indeks, sada) {
  return (plan.ponavljanja || []).some(function (zapis) {
    return zapis.indeks === indeks && Date.parse(zapis.ponoviOd) <= (sada || Date.now());
  });
}

function sljedeciKorak(plan, od, sada) {
  var uvjeti = [
    function (i) { return !plan.dovrseni.includes(i); },
    function (i) { return naRedu(plan, i, sada); }
  ];
  for (var uvjet of uvjeti) {
    for (var i = 0; i < plan.zadaci.length; i++) {
      var indeks = (od + i) % plan.zadaci.length;
      if (uvjet(indeks)) return indeks;
    }
  }
  return -1;
}

function ukloniKorak(plan, indeks) {
  if (plan.zadaci.length < 2) return false;
  plan.zadaci.splice(indeks, 1);
  plan.dovrseni = plan.dovrseni.filter(function (i) { return i !== indeks; })
    .map(function (i) { return i > indeks ? i - 1 : i; });
  return true;
}

export { naRedu, sljedeciKorak, ukloniKorak };
