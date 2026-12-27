// Runs before the English home page is painted: installed apps go to the app, Spanish speakers to the Spanish page.
{
  const { hostname, hash, search, origin, pathname } = location;
  if (/^(www\.)?trazocode\.com$/.test(hostname) && origin !== 'https://trazocode.com') location.replace('https://trazocode.com' + pathname + search + hash);
  else if (/^#(leer|crear|guardados)$/.test(hash) || /[?&]compartido/.test(search) || (!search && matchMedia('(display-mode: standalone)').matches)) location.replace('app/' + search + hash); // addresses from before the home page existed
  else if (!/[?&]en\b/.test(search)) {
    let lang = null;
    try { lang = localStorage.getItem('trazo.idioma'); } catch { /* storage is blocked */ }
    lang ??= (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2)).find((l) => l === 'es' || l === 'en');
    if (lang === 'es') location.replace('es/' + search + hash);
  }
}
