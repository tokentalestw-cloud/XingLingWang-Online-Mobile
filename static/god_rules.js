/* Shared printed-type classification. Neutral and faction gods share the same one-card deck limit. */
(function(g){
 const tokens=v=>(Array.isArray(v)?v.join('，'):String(v||'')).split(/[，,、/／\s]+/);
 const isGod=card=>{const c=card?.card||card;return !!c&&c.type==='unit'&&[c.art_subtype,c.race,c.keywords].some(v=>tokens(v).includes('神族'));};
 const neutral=card=>{const c=card?.card||card;return !!c&&[c.faction,c.deck,c.race].some(v=>['中立','中立單位'].includes(v))||/^NEU-/.test(c?.id||'');};
 g.XLWGodRules={isGod,neutral,restricted:isGod,count:cards=>cards.filter(isGod).length};
})(typeof window==='undefined'?globalThis:window);
