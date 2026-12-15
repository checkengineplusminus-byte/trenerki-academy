import {test} from 'node:test';
import assert from 'node:assert/strict';
import {norwayMenu} from '../src/norway/marketMenu.ts';
test('Norway checkout, login, course and account menus preserve the market in all languages',()=>{
  for(const lang of ['nb','en','pl'])for(const path of ['/norge-kjop','/norge-pilot','/konto','/moje-kursy','/moje-dyplomy']){
    const html=norwayMenu(path,{market:'no',lang},true);
    assert(html.includes('NO · ')&&html.includes('/academy/norge.html?lang='+lang));
    assert(!html.includes('/academy/index.html'));
    assert(html.includes('/moje-dyplomy?market=no&amp;lang='+lang));
  }
  for(const next of ['norge-kjop','norge-pilot']){
    assert(norwayMenu('/konto',{next,lang:'en'},false).includes('My account'));
    assert(!norwayMenu('/konto',{next,lang:'"><img>'},false).includes('<img>'));
  }
});
test('other pages retain default navigation',()=>{
  for(const path of ['/konto','/moje-kursy','/moje-dyplomy','/kup','/firma','/nauka'])
    assert.equal(norwayMenu(path,{lang:'en',next:'kup'},true),null);
});
