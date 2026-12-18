(() => {
 const root=document.documentElement,os=matchMedia('(prefers-color-scheme: light)'),stored=()=>{try{return localStorage.getItem("theme")}catch(e){}};
 const paint=()=>{const light=root.dataset.mode==='light';for(const b of document.querySelectorAll('.mode-toggle')){b.textContent=light?'Dark mode':'Light mode';b.setAttribute('aria-label','Switch to '+(light?'dark':'light')+' mode')}};
 const set=(mode,remember)=>{root.dataset.mode=mode;if(remember){try{localStorage.setItem("theme",mode)}catch(e){}}paint();document.dispatchEvent(new Event('modechange',{bubbles:true}))};
 for(const b of document.querySelectorAll('.mode-toggle'))b.addEventListener('click',()=>set(root.dataset.mode==='light'?'dark':'light',true));
 os.addEventListener('change',()=>{if(!stored())set(os.matches?'light':'dark',false)});
 paint();
})();
