// Keep old course, affiliate and authentication deep links working.
export const MARKET_PICKER='/academy/wybierz-kraj.html';
export const POLISH_CATALOG='/academy/index.html';
export function marketEntry(search='',hash='',authHash=''){
 if(authHash)return '/konto'+search+authHash;
 const q=new URLSearchParams(search);
 if(q.has('course')||q.has('ref')||hash)return POLISH_CATALOG+search+hash;
 return MARKET_PICKER+search;
}
