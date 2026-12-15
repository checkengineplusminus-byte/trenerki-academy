const copy = {
  nb: ['Norsk', 'Kurs', 'Mine kurs', 'Kursbevis', 'Min konto', 'Bytt kursland og språk', 'Meny', 'Du er ikke alene', 'Gratis hjelp', 'Navigasjon'],
  en: ['English', 'Courses', 'My courses', 'Certificates', 'My account', 'Change country and language', 'Menu', 'You are not alone', 'Free support', 'Academy navigation'],
  pl: ['Polski', 'Kursy', 'Moje kursy', 'Dyplomy', 'Moje konto', 'Zmień kraj i język', 'Menu', 'Nie jesteś sam', 'Bezpłatna pomoc', 'Nawigacja akademii']
};

// Only the three supported locales and static labels are used in the markup.
export function norwayMenu(path:string,params:{next?:unknown,lang?:unknown,market?:unknown},signedIn:boolean){
  const inMarket = path==='/norge-kjop'||path==='/norge-pilot'||
    (path==='/konto'&&(params.next==='norge-kjop'||params.next==='norge-pilot'))||
    (params.market==='no'&&['/konto','/moje-kursy','/moje-dyplomy'].includes(path));
  if(!inMarket)return null;
  const lang=params.lang==='en'||params.lang==='pl'?params.lang:'nb';
  const [name,all,mine,cert,user,change,menu,help,free,nav]=copy[lang];
  const catalogue='/academy/norge.html?lang='+lang;
  const account='/konto?market=no&amp;lang='+lang;
  const link=(label:string,href:string)=>'<a href="'+href+'">'+label+'</a>';
  const myCourses=signedIn?'/moje-kursy?market=no&amp;lang='+lang:'/konto?next=norge-pilot&amp;lang='+lang;
  const links=link(all,catalogue)+link(mine,myCourses)+(signedIn?link(cert,'/moje-dyplomy?market=no&amp;lang='+lang):'')+
    '<a class="ta-market-link" href="/academy/wybierz-kraj.html" aria-label="'+change+'">NO · '+name+' ▾</a>';
  return '<nav lang="'+lang+'" class="ta-academy-bar" aria-label="'+nav+'" data-academy-shortcuts>'+
    '<div class="ta-academy-inner"><a class="ta-academy-brand" href="'+catalogue+'" aria-label="TRENERKI Academy">'+
    '<span class="ta-academy-mark" aria-hidden="true">T.</span><span>TRENERKI <small>ACADEMY</small></span></a>'+
    '<div class="ta-academy-links">'+links+'</div>'+
    '<details class="ta-academy-mobile"><summary>'+menu+' <span aria-hidden="true">▾</span></summary><div>'+links+link(help,'/pomoc')+'</div></details>'+
    '<div class="ta-academy-actions"><a class="nav-help" href="/pomoc"><span class="nav-help-heart" aria-hidden="true">❤️</span><span class="nav-help-copy">'+help+'<small>'+free+'</small></span></a>'+
    '<a class="ta-academy-profile" href="'+account+'">'+user+'</a></div></div></nav>';
}
