// Keep the existing help route available on every static Academy page.
// The simulator is full screen: put the link inside its existing settings panel.
export function ensureAcademyHelpLink(html,path=""){
 if(/<footer\b[^>]*>[\s\S]*?href=["']\/pomoc["'][\s\S]*?<\/footer>/i.test(html))return html;
 const lang=html.match(/<html\b[^>]*\blang=["']([^"']+)["']/i)?.[1]?.toLowerCase()||"pl";
 const label=lang.startsWith("nb")||lang.startsWith("no")?"Hjelp (PL)":lang.startsWith("en")?"Help (PL)":"Pomoc";
 const link='<a href="/pomoc" style="color:inherit;text-decoration:underline"'+(/driving-world(?:\.[a-f0-9]+)?\.html$/.test(path)?' target="_blank" rel="noopener"':'')+'>'+label+'</a>';
 const footer='<footer aria-label="'+label+'">'+link+'</footer>';
 if(/driving-world(?:\.[a-f0-9]+)?\.html$/.test(path)){
  const marker=/<small id="release-version">Wersja: [^<]*<\/small>/;
  if(!marker.test(html))throw Error("Missing settings release marker for help link");
  return html.replace(marker,m=>footer+m);
 }
 if(/<\/footer>/i.test(html))return html.replace(/<\/footer>/i,' <span>· '+link+'</span></footer>');
 if(!/<\/body>/i.test(html))throw Error("No body for Academy help link: "+path);
 return html.replace(/<\/body>/i,footer+'</body>');
}
