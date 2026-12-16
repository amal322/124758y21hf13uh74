(()=>{
 const flags=new Set();
 root.classList={toggle(k,v){v?flags.add(k):flags.delete(k)}};
 root.innerHTML='existing editor';
 view='finance';f=blankFilters();compact=false;
 assert(compactShell29());
 act('toggleNav');
 assert(navOpen29()&&!flags.has('compact'));
 act('toggleNav');
 assert(!navOpen29()&&flags.has('compact'));
 assert(!compact);
 view='orders';f=blankFilters();
 assert(navOpen29());
 act('toggleNav');
 assert(!navOpen29());
 innerWidth=390;
 act('toggleNav');
 assert(navOpen29()&&flags.has('mobileNav'));
 assert(topbar().includes('aria-expanded="true"'));
 act('toggleNav');
 assert(!navOpen29()&&!flags.has('mobileNav'));
 assert.equal(root.innerHTML,'existing editor');
 assert(topbar().includes('aria-expanded="false"'));
 console.log('Sidebar, narrow layout and editor preservation passed');
})()
